import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Sparkles } from 'lucide-react';
import { triggerHaptic } from '../engine/haptics';
import { soundEngine } from '../engine/sound';

interface HeroSpecimenProps {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
  onStartDaily: () => void;
}

const TEASER_TILES = [
  { id: 't1', rotation: 0, isOutlier: false, label: 'Diagonal bar aligned 45 degrees' },
  { id: 't2', rotation: 0, isOutlier: false, label: 'Diagonal bar aligned 45 degrees' },
  { id: 't3', rotation: 90, isOutlier: true, label: 'Diagonal bar flipped perpendicular' },
  { id: 't4', rotation: 0, isOutlier: false, label: 'Diagonal bar aligned 45 degrees' },
];

/**
 * Live playable micro-puzzle right on the Home screen so new visitors
 * experience OUTLIER's core verb within 2 seconds—no tutorial required.
 */
export function HeroSpecimen({
  soundEnabled,
  hapticsEnabled,
  reduceMotion,
  onStartDaily,
}: HeroSpecimenProps) {
  const [solved, setSolved] = useState(false);
  const [wrongId, setWrongId] = useState<string | null>(null);

  const handleTap = (tileId: string, isOutlier: boolean) => {
    if (solved) return;
    if (isOutlier) {
      soundEngine.playCorrect(soundEnabled);
      triggerHaptic('correct', hapticsEnabled);
      setWrongId(null);
      setSolved(true);
    } else {
      soundEngine.playIncorrect(soundEnabled);
      triggerHaptic('incorrect', hapticsEnabled);
      setWrongId(tileId);
      window.setTimeout(() => setWrongId(null), 480);
    }
  };

  return (
    <div className="outlier-stage rounded-3xl p-3.5 sm:p-4">
      <div className="mb-2.5 flex items-center justify-between px-1">
        <span
          className="text-[11px] font-bold tracking-[0.12em] uppercase"
          style={{ color: solved ? 'var(--state-correct)' : 'var(--ink-muted)' }}
        >
          {solved ? 'Spotted · Ready for today’s 5?' : 'Try one · Tap the outlier'}
        </span>
        {solved && (
          <button
            type="button"
            onClick={onStartDaily}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold"
            style={{ color: 'var(--accent-primary)' }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Start Daily</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {TEASER_TILES.map((tile) => {
          const isWrong = wrongId === tile.id;
          const isSolvedOutlier = solved && tile.isOutlier;

          return (
            <motion.button
              key={tile.id}
              id={`hero-teaser-${tile.id}`}
              type="button"
              onClick={() => handleTap(tile.id, tile.isOutlier)}
              aria-label={tile.label}
              animate={
                !reduceMotion && isWrong
                  ? { x: [0, -4, 4, -2, 2, 0] }
                  : !reduceMotion && isSolvedOutlier
                    ? { scale: [1, 1.06, 1] }
                    : { x: 0, scale: 1 }
              }
              transition={{ duration: 0.24 }}
              style={
                isSolvedOutlier
                  ? {
                      backgroundColor: 'var(--state-correct-soft)',
                      borderColor: 'var(--state-correct)',
                      boxShadow: '0 2px 0 var(--state-correct-border)',
                    }
                  : isWrong
                    ? {
                        backgroundColor: 'var(--state-incorrect-soft)',
                        borderColor: 'var(--state-incorrect)',
                      }
                    : solved
                      ? { opacity: 0.5 }
                      : {}
              }
              className={[
                'outlier-tile relative flex aspect-square items-center justify-center rounded-2xl p-2.5',
                !solved ? 'outlier-tile-interactive cursor-pointer' : 'cursor-default',
              ].join(' ')}
            >
              <svg viewBox="0 0 64 64" className="h-full w-full max-w-[44px]" aria-hidden="true">
                <g transform={`rotate(${tile.rotation} 32 32)`}>
                  <line
                    x1="14"
                    y1="50"
                    x2="50"
                    y2="14"
                    stroke={isSolvedOutlier ? 'var(--state-correct)' : 'var(--ink-primary)'}
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="5.5"
                    fill={isSolvedOutlier ? 'var(--accent-primary)' : 'var(--family-see)'}
                  />
                </g>
              </svg>

              {isSolvedOutlier && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full"
                  style={{ backgroundColor: 'var(--state-correct)', color: '#FFFFFF' }}
                >
                  <Check className="h-3 w-3 stroke-[3]" />
                </span>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
