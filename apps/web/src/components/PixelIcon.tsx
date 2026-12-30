type PixelIconName = 'leaf' | 'coin' | 'calendar' | 'vault' | 'arrow' | 'plant';

type Rect = {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: 'frame' | 'moss' | 'gold' | 'goldDeep' | 'light';
};

const FILLS: Record<Rect['fill'], string> = {
  frame: 'var(--text)',
  moss: 'var(--moss)',
  gold: 'var(--gold)',
  goldDeep: 'var(--gold-deep)',
  light: 'var(--light)',
};

const r = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: Rect['fill'],
): Rect => ({ x, y, w, h, fill });

const SHAPES: Record<PixelIconName, Rect[]> = {
  leaf: [
    r(2, 2, 2, 2, 'frame'),
    r(4, 1, 2, 2, 'frame'),
    r(6, 2, 2, 2, 'moss'),
    r(8, 4, 2, 2, 'moss'),
    r(3, 4, 2, 2, 'moss'),
    r(5, 4, 2, 2, 'frame'),
    r(4, 6, 2, 2, 'moss'),
    r(6, 7, 2, 2, 'frame'),
    r(8, 8, 2, 2, 'frame'),
    r(9, 9, 2, 2, 'frame'),
  ],
  coin: [
    r(4, 1, 4, 2, 'gold'),
    r(3, 3, 6, 6, 'gold'),
    r(4, 9, 4, 2, 'gold'),
    r(4, 3, 2, 2, 'light'),
    r(7, 6, 2, 2, 'goldDeep'),
  ],
  calendar: [
    r(1, 2, 10, 9, 'frame'),
    r(2, 3, 8, 3, 'moss'),
    r(3, 7, 2, 2, 'moss'),
    r(7, 7, 2, 2, 'gold'),
    r(2, 1, 2, 2, 'frame'),
    r(8, 1, 2, 2, 'frame'),
  ],
  vault: [
    r(2, 2, 8, 8, 'frame'),
    r(3, 3, 6, 6, 'moss'),
    r(5, 4, 2, 2, 'frame'),
    r(5, 6, 2, 3, 'frame'),
    r(4, 1, 4, 1, 'gold'),
  ],
  arrow: [
    r(2, 5, 6, 2, 'frame'),
    r(6, 3, 2, 6, 'frame'),
    r(8, 5, 2, 2, 'frame'),
    r(5, 2, 2, 2, 'moss'),
    r(5, 8, 2, 2, 'moss'),
  ],
  plant: [
    r(5, 6, 2, 5, 'frame'),
    r(3, 3, 2, 2, 'frame'),
    r(2, 4, 2, 2, 'moss'),
    r(7, 2, 2, 2, 'frame'),
    r(8, 3, 2, 2, 'moss'),
    r(4, 1, 2, 2, 'gold'),
  ],
};

export function PixelIcon({
  name,
  className = '',
}: {
  name: PixelIconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 12 12"
      className={`lp-px ${className}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {SHAPES[name].map((rect, index) => (
        <rect
          key={index}
          x={rect.x}
          y={rect.y}
          width={rect.w}
          height={rect.h}
          fill={FILLS[rect.fill]}
        />
      ))}
    </svg>
  );
}
