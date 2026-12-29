import type { DifficultyStage } from '../../adaptiveDifficulty';
import type {
  ChallengeCandidate,
  ChallengeGenerator,
  SolverVerificationResult,
} from '../schema';
import { canonicalJson, createSeededRng } from '../seededRng';

const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'hexagon'] as const;
const FILLS = ['solid', 'outline', 'striped'] as const;
const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;

interface OpticalCell {
  shape: string;
  fill: string;
  rotation: number;
  dots: number;
}

/**
 * Generator 1: Visual Optical Grid Anomaly (vis_optical_grid@1.0.0)
 * Produces deterministic SVG-spec 3x3 or 4x4 grids where exactly one cell
 * violates a single controlled visual attribute (shape, rotation, fill, or dot count).
 */
export const visualOpticalGridGenerator: ChallengeGenerator = {
  generatorId: 'vis_optical_grid',
  version: '1.0.0',
  pillar: 'visual',
  mechanicFamily: 'optical_anomaly_grid',
  supportedStages: [1, 6],

  validateParams(params) {
    if (params?.gridSize !== undefined) {
      const gs = Number(params.gridSize);
      if (![3, 4].includes(gs)) return { valid: false, reason: 'gridSize must be 3 or 4' };
    }
    return { valid: true };
  },

  generate(seed: string, stage: DifficultyStage, params?: Record<string, unknown>): ChallengeCandidate {
    const rng = createSeededRng(`vis_optical_grid@1.0.0::${stage}::${seed}`);
    const gridSize = Number(params?.gridSize) || (stage <= 3 ? 3 : 4);
    const totalCells = gridSize * gridSize;

    const baseShape = rng.pick(SHAPES);
    const baseFill = rng.pick(FILLS);
    const baseRotation = rng.pick(ANGLES);
    const baseDots = rng.nextRange(1, Math.min(5, 2 + stage));

    const anomalyModes =
      stage <= 2
        ? (['shape', 'fill'] as const)
        : stage <= 4
          ? (['rotation', 'dots', 'fill'] as const)
          : (['rotation', 'dots'] as const);
    const anomalyAttr = rng.pick(anomalyModes);
    const outlierIndex = rng.nextInt(totalCells);

    const baseCell: OpticalCell = {
      shape: baseShape,
      fill: baseFill,
      rotation: baseRotation,
      dots: baseDots,
    };

    const outlierCell: OpticalCell = { ...baseCell };
    let explanation = '';

    if (anomalyAttr === 'shape') {
      const alts = SHAPES.filter((s) => s !== baseShape);
      outlierCell.shape = rng.pick(alts);
      explanation = `Tile #${outlierIndex + 1} is a ${outlierCell.shape}, while every other tile is a ${baseShape}.`;
    } else if (anomalyAttr === 'fill') {
      const alts = FILLS.filter((f) => f !== baseFill);
      outlierCell.fill = rng.pick(alts);
      explanation = `Tile #${outlierIndex + 1} uses ${outlierCell.fill} shading, while all others are ${baseFill}.`;
    } else if (anomalyAttr === 'rotation') {
      // Ensure shape is asymmetric when using rotation (triangle/diamond/hexagon)
      const rotShapes = ['triangle', 'diamond'] as const;
      const chosenShape = rng.pick(rotShapes);
      baseCell.shape = chosenShape;
      outlierCell.shape = chosenShape;
      const delta = stage >= 5 ? 45 : 90;
      outlierCell.rotation = (baseRotation + delta) % 360;
      explanation = `Tile #${outlierIndex + 1} is rotated by ${delta}° compared to the other ${totalCells - 1} tiles.`;
    } else {
      const delta = rng.nextInt(2) === 0 ? 1 : -1;
      outlierCell.dots = Math.max(0, baseDots + delta);
      if (outlierCell.dots === baseDots) outlierCell.dots = baseDots + 1;
      explanation = `Tile #${outlierIndex + 1} contains ${outlierCell.dots} inner dots, while every other tile contains ${baseDots}.`;
    }

    const cells: OpticalCell[] = Array.from({ length: totalCells }, (_, idx) =>
      idx === outlierIndex ? { ...outlierCell } : { ...baseCell }
    );

    return {
      pillar: 'visual',
      mechanicFamily: 'optical_anomaly_grid',
      templateId: `optical_${gridSize}x${gridSize}_${anomalyAttr}`,
      source: 'procedural',
      generatorId: this.generatorId,
      generatorVersion: this.version,
      seed,
      params: { gridSize, anomalyAttr },
      instruction: `Spot the single visual outlier in this ${gridSize}×${gridSize} grid.`,
      payload: { gridSize, cells },
      solution: {
        canonicalAnswer: outlierIndex,
        explanation,
        solverProof: `unique_cell_frequency(1/${totalCells}) at index ${outlierIndex}`,
      },
      assignedStage: stage,
      complexityVector: {
        reasoningSteps: stage <= 2 ? 1 : 2,
        elementCount: totalCells,
        memoryLoad: 1,
        timePressure: 1,
        distractorSimilarity: anomalyAttr === 'rotation' || anomalyAttr === 'dots' ? 5 : 3,
      },
      estimatedSolveMs: 4500 + totalCells * 350,
      structuralKey: `visual::optical_grid::${gridSize}x${gridSize}::${anomalyAttr}`,
      parameterSignature: `${gridSize}:${anomalyAttr}:${baseCell.shape}:${baseCell.fill}:${baseCell.rotation}:${baseCell.dots}:${outlierIndex}`,
    };
  },

  verify(candidate: ChallengeCandidate): SolverVerificationResult {
    const cells = candidate.payload.cells as OpticalCell[] | undefined;
    if (!Array.isArray(cells) || cells.length < 4) {
      return { passed: false, uniqueSolution: false, reason: 'Invalid cells array' };
    }
    const counts = new Map<string, number[]>();
    cells.forEach((cell, idx) => {
      const key = canonicalJson(cell);
      const list = counts.get(key) ?? [];
      list.push(idx);
      counts.set(key, list);
    });
    const singletons = Array.from(counts.values()).filter((idxs) => idxs.length === 1);
    if (singletons.length !== 1 || counts.size !== 2) {
      return {
        passed: false,
        uniqueSolution: false,
        reason: `Expected exactly 1 unique outlier cell and 1 baseline group, found ${singletons.length} singletons`,
      };
    }
    const computed = singletons[0][0];
    const match = computed === candidate.solution.canonicalAnswer;
    return {
      passed: match,
      uniqueSolution: true,
      computedAnswer: computed,
      proof: `verified_singleton_index=${computed}`,
      reason: match ? undefined : 'Computed outlier index does not match canonicalAnswer',
    };
  },
};

type Point = [number, number];

function normalizePolyomino(pts: Point[]): string {
  const minX = Math.min(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  return pts
    .map(([x, y]) => [x - minX, y - minY] as Point)
    .sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]))
    .map(([x, y]) => `${x},${y}`)
    .join(';');
}

function rotate90(pts: Point[]): Point[] {
  return pts.map(([x, y]) => [-y, x]);
}

function mirrorX(pts: Point[]): Point[] {
  return pts.map(([x, y]) => [-x, y]);
}

function allRotations(pts: Point[]): Set<string> {
  const set = new Set<string>();
  let cur = pts;
  for (let i = 0; i < 4; i += 1) {
    set.add(normalizePolyomino(cur));
    cur = rotate90(cur);
  }
  return set;
}

const ASYMMETRIC_BASES: readonly Point[][] = [
  [[0, 0], [0, 1], [0, 2], [1, 2]], // L-tetromino
  [[0, 0], [1, 0], [1, 1], [2, 1]], // Z-tetromino
  [[0, 0], [0, 1], [0, 2], [1, 2], [1, 3]], // N-pentomino
  [[0, 0], [1, 0], [1, 1], [1, 2], [2, 1]], // F-pentomino
  [[0, 0], [0, 1], [0, 2], [0, 3], [1, 1]], // Y-pentomino
  [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], // W-offset
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1]], // P-pentomino
];

/**
 * Generator 2: Visual 2D Rotation vs. Mirror Match (vis_rotation@1.0.0)
 * Generates an asymmetric polyomino reference and 4 candidate figures where
 * exactly ONE is a true rigid rotation (90/180/270 deg) and the other 3 are
 * chiral mirrors or perturbed shapes.
 */
export const visualRotationGenerator: ChallengeGenerator = {
  generatorId: 'vis_rotation',
  version: '1.0.0',
  pillar: 'visual',
  mechanicFamily: 'spatial_rotation',
  supportedStages: [2, 6],

  validateParams() {
    return { valid: true };
  },

  generate(seed: string, stage: DifficultyStage): ChallengeCandidate {
    const rng = createSeededRng(`vis_rotation@1.0.0::${stage}::${seed}`);
    const base = rng.pick(ASYMMETRIC_BASES);
    const rotSteps = rng.nextRange(1, 3); // 90, 180, or 270 deg

    let target = base;
    for (let i = 0; i < rotSteps; i += 1) target = rotate90(target);
    const validRots = allRotations(base);

    // Build 3 guaranteed non-rotation distractors (mirrors + altered cell shapes)
    const distractors: Point[][] = [];
    const seenNorms = new Set<string>([normalizePolyomino(target)]);

    let mirrored = mirrorX(base);
    for (let i = 0; i < 4 && distractors.length < 2; i += 1) {
      const norm = normalizePolyomino(mirrored);
      if (!validRots.has(norm) && !seenNorms.has(norm)) {
        distractors.push(mirrored);
        seenNorms.add(norm);
      }
      mirrored = rotate90(mirrored);
    }

    // Fill remaining distractors with distinct chiral shapes
    for (const alt of rng.shuffle(ASYMMETRIC_BASES)) {
      if (distractors.length >= 3) break;
      const norm = normalizePolyomino(alt);
      if (!validRots.has(norm) && !seenNorms.has(norm)) {
        distractors.push(alt);
        seenNorms.add(norm);
      }
    }

    const rawOptions = [
      { isTarget: true, points: target },
      ...distractors.slice(0, 3).map((pts) => ({ isTarget: false, points: pts })),
    ];
    const shuffled = rng.shuffle(rawOptions);
    const correctIndex = shuffled.findIndex((o) => o.isTarget);
    const degrees = rotSteps * 90;

    return {
      pillar: 'visual',
      mechanicFamily: 'spatial_rotation',
      templateId: `rotation_polyomino_${degrees}deg`,
      source: 'procedural',
      generatorId: this.generatorId,
      generatorVersion: this.version,
      seed,
      params: { degrees },
      instruction: 'Which figure is a true rotation of the reference shape (not flipped or altered)?',
      payload: {
        reference: base,
        options: shuffled.map((o, idx) => ({ id: `opt_${idx}`, points: o.points })),
      },
      solution: {
        canonicalAnswer: correctIndex,
        explanation: `Option ${correctIndex + 1} is the reference shape rotated ${degrees}° clockwise without mirroring.`,
        solverProof: `rigid_rotation_match(${degrees}deg) unique=true`,
      },
      assignedStage: stage,
      complexityVector: {
        reasoningSteps: 2,
        elementCount: base.length * 5,
        memoryLoad: 2,
        timePressure: 1,
        distractorSimilarity: 5,
      },
      estimatedSolveMs: 7000 + stage * 800,
      structuralKey: `visual::spatial_rotation::${base.length}cells::${degrees}deg`,
      parameterSignature: `${normalizePolyomino(base)}:${degrees}:${correctIndex}`,
    };
  },

  verify(candidate: ChallengeCandidate): SolverVerificationResult {
    const ref = candidate.payload.reference as Point[] | undefined;
    const opts = candidate.payload.options as Array<{ id: string; points: Point[] }> | undefined;
    if (!Array.isArray(ref) || !Array.isArray(opts) || opts.length !== 4) {
      return { passed: false, uniqueSolution: false, reason: 'Invalid rotation payload' };
    }
    const validRots = allRotations(ref);
    const matches: number[] = [];
    opts.forEach((opt, idx) => {
      if (validRots.has(normalizePolyomino(opt.points))) matches.push(idx);
    });
    if (matches.length !== 1) {
      return {
        passed: false,
        uniqueSolution: false,
        reason: `Expected 1 valid rotation, found ${matches.length}`,
      };
    }
    const computed = matches[0];
    return {
      passed: computed === candidate.solution.canonicalAnswer,
      uniqueSolution: true,
      computedAnswer: computed,
      proof: `verified_rigid_rotation_option=${computed}`,
    };
  },
};
