import type { SeeVisualSpec } from '../../types/puzzle';

interface SeeVisualProps {
  visual: SeeVisualSpec;
}

function buildPolygonPoints(sides: number, cx: number, cy: number, radius: number): string {
  const points: string[] = [];
  for (let i = 0; i < sides; i += 1) {
    const angle = (Math.PI * 2 * i) / sides - Math.PI / 2;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    points.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return points.join(' ');
}

const RING_COLORS: Record<string, string> = {
  teal: 'var(--family-see)',
  sand: '#D4A359',
  ink: 'var(--ink-primary)',
};

export function SeeVisual({ visual }: SeeVisualProps) {
  switch (visual.kind) {
    case 'polygon': {
      const points = buildPolygonPoints(visual.sides, 50, 50, 33);
      return (
        <svg
          viewBox="0 0 100 100"
          className="h-24 w-24 sm:h-28 sm:w-28"
          aria-hidden="true"
        >
          <g transform={`rotate(${visual.rotation} 50 50)`}>
            <polygon
              points={points}
              fill="var(--family-see-soft)"
              stroke="var(--family-see)"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />
            <circle cx="50" cy="50" r="3.5" fill="var(--family-see)" />
          </g>
        </svg>
      );
    }

    case 'asymmetric-glyph': {
      const transform = visual.mirrored
        ? `translate(50 50) rotate(${visual.rotation}) scale(-1 1) translate(-50 -50)`
        : `rotate(${visual.rotation} 50 50)`;

      return (
        <svg
          viewBox="0 0 100 100"
          className="h-24 w-24 sm:h-28 sm:w-28"
          aria-hidden="true"
        >
          <g transform={transform}>
            {/* Distinctive L-flag geometric mark with clear handedness */}
            <path
              d="M 32 22 L 32 76 L 68 76 L 68 62 L 46 62 L 46 44 L 62 44 L 62 32 L 46 32 L 46 22 Z"
              fill="var(--ink-primary)"
              stroke="var(--ink-primary)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="66" cy="28" r="6" fill="var(--accent-primary)" />
          </g>
        </svg>
      );
    }

    case 'dot-grid': {
      const positions = [26, 50, 74];
      const dotSet = new Set(visual.dots.map(([r, c]) => `${r}-${c}`));

      return (
        <svg
          viewBox="0 0 100 100"
          className="h-24 w-24 sm:h-28 sm:w-28"
          aria-hidden="true"
        >
          <rect
            x="12"
            y="12"
            width="76"
            height="76"
            rx="14"
            fill="var(--bg-surface-subtle)"
            stroke="var(--border-subtle)"
            strokeWidth="2"
          />
          {positions.map((y, row) =>
            positions.map((x, col) => {
              const active = dotSet.has(`${row}-${col}`);
              return (
                <circle
                  key={`${row}-${col}`}
                  cx={x}
                  cy={y}
                  r={active ? 7.2 : 2.5}
                  fill={active ? 'var(--ink-primary)' : 'var(--border-strong)'}
                  opacity={active ? 1 : 0.45}
                />
              );
            })
          )}
        </svg>
      );
    }

    case 'concentric-rings': {
      const [outer, middle, inner] = visual.colors;
      return (
        <svg
          viewBox="0 0 100 100"
          className="h-24 w-24 sm:h-28 sm:w-28"
          aria-hidden="true"
        >
          <circle cx="50" cy="50" r="38" fill={RING_COLORS[outer] ?? outer} />
          <circle cx="50" cy="50" r="25" fill={RING_COLORS[middle] ?? middle} />
          <circle cx="50" cy="50" r="12" fill={RING_COLORS[inner] ?? inner} />
        </svg>
      );
    }

    case 'overlap-pair': {
      const square = (
        <rect
          x="22"
          y="24"
          width="42"
          height="42"
          rx="7"
          fill="var(--family-think)"
          stroke="var(--bg-surface)"
          strokeWidth="4"
        />
      );
      const circle = (
        <circle
          cx="60"
          cy="58"
          r="23"
          fill="var(--accent-primary)"
          stroke="var(--bg-surface)"
          strokeWidth="4"
        />
      );

      return (
        <svg
          viewBox="0 0 100 100"
          className="h-24 w-24 sm:h-28 sm:w-28"
          aria-hidden="true"
        >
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
      // Directional arc trail behind the satellite at 12 o'clock (50, 18) so the
      // puzzle remains 100% readable even when Reduce Motion pauses animation.
      const trailPath = isCw
        ? 'M 22.3 34 A 32 32 0 0 1 50 18' // sweeps clockwise up to (50, 18)
        : 'M 77.7 34 A 32 32 0 0 0 50 18'; // sweeps counter-clockwise up to (50, 18)

      return (
        <svg
          viewBox="0 0 100 100"
          className="h-24 w-24 sm:h-28 sm:w-28"
          aria-hidden="true"
        >
          <circle
            cx="50"
            cy="50"
            r="32"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="2.5"
            strokeDasharray="4 4"
          />
          <circle cx="50" cy="50" r="5" fill="var(--ink-muted)" />
          <g transform={`rotate(${visual.startAngle} 50 50)`}>
            <g className={isCw ? 'orbit-cw' : 'orbit-ccw'}>
              <path
                d={trailPath}
                fill="none"
                stroke="var(--family-see)"
                strokeWidth="4.5"
                strokeLinecap="round"
                opacity="0.45"
              />
              <circle cx="50" cy="18" r="7.5" fill="var(--family-see)" />
              <circle cx="50" cy="18" r="2.8" fill="var(--bg-surface)" />
            </g>
          </g>
        </svg>
      );
    }
  }
}
