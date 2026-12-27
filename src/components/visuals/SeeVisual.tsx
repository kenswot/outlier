import type { SeeVisualSpec } from '../../types/puzzle';

interface SeeVisualProps {
  visual: SeeVisualSpec;
  revealed?: boolean;
  compact?: boolean;
}

function getPolygonVertices(sides: number, cx: number, cy: number, radius: number) {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < sides; i += 1) {
    const angle = (Math.PI * 2 * i) / sides - Math.PI / 2;
    pts.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }
  return pts;
}

const RING_COLORS: Record<string, string> = {
  teal: 'var(--family-see)',
  sand: '#D49A42',
  ink: 'var(--ink-primary)',
};

export function SeeVisual({ visual, revealed = false, compact = false }: SeeVisualProps) {
  const sizeClass = compact
    ? 'h-16 w-16 sm:h-20 sm:w-20'
    : 'h-28 w-28 sm:h-32 sm:w-32';

  switch (visual.kind) {
    case 'field-wedge': {
      return (
        <svg viewBox="0 0 100 100" className={sizeClass} aria-hidden="true">
          <g transform={`rotate(${visual.rotation} 50 50)`}>
            {/* Bold architectural quarter-wedge + anchor dot */}
            <path
              d="M 22 78 L 22 24 A 54 54 0 0 1 76 78 Z"
              fill="var(--family-see)"
              opacity="0.92"
            />
            <circle cx="72" cy="28" r="7.5" fill="var(--ink-primary)" opacity="0.22" />
            {revealed && (
              <line
                x1="22"
                y1="78"
                x2="74"
                y2="26"
                stroke="var(--accent-primary)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="5 5"
              />
            )}
          </g>
        </svg>
      );
    }

    case 'polygon': {
      const vertices = getPolygonVertices(visual.sides, 50, 50, 35);
      const points = vertices.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
      return (
        <svg viewBox="0 0 100 100" className={sizeClass} aria-hidden="true">
          <g transform={`rotate(${visual.rotation} 50 50)`}>
            <polygon
              points={points}
              fill="var(--family-see-soft)"
              stroke="var(--family-see)"
              strokeWidth="4.8"
              strokeLinejoin="round"
            />
            {revealed ? (
              vertices.map((v, i) => (
                <circle
                  key={i}
                  cx={v.x}
                  cy={v.y}
                  r="4.6"
                  fill={visual.sides === 6 ? 'var(--accent-primary)' : 'var(--family-see)'}
                  stroke="var(--bg-surface)"
                  strokeWidth="1.8"
                />
              ))
            ) : (
              <circle cx="50" cy="50" r="4.2" fill="var(--family-see)" />
            )}
          </g>
        </svg>
      );
    }

    case 'asymmetric-glyph': {
      const transform = visual.mirrored
        ? `translate(50 50) rotate(${visual.rotation}) scale(-1 1) translate(-50 -50)`
        : `rotate(${visual.rotation} 50 50)`;

      return (
        <svg viewBox="0 0 100 100" className={sizeClass} aria-hidden="true">
          {revealed && visual.mirrored && (
            <line
              x1="50"
              y1="10"
              x2="50"
              y2="90"
              stroke="var(--accent-primary)"
              strokeWidth="2.5"
              strokeDasharray="4 4"
            />
          )}
          <g transform={transform}>
            <path
              d="M 28 18 L 28 80 L 72 80 L 72 64 L 44 64 L 44 45 L 63 45 L 63 31 L 44 31 L 44 18 Z"
              fill="var(--ink-primary)"
              stroke="var(--ink-primary)"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="68" cy="26" r="7.5" fill="var(--accent-primary)" />
          </g>
        </svg>
      );
    }

    case 'concentric-rings': {
      const [outer, middle, inner] = visual.colors;
      return (
        <svg viewBox="0 0 100 100" className={sizeClass} aria-hidden="true">
          <circle cx="50" cy="50" r="41" fill={RING_COLORS[outer] ?? outer} />
          <circle cx="50" cy="50" r="27" fill={RING_COLORS[middle] ?? middle} />
          <circle cx="50" cy="50" r="13.5" fill={RING_COLORS[inner] ?? inner} />
        </svg>
      );
    }

    case 'overlap-pair': {
      const square = (
        <rect
          x="19"
          y="21"
          width="45"
          height="45"
          rx="8"
          fill="var(--family-think)"
          stroke="var(--bg-surface)"
          strokeWidth="4.5"
        />
      );
      const circle = (
        <circle
          cx="61"
          cy="60"
          r="25"
          fill="var(--accent-primary)"
          stroke="var(--bg-surface)"
          strokeWidth="4.5"
        />
      );

      return (
        <svg viewBox="0 0 100 100" className={sizeClass} aria-hidden="true">
          <g transform={`rotate(${visual.rotation} 50 50)`}>
            {visual.topShape === 'circle' ? (
              <>
                {square}
                {circle}
              </>
            ) : (
              <>
                {circle}
                {square}
              </>
            )}
          </g>
        </svg>
      );
    }

    case 'orbit-dial': {
      const isCw = visual.direction === 'cw';
      // Sweeping comet arc + unmistakable directional arrowhead at 12 o'clock (50, 16)
      const trailPath = isCw
        ? 'M 20.5 33 A 34 34 0 0 1 50 16'
        : 'M 79.5 33 A 34 34 0 0 0 50 16';
      const arrowPoints = isCw
        ? '56,16 45,10 47,22' // points right (clockwise at top of circle)
        : '44,16 55,10 53,22'; // points left (counter-clockwise at top of circle)

      return (
        <svg viewBox="0 0 100 100" className={sizeClass} aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r="34"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="2.5"
            strokeDasharray="4 5"
          />
          <circle cx="50" cy="50" r="5" fill="var(--ink-muted)" opacity="0.6" />
          <g transform={`rotate(${visual.startAngle} 50 50)`}>
            <g className={isCw ? 'orbit-cw' : 'orbit-ccw'}>
              <path
                d={trailPath}
                fill="none"
                stroke={isCw ? 'var(--family-see)' : 'var(--family-see)'}
                strokeWidth="5"
                strokeLinecap="round"
                opacity="0.4"
              />
              <polygon
                points={arrowPoints}
                fill={revealed && !isCw ? 'var(--accent-primary)' : 'var(--family-see)'}
              />
            </g>
          </g>
        </svg>
      );
    }
  }
}
