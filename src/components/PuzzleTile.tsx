import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import type { PuzzleFamily, PuzzleOption } from '../types/puzzle';
import { SeeVisual } from './visuals/SeeVisual';

export type TileVisualState = 'idle' | 'correct' | 'incorrect' | 'reveal-correct' | 'dimmed';

interface PuzzleTileProps {
  option: PuzzleOption;
  family: PuzzleFamily;
  index: number;
  state: TileVisualState;
  disabled: boolean;
  reduceMotion: boolean;
  onSelect: (optionId: string) => void;
}

export function PuzzleTile({
  option,
  family,
  index,
  state,
  disabled,
  reduceMotion,
  onSelect,
}: PuzzleTileProps) {
  const isSee = family === 'SEE' && option.visual;
  const isCrack = family === 'CRACK';

  let stateStyle: React.CSSProperties = {};
  if (state === 'correct' || state === 'reveal-correct') {
    stateStyle = {
      backgroundColor: 'var(--state-correct-soft)',
      borderColor: 'var(--state-correct)',
      boxShadow: '0 2px 0 var(--state-correct-border)',
    };
  } else if (state === 'incorrect') {
    stateStyle = {
      backgroundColor: 'var(--state-incorrect-soft)',
      borderColor: 'var(--state-incorrect)',
      boxShadow: '0 2px 0 var(--state-incorrect-border)',
    };
  } else if (state === 'dimmed') {
    stateStyle = {
      opacity: 0.5,
    };
  }

  return (
    <motion.button
      type="button"
      id={`puzzle-tile-${option.id}`}
      disabled={disabled}
      onClick={() => onSelect(option.id)}
      aria-label={`Option ${index + 1}: ${option.label}`}
      aria-pressed={state === 'correct' || state === 'incorrect'}
      animate={
        !reduceMotion && state === 'incorrect'
          ? { x: [0, -6, 6, -4, 4, 0] }
          : !reduceMotion && state === 'correct'
            ? { scale: [1, 1.025, 1] }
            : { x: 0, scale: 1 }
      }
      transition={{ duration: 0.28, ease: 'easeOut' }}
      style={stateStyle}
      className={[
        'outlier-tile relative flex w-full flex-col items-center justify-center rounded-2xl p-4 sm:p-5',
        isSee ? 'min-h-[144px] sm:min-h-[168px]' : 'min-h-[108px] sm:min-h-[124px]',
        !disabled ? 'outlier-tile-interactive cursor-pointer' : 'cursor-default',
      ].join(' ')}
    >
      {/* Subtle keyboard index hint */}
      <span
        aria-hidden="true"
        className="font-mono-num absolute top-2.5 left-3 text-[11px] font-medium select-none"
        style={{ color: 'var(--ink-muted)' }}
      >
        {index + 1}
      </span>

      {/* State badge on reveal */}
      {(state === 'correct' || state === 'reveal-correct') && (
        <span
          aria-hidden="true"
          className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full"
          style={{
            backgroundColor: 'var(--state-correct)',
            color: '#FFFFFF',
          }}
        >
          <Check className="h-3.5 w-3.5 stroke-[2.75]" />
        </span>
      )}

      {state === 'incorrect' && (
        <span
          aria-hidden="true"
          className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full"
          style={{
            backgroundColor: 'var(--state-incorrect)',
            color: '#FFFFFF',
          }}
        >
          <X className="h-3.5 w-3.5 stroke-[2.75]" />
        </span>
      )}

      {/* Tile Content */}
      {isSee && option.visual ? (
        <SeeVisual visual={option.visual} />
      ) : (
        <div className="flex flex-col items-center text-center">
          <span
            className={[
              isCrack
                ? 'font-mono-num text-2xl sm:text-3xl font-semibold tracking-tight'
                : 'text-lg sm:text-xl font-bold tracking-[0.06em]',
            ].join(' ')}
            style={{ color: 'var(--ink-primary)' }}
          >
            {option.label}
          </span>
          {option.sublabel && (
            <span className="mt-1 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
              {option.sublabel}
            </span>
          )}
        </div>
      )}
    </motion.button>
  );
}
