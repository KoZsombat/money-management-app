import { useId, type ReactNode } from 'react';

export type SafeSpendStatus = 'short' | 'tight' | 'good' | 'great' | 'superb';

const CENTER = 120;
const RADIUS = 80;
const STROKE = 15;
const START_DEG = 140;
const SWEEP_DEG = 270;
const LABEL_RADIUS = 104;

const ZONE_ANGLES: { key: SafeSpendStatus; angle: number }[] = [
  { key: 'short', angle: 162 },
  { key: 'tight', angle: 212 },
  { key: 'good', angle: 266 },
  { key: 'great', angle: 320 },
  { key: 'superb', angle: 35 },
];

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
  labels,
  ariaLabel,
  children,
}: {
  percent: number;
  status: SafeSpendStatus;
  labels: Record<SafeSpendStatus, string>;
  ariaLabel: string;
  children: ReactNode;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const arcGradientId = `mm-gauge-arc-${uid}`;
  const bubbleGradientId = `mm-gauge-bubble-${uid}`;
  const clamped = Math.max(0, Math.min(100, percent));
  const progressEnd = START_DEG + SWEEP_DEG * (clamped / 100);
  const warm = status === 'short' || status === 'tight';
  const [tx1, ty1] = polar(progressEnd, RADIUS - 17);
  const [tx2, ty2] = polar(progressEnd, RADIUS + 17);

  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-[252px] sm:max-w-[268px]"
      role="img"
      aria-label={ariaLabel}
    >
      <svg
        viewBox="0 0 240 240"
        className="gauge-svg absolute inset-0 h-full w-full overflow-visible"
        aria-hidden
        focusable="false"
      >
        <defs>
          <linearGradient id={arcGradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={warm ? '#ffb36b' : '#25f499'} />
            <stop offset="0.55" stopColor={warm ? '#ff7a59' : '#6ff6dc'} />
            <stop offset="1" stopColor={warm ? '#ff5470' : '#ffe066'} />
          </linearGradient>
          <radialGradient id={bubbleGradientId} cx="30%" cy="22%" r="92%">
            <stop offset="0" stopColor="#fff2d8" />
            <stop offset="0.24" stopColor="#ffd3e6" />
            <stop offset="0.48" stopColor="#c5b2ff" />
            <stop offset="0.74" stopColor="#8fe8ff" />
            <stop offset="1" stopColor="#bcffd4" />
          </radialGradient>
        </defs>

        <path
          d={arcPath(START_DEG, START_DEG + SWEEP_DEG)}
          fill="none"
          stroke="var(--hero-track)"
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
        {clamped > 0.4 ? (
          <path
            className="gauge-progress"
            d={arcPath(START_DEG, progressEnd)}
            fill="none"
            stroke={`url(#${arcGradientId})`}
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
        ) : null}

        <circle
          className="gauge-bubble"
          cx={CENTER}
          cy={CENTER}
          r={60}
          fill={`url(#${bubbleGradientId})`}
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={60}
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth={1}
        />

        <line
          x1={tx1}
          y1={ty1}
          x2={tx2}
          y2={ty2}
          stroke="var(--hero-bg)"
          strokeWidth={9}
          strokeLinecap="round"
        />
        <line
          x1={tx1}
          y1={ty1}
          x2={tx2}
          y2={ty2}
          stroke={warm ? '#ff5470' : 'var(--hero-safe)'}
          strokeWidth={4}
          strokeLinecap="round"
        />

        {ZONE_ANGLES.map(({ key, angle }) => {
          const [x, y] = polar(angle, LABEL_RADIUS);
          const active = key === status;
          return (
            <text
              key={key}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              transform={`rotate(${angle + 90} ${x} ${y})`}
              fill={active ? 'var(--hero-safe)' : 'rgba(255,255,255,0.48)'}
              fontSize={9}
              fontWeight={active ? 800 : 600}
              letterSpacing="0.09em"
              style={{ textTransform: 'uppercase' }}
            >
              {labels[key].toLocaleUpperCase()}
            </text>
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}
