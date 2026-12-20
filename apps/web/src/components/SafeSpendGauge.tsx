import type { ReactNode } from 'react';

export type SafeSpendStatus = 'short' | 'tight' | 'good' | 'great' | 'superb';

const CENTER = 90;
const RADIUS = 65;
const STROKE = 13;
const START_DEG = 140;
const SWEEP_DEG = 270;

function polar(angleDeg: number, radius: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [CENTER + radius * Math.cos(rad), CENTER + radius * Math.sin(rad)];
}

function arcPath(startDeg: number, endDeg: number): string {
  const [x1, y1] = polar(startDeg, RADIUS);
  const [x2, y2] = polar(endDeg, RADIUS);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function SafeSpendGauge({
  percent,
  status,
  ariaLabel,
  children,
}: {
  percent: number;
  status: SafeSpendStatus;
  ariaLabel: string;
  children: ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const progressEnd = START_DEG + SWEEP_DEG * (clamped / 100);
  const warm = status === 'short' || status === 'tight';
  const accent = warm ? 'var(--hero-danger)' : 'var(--hero-safe)';
  const [tx1, ty1] = polar(progressEnd, RADIUS - 14);
  const [tx2, ty2] = polar(progressEnd, RADIUS + 14);

  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-[120px] sm:max-w-[156px]"
      role="img"
      aria-label={ariaLabel}
    >
      <svg
        viewBox="0 0 180 180"
        className="absolute inset-0 h-full w-full"
        aria-hidden
        focusable="false"
      >
        <path
          d={arcPath(START_DEG, START_DEG + SWEEP_DEG)}
          fill="none"
          stroke="var(--hero-track)"
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
        {clamped > 0.4 ? (
          <path
            d={arcPath(START_DEG, progressEnd)}
            fill="none"
            stroke={accent}
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
        ) : null}

        <circle cx={CENTER} cy={CENTER} r={48} fill="var(--tone-light)" />

        <line
          x1={tx1}
          y1={ty1}
          x2={tx2}
          y2={ty2}
          stroke="var(--hero-bg)"
          strokeWidth={7}
          strokeLinecap="round"
        />
        <line
          x1={tx1}
          y1={ty1}
          x2={tx2}
          y2={ty2}
          stroke={accent}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}
