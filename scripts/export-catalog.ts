import fs from 'node:fs';
import path from 'node:path';
import { PUZZLES } from '../src/data/puzzles';
import { computePuzzleStage } from '../src/engine/adaptiveDifficulty';

const outDir = path.join(process.cwd(), 'server');
fs.mkdirSync(outDir, { recursive: true });

const meta = PUZZLES.map((p) => ({
  id: p.id,
  worldId: p.worldId,
  family: p.family,
  layout: p.layout,
  type: p.type,
  difficulty: p.difficulty,
  stage: computePuzzleStage(p),
  validationStatus: p.validationStatus ?? 'approved',
}));

fs.writeFileSync(path.join(outDir, 'catalog-meta.json'), JSON.stringify(meta, null, 2) + '\n');
console.log(`Exported ${meta.length} puzzle metadata records to server/catalog-meta.json`);
