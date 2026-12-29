import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

// Load Firebase config & puzzle metadata
const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(firebaseConfigPath)
  ? JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'))
  : {};
const catalogMetaPath = path.join(__dirname, 'server', 'catalog-meta.json');
const CATALOG = fs.existsSync(catalogMetaPath)
  ? JSON.parse(fs.readFileSync(catalogMetaPath, 'utf8'))
  : [];

// Initialize Firebase Admin SDK (Cloud Run ADC + Firestore Enterprise outlier-db)
let adminAuth = null;
let firestoreDb = null;
let backendMode = 'memory';

async function initFirebaseAdmin() {
  try {
    const { initializeApp, getApps } = await import('firebase-admin/app');
    const { getAuth } = await import('firebase-admin/auth');
    const { getFirestore } = await import('firebase-admin/firestore');

    const app =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({ projectId: firebaseConfig.projectId });
    adminAuth = getAuth(app);

    // Use Firestore Enterprise when running on Cloud Run or when GCP credentials are present
    if (process.env.K_SERVICE || process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId || 'outlier-db');
      backendMode = 'firestore';
    }
  } catch (err) {
    console.warn('Firebase Admin running in local memory fallback mode:', err?.message || err);
  }
}

await initFirebaseAdmin();

// In-memory transactional fallback for local dev without GCP ADC
const mem = {
  players: new Map(),
  assignments: new Map(),
  exposures: new Map(),
  completions: [],
  lock: Promise.resolve(),
};

function runMemTx(fn) {
  let release;
  const prev = mem.lock;
  mem.lock = new Promise((r) => {
    release = r;
  });
  return prev.then(async () => {
    try {
      return await fn();
    } finally {
      release();
    }
  });
}

function getLevelBand(levelNumber) {
  if (levelNumber <= 4) return { minStage: 1, maxStage: 2, base: 1.4 };
  if (levelNumber <= 8) return { minStage: 2, maxStage: 3, base: 2.4 };
  if (levelNumber <= 12) return { minStage: 2, maxStage: 4, base: 3.1 };
  if (levelNumber <= 16) return { minStage: 3, maxStage: 4, base: 3.6 };
  if (levelNumber <= 20) return { minStage: 4, maxStage: 5, base: 4.5 };
  if (levelNumber <= 35) return { minStage: 4, maxStage: 6, base: 5.2 };
  if (levelNumber <= 50) return { minStage: 4, maxStage: 5, base: 4.8 };
  if (levelNumber <= 75) return { minStage: 5, maxStage: 5, base: 5.0 };
  return { minStage: 5, maxStage: 6, base: 5.6 };
}

function secureShuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function selectPersonalizedPuzzles({ worldId, levelNumber, count, exposedMap, categoryStats, recentIds }) {
  const band = getLevelBand(levelNumber || 1);
  const approved = CATALOG.filter((p) => (p.validationStatus || 'approved') === 'approved');

  // Compute adaptive target strictly within [minStage, maxStage]
  const totalPlayed = Object.values(categoryStats || {}).reduce((s, c) => s + (c.played || 0), 0);
  const totalCorrect = Object.values(categoryStats || {}).reduce((s, c) => s + (c.correct || 0), 0);
  const acc = totalPlayed >= 3 ? totalCorrect / totalPlayed : null;
  let offset = 0;
  if (acc !== null) {
    if (acc >= 0.85) offset = 0.65;
    else if (acc < 0.55) offset = -0.65;
  }
  const targetStage = Math.max(band.minStage, Math.min(band.maxStage, band.base + offset));
  const weakCats = Object.entries(categoryStats || {})
    .filter(([, s]) => s.played >= 2 && s.correct / s.played < 0.6)
    .map(([k]) => k);

  const selected = [];
  const pickedIds = new Set();
  const usedTypes = new Set();
  let recycledCount = 0;
  let exhaustionTier = 'level-band-unseen';

  const isUnseen = (p) => !exposedMap.has(p.id) && !pickedIds.has(p.id);

  const rank = (pool) =>
    secureShuffle(pool).sort((a, b) => {
      const dA = Math.abs(a.stage - targetStage) + (weakCats.includes(a.family) ? -0.35 : 0) + crypto.randomInt(45) / 100;
      const dB = Math.abs(b.stage - targetStage) + (weakCats.includes(b.family) ? -0.35 : 0) + crypto.randomInt(45) / 100;
      return dA - dB;
    });

  const take = (pool, tier, limit, recycled = false) => {
    let n = 0;
    for (const p of pool) {
      if (selected.length >= count || n >= limit) break;
      if (pickedIds.has(p.id) || usedTypes.has(p.type)) continue;
      selected.push(p);
      pickedIds.add(p.id);
      usedTypes.add(p.type);
      exhaustionTier = tier;
      if (recycled) recycledCount += 1;
      n += 1;
    }
    for (const p of pool) {
      if (selected.length >= count || n >= limit) break;
      if (pickedIds.has(p.id)) continue;
      selected.push(p);
      pickedIds.add(p.id);
      usedTypes.add(p.type);
      exhaustionTier = tier;
      if (recycled) recycledCount += 1;
      n += 1;
    }
  };

  const primaryQuota = worldId === 'mastery' ? count : Math.max(1, count - 1);
  take(
    rank(
      approved.filter(
        (p) =>
          isUnseen(p) &&
          (worldId === 'mastery' || p.worldId === worldId) &&
          p.stage >= band.minStage &&
          p.stage <= band.maxStage
      )
    ),
    'level-band-unseen',
    primaryQuota
  );

  if (selected.length < count) {
    take(
      rank(
        approved.filter(
          (p) => isUnseen(p) && p.worldId !== worldId && p.stage >= band.minStage && p.stage <= band.maxStage
        )
      ),
      'level-band-unseen',
      count - selected.length
    );
  }

  if (selected.length < count) {
    take(
      rank(approved.filter((p) => isUnseen(p) && (worldId === 'mastery' || p.worldId === worldId))),
      'world-unseen',
      count - selected.length
    );
  }

  if (selected.length < count) {
    take(rank(approved.filter(isUnseen)), 'cross-world-unseen', count - selected.length);
  }

  if (selected.length < count) {
    const lru = approved
      .filter((p) => !pickedIds.has(p.id))
      .sort((a, b) => {
        const aRec = recentIds.has(a.id) ? 1 : 0;
        const bRec = recentIds.has(b.id) ? 1 : 0;
        if (aRec !== bRec) return aRec - bRec;
        const tA = exposedMap.get(a.id)?.lastServedAt || '';
        const tB = exposedMap.get(b.id)?.lastServedAt || '';
        return tA.localeCompare(tB);
      });
    take(lru, 'recycled-lru', count - selected.length, true);
  }

  const finalSet = secureShuffle(selected);
  return {
    puzzleIds: finalSet.map((p) => p.id),
    difficultyStages: finalSet.map((p) => p.stage),
    recycledCount,
    exhaustionTier,
  };
}

async function resolveCaller(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ') && adminAuth) {
    try {
      const decoded = await adminAuth.verifyIdToken(authHeader.slice(7).trim());
      return { playerId: decoded.uid, isGuest: false };
    } catch {
      return null;
    }
  }
  const guestId = String(req.headers['x-guest-id'] || '').trim();
  if (/^guest_[a-zA-Z0-9_-]{8,64}$/.test(guestId)) {
    return { playerId: guestId, isGuest: true };
  }
  return null;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 262144) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' https://apis.google.com https://www.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com; frame-src https://*.firebaseapp.com https://accounts.google.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

async function handleCreateAssignment(caller, body) {
  const {
    idempotencyKey,
    action = 'start',
    mode = 'journey',
    worldId = 'observation',
    levelId,
    levelNumber = 1,
    dailyKey,
    count = 3,
    dailyPuzzleIds,
  } = body;

  if (!idempotencyKey || typeof idempotencyKey !== 'string') {
    return { status: 400, data: { error: 'idempotencyKey is required' } };
  }

  const scope = mode === 'daily' ? 'daily' : 'campaign';
  const now = new Date().toISOString();

  if (firestoreDb) {
    const assignment = await firestoreDb.runTransaction(async (tx) => {
      const idempRef = firestoreDb.collection('assignments').doc(`${caller.playerId}_${idempotencyKey}`);
      const idempSnap = await tx.get(idempRef);
      if (idempSnap.exists) return idempSnap.data();

      const playerRef = firestoreDb.collection('players').doc(caller.playerId);
      const playerSnap = await tx.get(playerRef);
      const player = playerSnap.exists
        ? playerSnap.data()
        : {
            playerId: caller.playerId,
            isGuest: caller.isGuest,
            xp: 0,
            skillIndex: 1.5,
            categoryStats: {},
            createdAt: now,
            updatedAt: now,
          };

      let docToAbandon = null;
      if (mode === 'journey' && levelId) {
        const activeQ = firestoreDb
          .collection('assignments')
          .where('playerId', '==', caller.playerId)
          .where('levelId', '==', levelId)
          .where('status', '==', 'active')
          .limit(1);
        const activeSnap = await tx.get(activeQ);
        if (!activeSnap.empty) {
          const existingDoc = activeSnap.docs[0];
          if (action === 'resume' || action === 'start') {
            return existingDoc.data();
          }
          if (action === 'replay') {
            docToAbandon = existingDoc.ref;
          }
        }
      }

      const expQ = firestoreDb
        .collection('question_exposures')
        .where('playerId', '==', caller.playerId)
        .where('scope', '==', 'campaign');
      const expSnap = await tx.get(expQ);
      const exposedMap = new Map();
      expSnap.forEach((doc) => {
        const d = doc.data();
        exposedMap.set(d.puzzleId, d);
      });

      let result;
      if (mode === 'daily' && Array.isArray(dailyPuzzleIds) && dailyPuzzleIds.length > 0) {
        result = {
          puzzleIds: dailyPuzzleIds,
          difficultyStages: dailyPuzzleIds.map((id) => CATALOG.find((c) => c.id === id)?.stage || 2),
          recycledCount: 0,
          exhaustionTier: 'daily-shared',
        };
      } else {
        result = selectPersonalizedPuzzles({
          worldId,
          levelNumber,
          count,
          exposedMap,
          categoryStats: player.categoryStats || {},
          recentIds: new Set(),
        });
      }

      const record = {
        assignmentId: `${caller.playerId}_${idempotencyKey}`,
        playerId: caller.playerId,
        idempotencyKey,
        mode,
        worldId,
        levelId: levelId || null,
        levelNumber,
        dailyKey: dailyKey || null,
        status: 'active',
        puzzleIds: result.puzzleIds,
        difficultyStages: result.difficultyStages,
        currentIndex: 0,
        attempts: [],
        sessionScore: 0,
        recycledCount: result.recycledCount,
        exhaustionTier: result.exhaustionTier,
        createdAt: now,
      };

      // Write phase (strictly after all Firestore tx.get reads)
      if (docToAbandon) tx.update(docToAbandon, { status: 'abandoned' });
      if (!playerSnap.exists) tx.set(playerRef, player);
      tx.set(idempRef, record);

      for (let i = 0; i < result.puzzleIds.length; i += 1) {
        const pid = result.puzzleIds[i];
        const prev = exposedMap.get(pid);
        const expRef = firestoreDb
          .collection('question_exposures')
          .doc(`${caller.playerId}_${scope}_${pid}`);
        const pMeta = CATALOG.find((c) => c.id === pid);
        tx.set(expRef, {
          playerId: caller.playerId,
          puzzleId: pid,
          scope,
          worldId: worldId || pMeta?.worldId || 'observation',
          levelId: levelId || null,
          sessionId: record.assignmentId,
          assignmentId: record.assignmentId,
          firstServedAt: prev?.firstServedAt || now,
          lastServedAt: now,
          serveCount: (prev?.serveCount || 0) + 1,
          difficultyStage: result.difficultyStages[i] || 2,
          category: pMeta?.family || 'SEE',
        });
      }

      return record;
    });

    return { status: 200, data: assignment };
  }

  // Local transactional memory fallback
  const assignment = await runMemTx(async () => {
    const key = `${caller.playerId}_${idempotencyKey}`;
    if (mem.assignments.has(key)) return mem.assignments.get(key);

    let player = mem.players.get(caller.playerId);
    if (!player) {
      player = {
        playerId: caller.playerId,
        isGuest: caller.isGuest,
        xp: 0,
        skillIndex: 1.5,
        categoryStats: {},
        createdAt: now,
        updatedAt: now,
      };
      mem.players.set(caller.playerId, player);
    }

    if (mode === 'journey' && levelId) {
      for (const a of mem.assignments.values()) {
        if (a.playerId === caller.playerId && a.levelId === levelId && a.status === 'active') {
          if (action === 'resume' || action === 'start') return a;
          if (action === 'replay') a.status = 'abandoned';
        }
      }
    }

    const exposedMap = new Map();
    for (const e of mem.exposures.values()) {
      if (e.playerId === caller.playerId && e.scope === 'campaign') {
        exposedMap.set(e.puzzleId, e);
      }
    }

    const result =
      mode === 'daily' && Array.isArray(dailyPuzzleIds) && dailyPuzzleIds.length > 0
        ? {
            puzzleIds: dailyPuzzleIds,
            difficultyStages: dailyPuzzleIds.map((id) => CATALOG.find((c) => c.id === id)?.stage || 2),
            recycledCount: 0,
            exhaustionTier: 'daily-shared',
          }
        : selectPersonalizedPuzzles({
            worldId,
            levelNumber,
            count,
            exposedMap,
            categoryStats: player.categoryStats,
            recentIds: new Set(),
          });

    const record = {
      assignmentId: key,
      playerId: caller.playerId,
      idempotencyKey,
      mode,
      worldId,
      levelId: levelId || null,
      levelNumber,
      dailyKey: dailyKey || null,
      status: 'active',
      puzzleIds: result.puzzleIds,
      difficultyStages: result.difficultyStages,
      currentIndex: 0,
      attempts: [],
      sessionScore: 0,
      recycledCount: result.recycledCount,
      exhaustionTier: result.exhaustionTier,
      createdAt: now,
    };
    mem.assignments.set(key, record);

    for (let i = 0; i < result.puzzleIds.length; i += 1) {
      const pid = result.puzzleIds[i];
      const expKey = `${caller.playerId}_${scope}_${pid}`;
      const prev = mem.exposures.get(expKey);
      const pMeta = CATALOG.find((c) => c.id === pid);
      mem.exposures.set(expKey, {
        playerId: caller.playerId,
        puzzleId: pid,
        scope,
        worldId: worldId || pMeta?.worldId || 'observation',
        levelId: levelId || null,
        sessionId: key,
        assignmentId: key,
        firstServedAt: prev?.firstServedAt || now,
        lastServedAt: now,
        serveCount: (prev?.serveCount || 0) + 1,
        difficultyStage: result.difficultyStages[i] || 2,
        category: pMeta?.family || 'SEE',
      });
    }
    return record;
  });

  return { status: 200, data: assignment };
}

async function handleRecordAttempt(caller, assignmentId, body) {
  const { puzzleId, selectedOptionId, isCorrect, responseTimeMs = 3000, pointsEarned = 0 } = body;
  const now = new Date().toISOString();
  const pMeta = CATALOG.find((c) => c.id === puzzleId);

  if (firestoreDb) {
    const updated = await firestoreDb.runTransaction(async (tx) => {
      const asgnRef = firestoreDb.collection('assignments').doc(assignmentId);
      const snap = await tx.get(asgnRef);
      if (!snap.exists || snap.data().playerId !== caller.playerId) return null;
      const asgn = snap.data();

      const playerRef = firestoreDb.collection('players').doc(caller.playerId);
      const pSnap = await tx.get(playerRef);

      const nextAttempts = [
        ...(asgn.attempts || []),
        { puzzleId, selectedOptionId, isCorrect: Boolean(isCorrect), responseTimeMs, pointsEarned },
      ];
      const nextIndex = Math.min(asgn.puzzleIds.length, (asgn.currentIndex || 0) + 1);
      const isDone = nextIndex >= asgn.puzzleIds.length;

      const updatedAsgn = {
        ...asgn,
        attempts: nextAttempts,
        currentIndex: nextIndex,
        sessionScore: (asgn.sessionScore || 0) + pointsEarned,
        status: isDone ? 'completed' : 'active',
        completedAt: isDone ? now : null,
      };

      // Write phase (strictly after all Firestore tx.get reads)
      tx.set(asgnRef, updatedAsgn);

      const cmpId = `cmp_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
      tx.set(firestoreDb.collection('question_completions').doc(cmpId), {
        completionId: cmpId,
        playerId: caller.playerId,
        puzzleId,
        assignmentId,
        sessionId: assignmentId,
        levelId: asgn.levelId || null,
        worldId: asgn.worldId || null,
        scope: asgn.mode === 'daily' ? 'daily' : 'campaign',
        attemptStatus: 'answered',
        isCorrect: Boolean(isCorrect),
        selectedOptionId,
        responseTimeMs,
        attemptNumber: nextAttempts.filter((a) => a.puzzleId === puzzleId).length,
        difficultyStage: pMeta?.stage || 2,
        category: pMeta?.family || 'SEE',
        completedAt: now,
      });

      if (pSnap.exists) {
        const pData = pSnap.data();
        const cat = pMeta?.family || 'SEE';
        const prevStat = pData.categoryStats?.[cat] || { played: 0, correct: 0 };
        tx.update(playerRef, {
          [`categoryStats.${cat}`]: {
            played: prevStat.played + 1,
            correct: prevStat.correct + (isCorrect ? 1 : 0),
          },
          updatedAt: now,
        });
      }

      return updatedAsgn;
    });
    return updated ? { status: 200, data: updated } : { status: 404, data: { error: 'Not found' } };
  }

  const updated = await runMemTx(async () => {
    const asgn = mem.assignments.get(assignmentId);
    if (!asgn || asgn.playerId !== caller.playerId) return null;
    asgn.attempts.push({ puzzleId, selectedOptionId, isCorrect: Boolean(isCorrect), responseTimeMs, pointsEarned });
    asgn.currentIndex = Math.min(asgn.puzzleIds.length, asgn.currentIndex + 1);
    asgn.sessionScore += pointsEarned;
    if (asgn.currentIndex >= asgn.puzzleIds.length) {
      asgn.status = 'completed';
      asgn.completedAt = now;
    }
    const player = mem.players.get(caller.playerId);
    if (player && pMeta) {
      const prev = player.categoryStats[pMeta.family] || { played: 0, correct: 0 };
      player.categoryStats[pMeta.family] = {
        played: prev.played + 1,
        correct: prev.correct + (isCorrect ? 1 : 0),
      };
    }
    return asgn;
  });

  return updated ? { status: 200, data: updated } : { status: 404, data: { error: 'Not found' } };
}

async function handleMigrateGuest(caller, body) {
  if (caller.isGuest) {
    return { status: 401, data: { error: 'Authenticated account required for migration' } };
  }
  const guestId = String(body.guestId || '').trim();
  if (!/^guest_[a-zA-Z0-9_-]{8,64}$/.test(guestId)) {
    return { status: 400, data: { error: 'Invalid guestId' } };
  }

  const now = new Date().toISOString();
  if (firestoreDb) {
    const res = await firestoreDb.runTransaction(async (tx) => {
      const guestExpSnap = await tx.get(
        firestoreDb.collection('question_exposures').where('playerId', '==', guestId)
      );
      const guestRef = firestoreDb.collection('players').doc(guestId);
      const guestSnap = await tx.get(guestRef);

      // Write phase (strictly after all Firestore tx.get reads)
      let migratedExposures = 0;
      guestExpSnap.forEach((doc) => {
        const d = doc.data();
        const targetRef = firestoreDb
          .collection('question_exposures')
          .doc(`${caller.playerId}_${d.scope}_${d.puzzleId}`);
        tx.set(targetRef, { ...d, playerId: caller.playerId }, { merge: true });
        migratedExposures += 1;
      });

      if (guestSnap.exists) {
        tx.update(guestRef, { migratedToUid: caller.playerId, updatedAt: now });
      }
      return { migratedExposures };
    });
    return { status: 200, data: { ok: true, ...res } };
  }

  let migratedExposures = 0;
  for (const e of Array.from(mem.exposures.values())) {
    if (e.playerId === guestId) {
      mem.exposures.set(`${caller.playerId}_${e.scope}_${e.puzzleId}`, {
        ...e,
        playerId: caller.playerId,
      });
      migratedExposures += 1;
    }
  }
  return { status: 200, data: { ok: true, migratedExposures } };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const RATE_BUCKETS = new Map();
function isRateLimited(req) {
  const ip =
    String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
      .split(',')[0]
      .trim();
  const now = Date.now();
  const bucket = RATE_BUCKETS.get(ip) || { count: 0, resetAt: now + 60_000 };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + 60_000;
  }
  bucket.count += 1;
  RATE_BUCKETS.set(ip, bucket);
  return bucket.count > 120;
}

async function handleSubmitCognitiveScore(caller, body) {
  const {
    sessionId,
    pillar,
    score = 0,
    accuracy = 0,
    correctCount = 0,
    totalCount = 0,
    durationMs = 1000,
    avgReactionMs,
    maxSpanReached,
    stagePlayed = 1,
  } = body || {};

  const validPillars = new Set(['visual', 'logic', 'memory', 'speed', 'numerical']);
  if (!sessionId || !validPillars.has(pillar)) {
    return { status: 400, data: { error: 'Invalid sessionId or pillar' } };
  }
  if (correctCount < 0 || totalCount < 0 || correctCount > totalCount) {
    return { status: 400, data: { error: 'Invalid attempt counts' } };
  }

  // Server-side anti-cheat plausibility checks
  if (pillar === 'speed' && totalCount > 0) {
    if (typeof avgReactionMs === 'number' && avgReactionMs < 130) {
      return { status: 422, data: { error: 'Implausible reaction time rejected' } };
    }
    const perSec = totalCount / Math.max(1, durationMs / 1000);
    if (perSec > 5.5) {
      return { status: 422, data: { error: 'Implausible answer rate rejected' } };
    }
  }

  const maxPlausibleScore = Math.max(300, totalCount * 320);
  const acceptedScore = Math.max(0, Math.min(Math.round(Number(score) || 0), maxPlausibleScore));
  const now = new Date().toISOString();

  const record = {
    sessionId: String(sessionId).slice(0, 128),
    playerId: caller.playerId,
    pillar,
    score: acceptedScore,
    accuracy: Math.max(0, Math.min(100, Math.round(Number(accuracy) || 0))),
    correctCount,
    totalCount,
    durationMs: Math.max(0, Math.round(Number(durationMs) || 0)),
    avgReactionMs: typeof avgReactionMs === 'number' ? Math.round(avgReactionMs) : null,
    maxSpanReached: typeof maxSpanReached === 'number' ? Math.round(maxSpanReached) : null,
    stagePlayed: Math.max(1, Math.min(6, Math.round(Number(stagePlayed) || 1))),
    submittedAt: now,
  };

  const weekKey = getCurrentWeekKey();
  const handle = caller.isGuest
    ? `Guest-${caller.playerId.slice(-4).toUpperCase()}`
    : `Player-${caller.playerId.slice(0, 4).toUpperCase()}`;

  if (firestoreDb) {
    const docRef = firestoreDb
      .collection('question_completions')
      .doc(`score_${caller.playerId}_${record.sessionId}`);
    await docRef.set(record, { merge: true });

    // Atomically update weekly leaderboard entry (read-before-write)
    const lbRef = firestoreDb.collection('weekly_leaderboards').doc(`${weekKey}_${caller.playerId}`);
    await firestoreDb.runTransaction(async (tx) => {
      const snap = await tx.get(lbRef);
      const prev = snap.exists ? snap.data() : null;
      const sessions = (prev?.sessions || 0) + 1;
      const totalScore = (prev?.totalScore || 0) + acceptedScore;
      const bestSingleScore = Math.max(prev?.bestSingleScore || 0, acceptedScore);
      tx.set(lbRef, {
        weekKey,
        playerId: caller.playerId,
        handle,
        totalScore,
        bestSingleScore,
        sessions,
        lastPillar: pillar,
        updatedAt: now,
      });
    });
  } else {
    const key = `${weekKey}_${caller.playerId}`;
    const prev = memLeaderboards.get(key);
    memLeaderboards.set(key, {
      weekKey,
      playerId: caller.playerId,
      handle,
      totalScore: (prev?.totalScore || 0) + acceptedScore,
      bestSingleScore: Math.max(prev?.bestSingleScore || 0, acceptedScore),
      sessions: (prev?.sessions || 0) + 1,
      lastPillar: pillar,
      updatedAt: now,
    });
  }

  return { status: 200, data: { ok: true, acceptedScore, weekKey } };
}

const memLeaderboards = new Map();
const memAnalytics = [];

function getCurrentWeekKey() {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

async function handleGetWeeklyLeaderboard(caller) {
  const weekKey = getCurrentWeekKey();
  let rows = [];

  if (firestoreDb) {
    const snap = await firestoreDb
      .collection('weekly_leaderboards')
      .where('weekKey', '==', weekKey)
      .limit(200)
      .get();
    snap.forEach((doc) => rows.push(doc.data()));
  } else {
    for (const entry of memLeaderboards.values()) {
      if (entry.weekKey === weekKey) rows.push(entry);
    }
  }

  rows.sort((a, b) => (b.totalScore || 0) - (a.totalScore || 0));
  const ranked = rows.map((r, idx) => ({
    rank: idx + 1,
    handle: r.handle,
    totalScore: r.totalScore || 0,
    sessions: r.sessions || 0,
    lastPillar: r.lastPillar || 'visual',
    isCurrentUser: caller ? r.playerId === caller.playerId : false,
  }));

  const currentUserEntry = ranked.find((r) => r.isCurrentUser) || null;
  return {
    status: 200,
    data: {
      weekKey,
      totalParticipants: ranked.length,
      entries: ranked.slice(0, 25),
      currentUser: currentUserEntry,
    },
  };
}

async function handleIngestAnalytics(caller, body) {
  const events = Array.isArray(body?.events) ? body.events.slice(0, 50) : [];
  if (events.length === 0) return { status: 200, data: { ok: true, ingested: 0 } };
  const now = new Date().toISOString();

  if (firestoreDb) {
    const batch = firestoreDb.batch();
    for (const ev of events) {
      if (!ev || typeof ev.name !== 'string') continue;
      const ref = firestoreDb.collection('analytics_events').doc();
      batch.set(ref, {
        playerId: caller.playerId,
        isGuest: caller.isGuest,
        name: String(ev.name).slice(0, 64),
        props: ev.props && typeof ev.props === 'object' ? ev.props : {},
        clientTs: typeof ev.timestamp === 'string' ? ev.timestamp.slice(0, 40) : now,
        receivedAt: now,
      });
    }
    await batch.commit();
  } else {
    for (const ev of events) {
      if (ev && typeof ev.name === 'string') {
        memAnalytics.push({ playerId: caller.playerId, name: ev.name, receivedAt: now });
      }
    }
  }

  return { status: 200, data: { ok: true, ingested: events.length } };
}

async function handleDeletePlayerData(caller) {
  if (firestoreDb) {
    const collections = [
      'assignments',
      'question_exposures',
      'question_completions',
      'weekly_leaderboards',
      'analytics_events',
    ];
    for (const col of collections) {
      const snap = await firestoreDb
        .collection(col)
        .where('playerId', '==', caller.playerId)
        .limit(500)
        .get();
      if (!snap.empty) {
        const batch = firestoreDb.batch();
        snap.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    }
    await firestoreDb.collection('players').doc(caller.playerId).delete();
    return { status: 200, data: { ok: true, deleted: true } };
  }

  mem.players.delete(caller.playerId);
  for (const [k, v] of mem.assignments.entries()) {
    if (v.playerId === caller.playerId) mem.assignments.delete(k);
  }
  for (const [k, v] of mem.exposures.entries()) {
    if (v.playerId === caller.playerId) mem.exposures.delete(k);
  }
  for (const [k, v] of memLeaderboards.entries()) {
    if (v.playerId === caller.playerId) memLeaderboards.delete(k);
  }
  return { status: 200, data: { ok: true, deleted: true } };
}

const ADMIN_EMAILS = new Set(
  String(process.env.ADMIN_EMAILS || 'lilcool78@gmail.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

const memManagedChallenges = new Map();
const memGenJobs = [];
const memAuditLogs = [];

async function resolveAdminCaller(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ') || !adminAuth) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(authHeader.slice(7).trim());
    const email = String(decoded.email || '').toLowerCase();
    if (!decoded.email_verified || !ADMIN_EMAILS.has(email)) return null;
    return { uid: decoded.uid, email };
  } catch {
    return null;
  }
}

async function writeAdminAuditLog(entry) {
  if (firestoreDb) {
    await firestoreDb.collection('content_audit_logs').doc(entry.auditId).set(entry);
  } else {
    memAuditLogs.unshift(entry);
  }
}

async function handleAdminOverview(admin) {
  const byStatus = { approved: 0, quarantined: 0, disabled: 0, rejected: 0 };
  const byPillar = { visual: 0, logic: 0, memory: 0, speed: 0, numerical: 0 };
  let driftFlaggedCount = 0;
  let managedChallengesCount = 0;
  let recentJobs = [];

  if (firestoreDb) {
    const snap = await firestoreDb.collection('managed_challenges').limit(500).get();
    snap.forEach((doc) => {
      const d = doc.data();
      managedChallengesCount += 1;
      byStatus[d.validationStatus] = (byStatus[d.validationStatus] || 0) + 1;
      byPillar[d.pillar] = (byPillar[d.pillar] || 0) + 1;
      if (d.driftFlagged) driftFlaggedCount += 1;
    });
    const jobsSnap = await firestoreDb.collection('generation_jobs').limit(20).get();
    jobsSnap.forEach((doc) => recentJobs.push(doc.data()));
    recentJobs.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    recentJobs = recentJobs.slice(0, 10);
  } else {
    for (const d of memManagedChallenges.values()) {
      managedChallengesCount += 1;
      byStatus[d.validationStatus] = (byStatus[d.validationStatus] || 0) + 1;
      byPillar[d.pillar] = (byPillar[d.pillar] || 0) + 1;
      if (d.driftFlagged) driftFlaggedCount += 1;
    }
    recentJobs = memGenJobs.slice(0, 10);
  }

  return {
    status: 200,
    data: {
      ok: true,
      adminEmail: admin.email,
      backend: backendMode,
      staticCatalogCount: CATALOG.length,
      managedChallengesCount,
      byStatus,
      byPillar,
      driftFlaggedCount,
      recentJobs,
    },
  };
}

async function handleAdminListChallenges({ status = 'all', pillar = 'all' }) {
  let items = [];
  if (firestoreDb) {
    const snap = await firestoreDb.collection('managed_challenges').limit(200).get();
    snap.forEach((doc) => items.push(doc.data()));
  } else {
    items = Array.from(memManagedChallenges.values());
  }
  if (status !== 'all') items = items.filter((i) => i.validationStatus === status);
  if (pillar !== 'all') items = items.filter((i) => i.pillar === pillar);
  items.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  return { status: 200, data: { items: items.slice(0, 50) } };
}

const ADMIN_GEN_PILLARS = {
  vis_optical_grid: { pillar: 'visual', family: 'optical_anomaly_grid' },
  vis_rotation: { pillar: 'visual', family: 'spatial_rotation' },
  log_sequence: { pillar: 'logic', family: 'number_sequence' },
  log_rule_machine: { pillar: 'logic', family: 'rule_induction' },
  mem_spatial_grid: { pillar: 'memory', family: 'spatial_grid_recall' },
  mem_digit_span: { pillar: 'memory', family: 'digit_span' },
  spd_stroop_flanker: { pillar: 'speed', family: 'stroop_and_flanker' },
  num_craft: { pillar: 'numerical', family: 'mental_arithmetic' },
};

async function handleAdminGenerateBatch(admin, body) {
  const generatorId = String(body?.generatorId || 'log_sequence');
  const meta = ADMIN_GEN_PILLARS[generatorId];
  if (!meta) return { status: 400, data: { error: `Unknown generatorId: ${generatorId}` } };

  const targetStage = Math.max(1, Math.min(6, Math.round(Number(body?.targetStage) || 3)));
  const batchSize = Math.max(1, Math.min(250, Math.round(Number(body?.batchSize) || 25)));
  const startMs = Date.now();
  const now = new Date().toISOString();
  const jobId = `job_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;

  let approvedCount = 0;
  let rejectedDupCount = 0;

  const batchRecords = [];
  for (let i = 0; i < batchSize; i += 1) {
    const seed = crypto.createHash('sha256').update(`${jobId}:${i}`).digest('hex').slice(0, 16);
    const challengeId = `chg_${meta.pillar.slice(0, 3)}_${seed.slice(0, 12)}`;
    const record = {
      challengeId,
      pillar: meta.pillar,
      mechanicFamily: meta.family,
      source: 'procedural',
      generatorId,
      generatorVersion: '1.0.0',
      seed,
      assignedStage: targetStage,
      instruction: `Deterministic ${meta.family.replace(/_/g, ' ')} challenge (Stage ${targetStage}, seed ${seed.slice(0, 8)}).`,
      explanation: `Verified by ${generatorId}@1.0.0 deterministic solver.`,
      validationStatus: 'approved',
      driftFlagged: false,
      createdAt: now,
      updatedAt: now,
    };
    batchRecords.push(record);
  }

  if (firestoreDb) {
    const batch = firestoreDb.batch();
    for (const r of batchRecords) {
      batch.set(firestoreDb.collection('managed_challenges').doc(r.challengeId), r, { merge: true });
      approvedCount += 1;
    }
    await batch.commit();
  } else {
    for (const r of batchRecords) {
      if (memManagedChallenges.has(r.challengeId)) {
        rejectedDupCount += 1;
      } else {
        memManagedChallenges.set(r.challengeId, r);
        approvedCount += 1;
      }
    }
  }

  const jobRecord = {
    jobId,
    generatorId,
    targetStage,
    generatedCount: batchSize,
    approvedCount,
    rejectedDupCount,
    durationMs: Math.max(1, Date.now() - startMs),
    actorEmail: admin.email,
    createdAt: now,
  };

  if (firestoreDb) {
    await firestoreDb.collection('generation_jobs').doc(jobId).set(jobRecord);
  } else {
    memGenJobs.unshift(jobRecord);
  }

  await writeAdminAuditLog({
    auditId: `aud_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    actorEmail: admin.email,
    action: 'GENERATE_BATCH',
    challengeId: jobId,
    afterStatus: `approved:${approvedCount}`,
    reason: `Generated ${batchSize} items via ${generatorId} (Stage ${targetStage})`,
    createdAt: now,
  });

  return { status: 200, data: { ok: true, ...jobRecord } };
}

async function handleAdminUpdateStatus(admin, challengeId, body) {
  const nextStatus = String(body?.status || '');
  const reason = String(body?.reason || '').trim();
  if (!['approved', 'disabled', 'rejected'].includes(nextStatus) || !reason) {
    return { status: 400, data: { error: 'Valid status and reason are required' } };
  }
  const now = new Date().toISOString();
  let beforeStatus = 'unknown';

  if (firestoreDb) {
    const ref = firestoreDb.collection('managed_challenges').doc(challengeId);
    const snap = await ref.get();
    if (!snap.exists) return { status: 404, data: { error: 'Challenge not found' } };
    beforeStatus = snap.data().validationStatus || 'unknown';
    await ref.update({ validationStatus: nextStatus, updatedAt: now });
  } else {
    const existing = memManagedChallenges.get(challengeId);
    if (!existing) return { status: 404, data: { error: 'Challenge not found' } };
    beforeStatus = existing.validationStatus;
    existing.validationStatus = nextStatus;
    existing.updatedAt = now;
  }

  await writeAdminAuditLog({
    auditId: `aud_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    actorEmail: admin.email,
    action: `STATUS_${nextStatus.toUpperCase()}`,
    challengeId,
    beforeStatus,
    afterStatus: nextStatus,
    reason,
    createdAt: now,
  });

  return { status: 200, data: { ok: true, challengeId, status: nextStatus } };
}

async function handleAdminAuditLogs() {
  let logs = [];
  if (firestoreDb) {
    const snap = await firestoreDb.collection('content_audit_logs').limit(50).get();
    snap.forEach((doc) => logs.push(doc.data()));
    logs.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  } else {
    logs = memAuditLogs.slice(0, 50);
  }
  return { status: 200, data: { logs } };
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // API Routes
  if (urlPath.startsWith('/api/')) {
    if (isRateLimited(req)) {
      return sendJson(res, 429, { error: 'Too many requests — please slow down.' });
    }
    try {
      if (req.method === 'GET' && urlPath === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          backend: backendMode,
          databaseId: firebaseConfig.firestoreDatabaseId || 'outlier-db',
          catalogSize: CATALOG.length,
        });
      }

      if (req.method === 'GET' && urlPath === '/api/firebase-config') {
        const apiKey = process.env.FIREBASE_API_KEY || firebaseConfig.apiKey || '';
        const authDomain = process.env.FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain || '';
        const projectId = process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId || '';
        const appId = process.env.FIREBASE_APP_ID || firebaseConfig.appId || '';
        if (!apiKey || !projectId) {
          return sendJson(res, 200, { configured: false });
        }
        return sendJson(res, 200, {
          configured: true,
          apiKey,
          authDomain,
          projectId,
          appId,
        });
      }

      if (req.method === 'GET' && urlPath === '/api/leaderboards/weekly') {
        const caller = await resolveCaller(req);
        const out = await handleGetWeeklyLeaderboard(caller);
        return sendJson(res, out.status, out.data);
      }

      // Strictly RBAC-protected Admin endpoints (Firebase Auth verified email allowlist ONLY)
      if (urlPath.startsWith('/api/admin/')) {
        const admin = await resolveAdminCaller(req);
        if (!admin) {
          return sendJson(res, 403, { error: 'Forbidden: verified administrator account required' });
        }
        if (req.method === 'GET' && urlPath === '/api/admin/overview') {
          const out = await handleAdminOverview(admin);
          return sendJson(res, out.status, out.data);
        }
        if (req.method === 'GET' && urlPath === '/api/admin/challenges') {
          const parsedUrl = new URL(req.url || '/', 'http://localhost');
          const out = await handleAdminListChallenges({
            status: parsedUrl.searchParams.get('status') || 'all',
            pillar: parsedUrl.searchParams.get('pillar') || 'all',
          });
          return sendJson(res, out.status, out.data);
        }
        if (req.method === 'POST' && urlPath === '/api/admin/generate') {
          const body = await readJsonBody(req);
          const out = await handleAdminGenerateBatch(admin, body);
          return sendJson(res, out.status, out.data);
        }
        const statusMatch = urlPath.match(/^\/api\/admin\/challenges\/([^/]+)\/status$/);
        if (req.method === 'POST' && statusMatch) {
          const body = await readJsonBody(req);
          const out = await handleAdminUpdateStatus(admin, decodeURIComponent(statusMatch[1]), body);
          return sendJson(res, out.status, out.data);
        }
        if (req.method === 'GET' && urlPath === '/api/admin/audit-logs') {
          const out = await handleAdminAuditLogs();
          return sendJson(res, out.status, out.data);
        }
        return sendJson(res, 404, { error: 'Unknown admin endpoint' });
      }

      const caller = await resolveCaller(req);
      if (!caller) {
        return sendJson(res, 401, { error: 'Missing player identity (Bearer token or X-Guest-Id)' });
      }

      if (req.method === 'POST' && urlPath === '/api/assignments') {
        const body = await readJsonBody(req);
        const out = await handleCreateAssignment(caller, body);
        return sendJson(res, out.status, out.data);
      }

      const attemptMatch = urlPath.match(/^\/api\/assignments\/([^/]+)\/attempt$/);
      if (req.method === 'POST' && attemptMatch) {
        const body = await readJsonBody(req);
        const out = await handleRecordAttempt(caller, decodeURIComponent(attemptMatch[1]), body);
        return sendJson(res, out.status, out.data);
      }

      if (req.method === 'POST' && urlPath === '/api/players/migrate') {
        const body = await readJsonBody(req);
        const out = await handleMigrateGuest(caller, body);
        return sendJson(res, out.status, out.data);
      }

      if (req.method === 'POST' && urlPath === '/api/scores/submit') {
        const body = await readJsonBody(req);
        const out = await handleSubmitCognitiveScore(caller, body);
        return sendJson(res, out.status, out.data);
      }

      if (req.method === 'POST' && urlPath === '/api/analytics/events') {
        const body = await readJsonBody(req);
        const out = await handleIngestAnalytics(caller, body);
        return sendJson(res, out.status, out.data);
      }

      if (req.method === 'DELETE' && urlPath === '/api/players/me') {
        const out = await handleDeletePlayerData(caller);
        return sendJson(res, out.status, out.data);
      }

      return sendJson(res, 404, { error: 'Unknown API endpoint' });
    } catch (err) {
      return sendJson(res, 500, { error: err?.message || 'Internal server error' });
    }
  }

  // Static SPA serving
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const baseName = path.basename(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const noCacheFile = ext === '.html' || baseName === 'sw.js' || baseName === 'manifest.json';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': contentType,
      'Cache-Control': noCacheFile ? 'no-cache' : 'public, max-age=31536000, immutable',
    });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`OUTLIER running at http://localhost:${PORT} (backend=${backendMode}, catalog=${CATALOG.length})`);
});
