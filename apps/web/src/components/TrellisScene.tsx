import { useEffect, useRef } from 'react';

export type TrellisSceneKind =
  | 'hero'
  | 'problem'
  | 'steps'
  | 'example'
  | 'features'
  | 'audience-0'
  | 'audience-1'
  | 'audience-2'
  | 'privacy'
  | 'faq'
  | 'final'
  | 'auth'
  | 'app';

type Ctx = CanvasRenderingContext2D;
type Stop = [number, string];

const C = {
  ink: '#072017',
  deep: '#05130d',
  forest: '#0f3b26',
  leaf: '#2f6a47',
  sageDark: '#5f7350',
  sage: '#99a57b',
  sageLight: '#aeb893',
  moss: '#c6d88d',
  soft: '#e6efc8',
  gold: '#d9b56a',
  goldDeep: '#8c6425',
  paper: '#f1eee1',
  paper2: '#e8e3d2',
  cream: '#fbf8ee',
} as const;

const ANIMATED: Partial<Record<TrellisSceneKind, true>> = {
  hero: true,
  auth: true,
  steps: true,
  example: true,
  final: true,
  app: true,
};

const rgbOf = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const hexOf = (r: number, g: number, b: number) =>
  '#' +
  [r, g, b]
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

const mix = (a: string, b: string, t: number) => {
  const x = rgbOf(a);
  const y = rgbOf(b);
  return hexOf(
    x[0] + (y[0] - x[0]) * t,
    x[1] + (y[1] - x[1]) * t,
    x[2] + (y[2] - x[2]) * t,
  );
};

const ramp = (stops: Stop[], t: number): string => {
  const u = Math.max(0, Math.min(1, t));
  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i];
    const b = stops[i + 1];
    if (!a || !b) continue;
    if (u >= a[0] && u <= b[0]) {
      return mix(a[1], b[1], (u - a[0]) / Math.max(0.0001, b[0] - a[0]));
    }
  }
  return stops[stops.length - 1]?.[1] ?? C.ink;
};

const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

const px = (
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) => {
  ctx.fillStyle = color;
  ctx.fillRect(
    Math.round(x),
    Math.round(y),
    Math.max(1, Math.round(w)),
    Math.max(1, Math.round(h)),
  );
};

const dot = (ctx: Ctx, cx: number, cy: number, r: number, color: string) => {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y += 1) {
    const w = Math.round(Math.sqrt(Math.max(0, r * r - y * y)));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
};

function sky(ctx: Ctx, cw: number, ch: number, horizon: number, stops: Stop[]) {
  const hz = Math.max(2, Math.round(ch * horizon));
  px(ctx, 0, 0, cw, ch, stops[stops.length - 1]?.[1] ?? C.ink);
  for (let y = 0; y <= hz; y += 1) {
    ctx.fillStyle = ramp(stops, y / hz);
    ctx.fillRect(0, y, cw, 1);
  }
  for (let y = 2; y < hz; y += 3) {
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = ramp(stops, Math.min(1, y / hz + 0.08));
    ctx.fillRect(0, y, cw, 1);
    ctx.globalAlpha = 1;
  }
}

function stars(
  ctx: Ctx,
  cw: number,
  maxY: number,
  count: number,
  seed: number,
  t: number,
) {
  const r = rng(seed);
  for (let i = 0; i < count; i += 1) {
    const x = Math.round(r() * cw);
    const y = Math.round(r() * maxY);
    const big = r() > 0.86;
    ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 0.7 + i));
    px(ctx, x, y, big ? 2 : 1, big ? 2 : 1, i % 4 === 0 ? C.gold : C.soft);
  }
  ctx.globalAlpha = 1;
}

function sun(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  core: string,
  halo: string,
  t = 0,
) {
  const pulse = 1 + Math.sin(t * 0.55) * 0.04;
  ctx.globalAlpha = 0.1;
  dot(ctx, cx, cy, Math.round(r * 2.1 * pulse), halo);
  ctx.globalAlpha = 0.18;
  dot(ctx, cx, cy, Math.round(r * 1.45 * pulse), halo);
  ctx.globalAlpha = 1;
  dot(ctx, cx, cy, Math.round(r), core);
  ctx.globalAlpha = 0.5;
  dot(
    ctx,
    Math.round(cx - r * 0.25),
    Math.round(cy - r * 0.25),
    Math.max(1, Math.round(r * 0.55)),
    mix(core, C.cream, 0.5),
  );
  ctx.globalAlpha = 1;
}

function hills(
  ctx: Ctx,
  cw: number,
  ch: number,
  base: number,
  amp: number,
  freq: number,
  phase: number,
  color: string,
  light?: string,
) {
  for (let x = 0; x < cw; x += 1) {
    const y = Math.round(
      base +
        Math.sin(x * freq + phase) * amp +
        Math.sin(x * freq * 2.4 + phase * 1.7) * amp * 0.32,
    );
    px(ctx, x, y, 1, ch - y, color);
    if (light) px(ctx, x, y, 1, 1, light);
  }
}

function ground(
  ctx: Ctx,
  cw: number,
  ch: number,
  y: number,
  color: string,
  edge?: string,
) {
  px(ctx, 0, y, cw, ch - y, color);
  if (edge) px(ctx, 0, y, cw, 1, edge);
}

function texture(
  ctx: Ctx,
  cw: number,
  ch: number,
  y0: number,
  colors: string[],
  count: number,
  seed: number,
) {
  const r = rng(seed);
  for (let i = 0; i < count; i += 1) {
    const x = Math.round(r() * cw);
    const y = Math.round(y0 + r() * (ch - y0));
    const w = r() > 0.8 ? 2 : 1;
    ctx.globalAlpha = 0.18 + r() * 0.2;
    px(ctx, x, y, w, 1, colors[i % colors.length] ?? C.ink);
  }
  ctx.globalAlpha = 1;
}

function cloud(ctx: Ctx, cw: number, y: number, seed: number, color: string) {
  const r = rng(seed);
  const x = Math.round(r() * cw * 0.8);
  const w = Math.round(cw * (0.1 + r() * 0.14));
  px(ctx, x, y, w, 2, color);
  px(ctx, x - Math.round(w * 0.18), y + 1, Math.round(w * 0.34), 1, color);
  px(ctx, x + Math.round(w * 0.6), y + 2, Math.round(w * 0.5), 1, color);
}

function drawPath(
  ctx: Ctx,
  cw: number,
  ch: number,
  fromX: number,
  toX: number,
  topY: number,
  color: string,
  accent?: string,
) {
  for (let y = topY; y < ch; y += 1) {
    const t = (y - topY) / Math.max(1, ch - topY);
    const cx = toX + (fromX - toX) * t + Math.sin(t * Math.PI) * cw * 0.045;
    const half = Math.max(1, 1.2 + t * cw * 0.035);
    px(ctx, cx - half, y, half * 2, 1, color);
    if (accent && y % 7 === 0) {
      px(ctx, cx - half * 0.6, y, Math.max(2, half * 0.9), 1, accent);
    }
  }
}

type TrellisOptions = {
  x: number;
  base: number;
  h: number;
  w: number;
  frame?: string;
  rail?: string;
  vine?: string;
  leaf?: string;
  glow?: string;
  rows?: number;
  lanterns?: number;
  t?: number;
  post?: number;
  gate?: boolean;
};

function trellis(ctx: Ctx, cw: number, o: TrellisOptions) {
  const x = Math.round(o.x);
  const base = Math.round(o.base);
  const h = Math.round(o.h);
  const w = Math.round(o.w);
  const l = Math.round(x - w);
  const r = Math.round(x + w);
  const top = base - h;
  const pw = Math.max(
    1,
    o.post || Math.min(3, Math.max(1, Math.round(cw / 110))),
  );
  const frame = o.frame || C.ink;
  const rail = o.rail || C.moss;
  const vine = o.vine || C.leaf;
  const leaf = o.leaf || C.moss;
  const glow = o.glow || C.gold;
  const rows = o.rows || 4;
  const lanterns = o.lanterns === undefined ? 4 : o.lanterns;
  const t = o.t || 0;
  px(ctx, l, top, pw, h, frame);
  px(ctx, r, top, pw, h, frame);
  px(ctx, l - 1, top - 1, Math.min(2, pw + 1), 2, frame);
  px(ctx, r + pw - 1, top - 1, Math.min(2, pw + 1), 2, frame);
  px(ctx, l - pw * 2, top, r - l + pw * 4, pw, frame);
  for (let i = 1; i <= rows; i += 1) {
    const y = Math.round(top + (h * i) / (rows + 1));
    px(ctx, l + 1, y, Math.max(2, r - l - 1), 1, rail);
    if (o.gate) {
      for (let gx = l + 4; gx < r; gx += 4) px(ctx, gx, y - 2, 1, 5, rail);
    }
  }
  for (const side of [l, r]) {
    const isLeft = side === l;
    for (let j = 0; j < Math.max(4, Math.round(h / 9)); j += 1) {
      const vy =
        base -
        5 -
        j * 9 +
        Math.sin(t * 0.8 + j * 1.4 + (isLeft ? 0 : 1.6)) * 0.8;
      const dir = (j % 2 ? 1 : -1) * (isLeft ? 1 : -1);
      const sx = isLeft ? side + pw : side - 2;
      px(ctx, sx + dir * 2, vy, 3, 2, j % 2 ? leaf : vine);
      if (j % 3 === 0) px(ctx, sx + dir * 4, vy - 2, 2, 2, leaf);
      if (j % 4 === 1) px(ctx, sx + dir * 3, vy + 2, 2, 2, glow);
    }
  }
  for (let j = 0; j < 6; j += 1) {
    const vx = l + ((j + 1) / 7) * (r - l);
    px(ctx, vx, top - 2, 2, 2, j % 2 ? leaf : C.moss);
    px(ctx, vx + 1, top - 1, 2, 2, vine);
    if (j === 2 || j === 4) px(ctx, vx + 1, top - 3, 2, 2, glow);
  }
  for (let k = 0; k < lanterns; k += 1) {
    const fx = Math.round(l + ((k + 1) / (lanterns + 1)) * (r - l));
    const fy = Math.round(
      top + h * (0.26 + (k % 2) * 0.18) + Math.sin(t * 1.1 + k) * 1.1,
    );
    px(ctx, fx, top, 1, Math.max(2, fy - top), vine);
    ctx.globalAlpha = 0.16;
    dot(ctx, fx + 1, fy + 1, 4, glow);
    ctx.globalAlpha = 1;
    px(ctx, fx, fy, 3, 3, glow);
    px(ctx, fx, fy + 3, 3, 1, C.goldDeep);
    px(ctx, fx - 1, fy - 1, 5, 1, leaf);
  }
}

function gardenEdges(
  ctx: Ctx,
  cw: number,
  ch: number,
  base: number,
  t: number,
  seed: number,
  scale = 1,
) {
  const r = rng(seed);
  for (let side = 0; side < 2; side += 1) {
    const edge = side === 0 ? 0 : cw - 1;
    const count = Math.max(4, Math.round(cw * 0.05));
    for (let i = 0; i < count; i += 1) {
      const offset = r() * cw * 0.14 * scale;
      const x = Math.round(edge + (side === 0 ? offset : -offset));
      const hgt = Math.round(4 + r() * Math.min(18, ch * 0.24) * scale);
      const y = Math.round(base - hgt);
      px(ctx, x, y, 1, hgt, C.sageDark);
      for (let j = 0; j < Math.max(2, Math.round(hgt / 4)); j += 1) {
        const dir = (j % 2 ? 1 : -1) * (side === 0 ? 1 : -1);
        const ly = Math.round(
          base - hgt + j * 4 + Math.sin(t * 0.5 + i + j) * 0.4,
        );
        px(
          ctx,
          x + dir,
          ly,
          3,
          2,
          (i + j) % 4 === 0 ? C.gold : j % 2 ? C.leaf : C.moss,
        );
      }
    }
  }
}

function fireflies(
  ctx: Ctx,
  cw: number,
  ch: number,
  groundY: number,
  t: number,
  seed: number,
  count = 14,
) {
  const r = rng(seed);
  for (let i = 0; i < count; i += 1) {
    const bx = r() * cw;
    const by = groundY - 4 - r() * Math.max(8, ch * 0.4);
    const sp = 1.5 + r() * 2.5;
    const x = (bx + t * sp) % cw;
    const y = by + Math.sin(t * 1.1 + i * 1.3) * 1.4;
    ctx.globalAlpha = 0.2 + 0.25 * Math.abs(Math.sin(t * 0.9 + i));
    dot(ctx, x, y, 2, i % 3 === 0 ? C.gold : C.moss);
    ctx.globalAlpha = 0.85;
    px(ctx, x, y, 1, 1, i % 3 === 0 ? C.soft : C.gold);
  }
  ctx.globalAlpha = 1;
}

function glasshouse(
  ctx: Ctx,
  x: number,
  base: number,
  w: number,
  h: number,
  o: { frame: string; glass: string; light: string; t?: number },
) {
  const l = Math.round(x - w / 2);
  const top = Math.round(base - h);
  const roofH = Math.max(4, Math.round(h * 0.32));
  for (let i = 0; i < roofH; i += 1) {
    const half = Math.round((i / roofH) * (w / 2));
    px(ctx, x - half, top - roofH + i + 1, Math.max(2, half * 2), 1, o.frame);
  }
  px(ctx, l, top + 1, w, h - 1, o.frame);
  const gx = l + 2;
  const gy = top + 3;
  const gw = Math.max(4, w - 4);
  const gh = Math.max(4, h - 4);
  px(ctx, gx, gy, gw, gh, o.glass);
  for (let i = 0; i <= 4; i += 1) {
    px(ctx, gx + Math.round((i * gw) / 4), gy, 1, gh, o.frame);
  }
  for (let j = 0; j <= 4; j += 1) {
    px(ctx, gx, gy + Math.round((j * gh) / 4), gw, 1, o.frame);
  }
  for (let i = 0; i < 4; i += 1) {
    if ((i + Math.floor((o.t || 0) * 0.35)) % 3 !== 0) {
      const ww = Math.max(2, Math.round(gw / 4) - 3);
      px(
        ctx,
        gx + Math.round((i * gw) / 4) + 2,
        gy + Math.round(gh * 0.52),
        ww,
        Math.round(gh * 0.32),
        o.light,
      );
    }
  }
  const dw = Math.max(4, Math.round(w * 0.2));
  px(
    ctx,
    x - dw / 2,
    base - Math.round(h * 0.34),
    dw,
    Math.round(h * 0.34),
    o.frame,
  );
  px(
    ctx,
    x - dw / 2 + 1,
    base - Math.round(h * 0.3),
    Math.max(2, dw - 2),
    Math.round(h * 0.3),
    o.light,
  );
}

function bench(
  ctx: Ctx,
  x: number,
  base: number,
  w: number,
  color: string,
  highlight: string,
) {
  const l = Math.round(x - w / 2);
  const r = Math.round(x + w / 2);
  px(ctx, l, base - 14, w, 3, color);
  px(ctx, l, base - 15, w, 1, highlight);
  px(ctx, l + 2, base - 11, 2, 11, color);
  px(ctx, r - 4, base - 11, 2, 11, color);
  for (let j = 0; j < 3; j += 1)
    px(ctx, l + 1, base - 29 + j * 5, w - 2, 2, color);
  px(ctx, l, base - 29, 2, 18, color);
  px(ctx, r - 2, base - 29, 2, 18, color);
  px(ctx, l, base - 24, 2, 1, highlight);
}

function stackBooks(ctx: Ctx, x: number, base: number, w: number) {
  const covers = [C.forest, C.goldDeep, C.leaf, C.ink];
  let y = base;
  for (let i = 0; i < 4; i += 1) {
    const bw = Math.round(w * (1 - i * 0.07));
    const bh = Math.max(4, Math.round(w * 0.17));
    const l = Math.round(x - bw / 2);
    const cover = covers[i % covers.length] ?? C.forest;
    px(ctx, l, y - bh, bw, bh, cover);
    px(ctx, l + 1, y - bh + 1, 2, Math.max(1, bh - 2), C.cream);
    px(
      ctx,
      l + 5,
      y - Math.ceil(bh / 2),
      Math.max(2, bw - 10),
      1,
      mix(cover, C.cream, 0.45),
    );
    px(ctx, l, y - bh, bw, 1, mix(cover, C.cream, 0.25));
    y -= bh + 1;
  }
  return y;
}

function phoneArt(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
) {
  const l = Math.round(x - w / 2);
  const top = Math.round(y);
  px(ctx, l - 1, top - 1, w + 2, h + 2, C.ink);
  px(ctx, l + 1, top + 1, w - 2, h - 2, C.cream);
  px(ctx, l + 1, top + 3, w - 2, Math.round(h * 0.07), C.forest);
  px(
    ctx,
    l + 3,
    top + Math.round(h * 0.16),
    w - 6,
    Math.round(h * 0.2),
    C.soft,
  );
  px(
    ctx,
    l + 5,
    top + Math.round(h * 0.2),
    Math.max(3, Math.round(w * 0.34)),
    2,
    C.forest,
  );
  px(
    ctx,
    l + 5,
    top + Math.round(h * 0.25),
    Math.max(2, Math.round(w * 0.2)),
    2,
    C.goldDeep,
  );
  px(
    ctx,
    l + 3,
    top + Math.round(h * 0.43),
    w - 6,
    Math.round(h * 0.16),
    C.paper2,
  );
  px(
    ctx,
    l + 5,
    top + Math.round(h * 0.47),
    Math.max(3, Math.round(w * 0.3)),
    2,
    C.forest,
  );
  px(
    ctx,
    l + 5,
    top + Math.round(h * 0.52),
    Math.max(2, Math.round(w * 0.46)),
    2,
    C.goldDeep,
  );
  px(
    ctx,
    l + 3,
    top + Math.round(h * 0.64),
    w - 6,
    Math.round(h * 0.12),
    C.soft,
  );
  px(
    ctx,
    l + 5,
    top + Math.round(h * 0.68),
    Math.max(2, Math.round(w * 0.26)),
    2,
    C.forest,
  );
  const nPulse = Math.round(Math.sin(t * 0.9));
  px(ctx, l + 3, top + Math.round(h * 0.14), w - 6, 3, C.gold);
  px(
    ctx,
    l + Math.round(w * 0.58),
    top + Math.round(h * 0.14) + nPulse,
    2,
    2,
    C.goldDeep,
  );
  px(
    ctx,
    x - Math.round(w * 0.18),
    top + h - 4,
    Math.round(w * 0.36),
    1,
    C.ink,
  );
  for (let j = 0; j < 6; j += 1) {
    const ly = top + h - 6 - j * Math.round(h * 0.12);
    px(ctx, l - 3 + (j % 2) * 2, ly, 4, 2, j % 2 ? C.leaf : C.moss);
    px(ctx, l - 5 + (j % 2) * 2, ly - 1, 2, 2, C.sageDark);
  }
}

function drawScene(
  ctx: Ctx,
  kind: TrellisSceneKind,
  cw: number,
  ch: number,
  t: number,
) {
  if (kind === 'hero') {
    sky(ctx, cw, ch, 0.65, [
      [0, C.paper],
      [0.55, C.paper2],
      [1, '#d8cfae'],
    ]);
    cloud(ctx, cw, Math.round(ch * 0.16), 7, mix(C.paper, C.cream, 0.6));
    cloud(ctx, cw, Math.round(ch * 0.27), 19, mix(C.paper2, C.cream, 0.5));
    sun(
      ctx,
      Math.round(cw * 0.76),
      Math.round(ch * 0.27),
      Math.max(4, Math.round(cw * 0.042)),
      C.gold,
      '#f3dda3',
      t,
    );
    hills(ctx, cw, ch, ch * 0.57, ch * 0.032, 0.035, 0.6, '#c6ccaf', '#dee1c9');
    hills(
      ctx,
      cw,
      ch,
      ch * 0.64,
      ch * 0.045,
      0.028,
      2.1,
      C.sageLight,
      '#c9d0b0',
    );
    ground(
      ctx,
      cw,
      ch,
      Math.round(ch * 0.71),
      C.forest,
      mix(C.forest, C.sage, 0.28),
    );
    drawPath(
      ctx,
      cw,
      ch,
      cw * 0.47,
      cw * 0.5,
      Math.round(ch * 0.7),
      '#c9b77e',
      '#e1d3a4',
    );
    trellis(ctx, cw, {
      x: cw * 0.5,
      base: Math.round(ch * 0.74),
      h: ch * 0.46,
      w: cw * 0.12,
      rows: 4,
      lanterns: 5,
      t,
    });
    trellis(ctx, cw, {
      x: cw * 0.18,
      base: Math.round(ch * 0.74),
      h: ch * 0.3,
      w: cw * 0.045,
      rows: 3,
      lanterns: 2,
      frame: C.leaf,
      rail: C.sageDark,
      vine: C.sageDark,
      leaf: C.moss,
      t: t * 0.8,
    });
    trellis(ctx, cw, {
      x: cw * 0.83,
      base: Math.round(ch * 0.74),
      h: ch * 0.32,
      w: cw * 0.045,
      rows: 3,
      lanterns: 2,
      frame: C.leaf,
      rail: C.sageDark,
      vine: C.sageDark,
      leaf: C.moss,
      t: t * 0.7 + 1,
    });
    trellis(ctx, cw, {
      x: cw * 0.66,
      base: Math.round(ch * 0.74),
      h: ch * 0.25,
      w: cw * 0.035,
      rows: 2,
      lanterns: 1,
      frame: C.sageDark,
      rail: C.sageDark,
      vine: C.forest,
      leaf: C.moss,
      t: t * 0.6,
    });
    texture(
      ctx,
      cw,
      ch,
      Math.round(ch * 0.71),
      [C.leaf, C.sageDark, C.moss],
      Math.round(cw * 0.5),
      31,
    );
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.76), t, 11, 0.7);
    fireflies(ctx, cw, ch, Math.round(ch * 0.7), t, 5, Math.round(cw * 0.05));
    return;
  }

  if (kind === 'auth') {
    sky(ctx, cw, ch, 0.72, [
      [0, C.deep],
      [0.45, C.forest],
      [0.8, '#285440'],
      [1, C.goldDeep],
    ]);
    stars(
      ctx,
      cw,
      Math.max(1, Math.round(ch * 0.48)),
      Math.round(cw * 0.16),
      17,
      t,
    );
    sun(
      ctx,
      Math.round(cw * 0.76),
      Math.round(ch * 0.27),
      Math.max(5, Math.round(Math.min(cw * 0.04, ch * 0.09))),
      C.soft,
      C.gold,
      t,
    );
    hills(ctx, cw, ch, ch * 0.62, ch * 0.045, 0.035, 1.2, '#143f2c', '#2c5b42');
    hills(ctx, cw, ch, ch * 0.73, ch * 0.04, 0.03, 2.6, '#0b2a1d');
    ground(ctx, cw, ch, Math.round(ch * 0.8), C.deep, '#173a29');
    drawPath(
      ctx,
      cw,
      ch,
      cw * 0.44,
      cw * 0.53,
      Math.round(ch * 0.77),
      '#264b35',
      '#3d6244',
    );
    trellis(ctx, cw, {
      x: cw * 0.53,
      base: Math.round(ch * 0.86),
      h: ch * 0.6,
      w: cw * 0.1,
      rows: 3,
      lanterns: 4,
      t,
    });
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.9), t, 23, 1);
    fireflies(ctx, cw, ch, Math.round(ch * 0.8), t, 9, Math.round(cw * 0.06));
    return;
  }

  if (kind === 'problem') {
    sky(ctx, cw, ch, 0.68, [
      [0, '#f5ebce'],
      [0.55, '#e2d0a3'],
      [1, '#c5b571'],
    ]);
    cloud(ctx, cw, Math.round(ch * 0.14), 42, mix(C.paper, C.cream, 0.5));
    sun(
      ctx,
      Math.round(cw * 0.23),
      Math.round(ch * 0.25),
      Math.max(4, Math.round(Math.min(cw * 0.03, ch * 0.06))),
      C.gold,
      '#f0d39b',
      t,
    );
    hills(ctx, cw, ch, ch * 0.58, ch * 0.04, 0.03, 0.4, '#a4ac87', '#c3c8a5');
    hills(ctx, cw, ch, ch * 0.67, ch * 0.035, 0.04, 1.8, C.sage, '#c1c9a7');
    ground(
      ctx,
      cw,
      ch,
      Math.round(ch * 0.74),
      C.forest,
      mix(C.forest, C.sage, 0.32),
    );
    texture(
      ctx,
      cw,
      ch,
      Math.round(ch * 0.75),
      [C.leaf, C.sageDark, C.moss],
      Math.round(cw * 0.4),
      71,
    );
    drawPath(
      ctx,
      cw,
      ch,
      cw * 0.52,
      cw * 0.55,
      Math.round(ch * 0.72),
      '#d2bf85',
      '#efe1b7',
    );
    trellis(ctx, cw, {
      x: cw * 0.55,
      base: Math.round(ch * 0.84),
      h: ch * 0.56,
      w: cw * 0.16,
      rows: 4,
      lanterns: 5,
      gate: true,
      t,
      post: 2,
    });
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.93), t, 13, 1.15);
    fireflies(ctx, cw, ch, Math.round(ch * 0.78), t, 6, 10);
    return;
  }

  if (kind === 'steps') {
    sky(ctx, cw, ch, 0.7, [
      [0, C.deep],
      [0.42, '#0c2b20'],
      [0.76, '#204938'],
      [1, C.goldDeep],
    ]);
    stars(
      ctx,
      cw,
      Math.max(1, Math.round(ch * 0.5)),
      Math.round(cw * 0.2),
      29,
      t,
    );
    sun(
      ctx,
      Math.round(cw * 0.78),
      Math.round(ch * 0.26),
      Math.max(6, Math.round(Math.min(cw * 0.035, ch * 0.1))),
      C.soft,
      C.gold,
      t,
    );
    hills(ctx, cw, ch, ch * 0.59, ch * 0.04, 0.025, 0.8, '#153f2c', '#2d5b42');
    hills(ctx, cw, ch, ch * 0.69, ch * 0.045, 0.03, 2.2, '#0c2a1d', '#1b422f');
    ground(ctx, cw, ch, Math.round(ch * 0.78), C.deep, '#183e2b');
    drawPath(
      ctx,
      cw,
      ch,
      cw * 0.25,
      cw * 0.58,
      Math.round(ch * 0.74),
      '#2a563b',
      '#436c4c',
    );
    for (let i = 0; i < 3; i += 1) {
      const u = 0.2 + i * 0.26;
      const lx = Math.round(cw * (0.25 + (0.58 - 0.25) * u));
      const ly = Math.round(ch * 0.74 + ch * 0.24 * u);
      px(ctx, lx, ly - 9, 1, 9, '#1c4530');
      ctx.globalAlpha = 0.18;
      dot(ctx, lx, ly - 10, 4, C.gold);
      ctx.globalAlpha = 1;
      px(ctx, lx - 1, ly - 12, 3, 3, C.gold);
    }
    trellis(ctx, cw, {
      x: cw * 0.58,
      base: Math.round(ch * 0.86),
      h: ch * 0.47,
      w: cw * 0.09,
      rows: 3,
      lanterns: 5,
      t,
    });
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.93), t, 17, 1);
    fireflies(ctx, cw, ch, Math.round(ch * 0.78), t, 18, Math.round(cw * 0.07));
    return;
  }

  if (kind === 'example') {
    sky(ctx, cw, ch, 0.72, [
      [0, '#072019'],
      [0.38, C.forest],
      [0.68, '#556b48'],
      [0.9, C.gold],
      [1, '#f0d193'],
    ]);
    stars(
      ctx,
      cw,
      Math.max(1, Math.round(ch * 0.36)),
      Math.round(cw * 0.08),
      8,
      t,
    );
    sun(
      ctx,
      Math.round(cw * 0.24),
      Math.round(ch * 0.56),
      Math.max(7, Math.round(Math.min(cw * 0.045, ch * 0.14))),
      C.gold,
      '#f6d898',
      t,
    );
    hills(ctx, cw, ch, ch * 0.61, ch * 0.04, 0.025, 0.8, '#1b4230', '#3b5f45');
    hills(ctx, cw, ch, ch * 0.7, ch * 0.04, 0.03, 2.4, '#0b2a1c', '#254a34');
    ground(ctx, cw, ch, Math.round(ch * 0.77), C.deep, '#1b3f2b');
    glasshouse(
      ctx,
      Math.round(cw * 0.76),
      Math.round(ch * 0.8),
      Math.round(cw * 0.25),
      Math.round(ch * 0.45),
      { frame: '#0a2418', glass: '#2a5640', light: C.gold, t },
    );
    drawPath(
      ctx,
      cw,
      ch,
      cw * 0.16,
      cw * 0.5,
      Math.round(ch * 0.74),
      '#2f5a3e',
      '#4e7450',
    );
    trellis(ctx, cw, {
      x: cw * 0.43,
      base: Math.round(ch * 0.82),
      h: ch * 0.32,
      w: cw * 0.07,
      rows: 3,
      lanterns: 2,
      t,
      frame: '#133827',
      rail: C.moss,
      vine: '#1b4230',
      leaf: C.sage,
    });
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.92), t, 19, 1);
    fireflies(ctx, cw, ch, Math.round(ch * 0.72), t, 12, Math.round(cw * 0.04));
    return;
  }

  if (kind === 'features') {
    sky(ctx, cw, ch, 0.8, [
      [0, '#f7f3e7'],
      [0.55, C.paper2],
      [1, '#ddd5bb'],
    ]);
    cloud(ctx, cw, Math.round(ch * 0.12), 23, mix(C.paper2, C.cream, 0.6));
    sun(
      ctx,
      Math.round(cw * 0.5),
      Math.round(ch * 0.18),
      Math.max(4, Math.round(Math.min(cw * 0.06, ch * 0.06))),
      C.gold,
      '#f1d898',
      t,
    );
    hills(ctx, cw, ch, ch * 0.76, ch * 0.035, 0.035, 0.8, '#c1c7a6', '#d8dcc2');
    hills(ctx, cw, ch, ch * 0.85, ch * 0.03, 0.04, 2.2, C.sage, '#c7cfad');
    ground(
      ctx,
      cw,
      ch,
      Math.round(ch * 0.92),
      C.forest,
      mix(C.forest, C.sage, 0.3),
    );
    trellis(ctx, cw, {
      x: cw * 0.5,
      base: Math.round(ch * 0.95),
      h: ch * 0.8,
      w: cw * 0.3,
      rows: 7,
      lanterns: 6,
      t,
      post: 2,
    });
    texture(
      ctx,
      cw,
      ch,
      Math.round(ch * 0.92),
      [C.leaf, C.sageDark, C.moss],
      Math.round(cw * 0.4),
      77,
    );
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.99), t, 37, 1);
    return;
  }

  if (kind === 'audience-0') {
    sky(ctx, cw, ch, 0.72, [
      [0, C.deep],
      [0.5, C.forest],
      [0.82, '#315e46'],
      [1, C.goldDeep],
    ]);
    stars(
      ctx,
      cw,
      Math.max(1, Math.round(ch * 0.46)),
      Math.round(cw * 0.16),
      31,
      t,
    );
    sun(
      ctx,
      Math.round(cw * 0.8),
      Math.round(ch * 0.24),
      Math.max(5, Math.round(Math.min(cw * 0.045, ch * 0.09))),
      C.soft,
      C.gold,
      t,
    );
    hills(ctx, cw, ch, ch * 0.63, ch * 0.045, 0.04, 1.1, '#143f2c', '#2b5a41');
    ground(ctx, cw, ch, Math.round(ch * 0.77), C.deep, '#173b29');
    px(
      ctx,
      Math.round(cw * 0.16),
      Math.round(ch * 0.3),
      2,
      Math.round(ch * 0.5),
      '#143326',
    );
    px(
      ctx,
      Math.round(cw * 0.16),
      Math.round(ch * 0.32),
      Math.round(cw * 0.24),
      1,
      '#143326',
    );
    for (let j = 0; j < 5; j += 1)
      px(
        ctx,
        Math.round(cw * (0.18 + j * 0.04)),
        Math.round(ch * 0.32),
        3,
        2,
        j % 2 ? C.leaf : C.moss,
      );
    px(ctx, Math.round(cw * 0.33), Math.round(ch * 0.31), 1, 8, C.goldDeep);
    ctx.globalAlpha = 0.18;
    dot(ctx, Math.round(cw * 0.33), Math.round(ch * 0.41), 6, C.gold);
    ctx.globalAlpha = 1;
    px(ctx, Math.round(cw * 0.33) - 2, Math.round(ch * 0.41), 4, 4, C.gold);
    bench(
      ctx,
      Math.round(cw * 0.62),
      Math.round(ch * 0.84),
      Math.round(cw * 0.36),
      C.goldDeep,
      C.gold,
    );
    for (let j = 0; j < 7; j += 1) {
      const ly = Math.round(
        ch * (0.38 + j * 0.055 + Math.sin(t * 0.8 + j) * 0.015),
      );
      px(
        ctx,
        Math.round(cw * (0.42 + (j % 3) * 0.08)),
        ly,
        2,
        2,
        j % 2 ? C.gold : C.moss,
      );
    }
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.95), t, 41, 1);
    fireflies(ctx, cw, ch, Math.round(ch * 0.78), t, 15, 10);
    return;
  }

  if (kind === 'audience-1') {
    sky(ctx, cw, ch, 0.76, [
      [0, '#f7eccf'],
      [0.5, C.gold],
      [1, '#b7a36b'],
    ]);
    cloud(ctx, cw, Math.round(ch * 0.15), 44, mix(C.cream, C.gold, 0.25));
    sun(
      ctx,
      Math.round(cw * 0.2),
      Math.round(ch * 0.27),
      Math.max(5, Math.round(Math.min(cw * 0.05, ch * 0.1))),
      C.cream,
      C.gold,
      t,
    );
    hills(ctx, cw, ch, ch * 0.62, ch * 0.045, 0.035, 0.5, '#a69a62', '#c9bc82');
    hills(ctx, cw, ch, ch * 0.71, ch * 0.04, 0.03, 2.1, '#7e774d', '#a39d6a');
    ground(ctx, cw, ch, Math.round(ch * 0.78), '#4c4b2b', '#7b7343');
    glasshouse(
      ctx,
      Math.round(cw * 0.78),
      Math.round(ch * 0.8),
      Math.round(cw * 0.34),
      Math.round(ch * 0.48),
      { frame: C.ink, glass: '#6b7a48', light: C.gold, t },
    );
    ctx.globalAlpha = 0.22;
    dot(
      ctx,
      Math.round(cw * 0.3),
      Math.round(ch * 0.53),
      Math.round(ch * 0.2),
      C.gold,
    );
    ctx.globalAlpha = 1;
    dot(
      ctx,
      Math.round(cw * 0.3),
      Math.round(ch * 0.53),
      Math.round(ch * 0.13),
      C.gold,
    );
    dot(
      ctx,
      Math.round(cw * 0.3),
      Math.round(ch * 0.53),
      Math.round(ch * 0.08),
      C.goldDeep,
    );
    dot(
      ctx,
      Math.round(cw * 0.3),
      Math.round(ch * 0.53),
      Math.round(ch * 0.045),
      C.gold,
    );
    stackBooks(
      ctx,
      Math.round(cw * 0.28),
      Math.round(ch * 0.86),
      Math.round(cw * 0.28),
    );
    px(ctx, Math.round(cw * 0.5), Math.round(ch * 0.8), 8, 8, C.goldDeep);
    px(ctx, Math.round(cw * 0.5) + 1, Math.round(ch * 0.74), 2, 7, C.forest);
    px(ctx, Math.round(cw * 0.5) - 2, Math.round(ch * 0.76), 3, 2, C.moss);
    px(ctx, Math.round(cw * 0.5) + 4, Math.round(ch * 0.72), 3, 2, C.leaf);
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.95), t, 43, 1);
    return;
  }

  if (kind === 'audience-2') {
    sky(ctx, cw, ch, 0.72, [
      [0, '#eef2d8'],
      [0.55, '#c8d3ad'],
      [1, '#8ba47c'],
    ]);
    cloud(ctx, cw, Math.round(ch * 0.14), 61, '#f5f4e7');
    sun(
      ctx,
      Math.round(cw * 0.2),
      Math.round(ch * 0.24),
      Math.max(4, Math.round(Math.min(cw * 0.04, ch * 0.08))),
      C.gold,
      '#f0e0ac',
      t,
    );
    hills(ctx, cw, ch, ch * 0.62, ch * 0.04, 0.035, 0.9, '#9fb193', '#bfceae');
    hills(ctx, cw, ch, ch * 0.7, ch * 0.04, 0.03, 2.2, C.sage, '#c4cfae');
    ground(ctx, cw, ch, Math.round(ch * 0.78), C.sageDark, C.sage);
    trellis(ctx, cw, {
      x: cw * 0.25,
      base: Math.round(ch * 0.84),
      h: ch * 0.45,
      w: cw * 0.06,
      frame: C.forest,
      rail: C.moss,
      vine: C.leaf,
      leaf: C.moss,
      rows: 3,
      lanterns: 2,
      t,
    });
    trellis(ctx, cw, {
      x: cw * 0.78,
      base: Math.round(ch * 0.84),
      h: ch * 0.4,
      w: cw * 0.06,
      frame: C.forest,
      rail: C.moss,
      vine: C.leaf,
      leaf: C.moss,
      rows: 3,
      lanterns: 2,
      t: t + 1,
    });
    phoneArt(
      ctx,
      Math.round(cw * 0.52),
      Math.round(ch * 0.16),
      Math.max(14, Math.round(cw * 0.24)),
      Math.round(ch * 0.7),
      t,
    );
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.94), t, 47, 0.9);
    return;
  }

  if (kind === 'privacy') {
    sky(ctx, cw, ch, 0.66, [
      [0, '#f7f2df'],
      [0.55, '#e1dab8'],
      [1, '#b8b182'],
    ]);
    cloud(ctx, cw, Math.round(ch * 0.15), 53, mix(C.cream, C.paper, 0.5));
    sun(
      ctx,
      Math.round(cw * 0.76),
      Math.round(ch * 0.22),
      Math.max(5, Math.round(Math.min(cw * 0.05, ch * 0.06))),
      C.gold,
      '#f2db9f',
      t,
    );
    hills(ctx, cw, ch, ch * 0.55, ch * 0.03, 0.035, 0.5, '#c9c5a1', '#dedbbe');
    glasshouse(
      ctx,
      Math.round(cw * 0.72),
      Math.round(ch * 0.63),
      Math.round(cw * 0.32),
      Math.round(ch * 0.3),
      { frame: C.forest, glass: '#9cae8a', light: C.gold, t },
    );
    const wallTop = Math.round(ch * 0.59);
    const wallBase = Math.round(ch * 0.8);
    px(ctx, 0, wallTop, cw, wallBase - wallTop, '#c7bd9a');
    px(ctx, 0, wallTop, cw, 2, '#ded4b2');
    for (let y = wallTop + 6; y < wallBase; y += 7) {
      px(ctx, 0, y, cw, 1, '#afa486');
      for (let x = (Math.floor(y / 7) % 2) * 8; x < cw; x += 16) {
        px(ctx, x, y - 5, 1, 5, '#afa486');
      }
    }
    ground(ctx, cw, ch, wallBase, '#8c9977', C.sage);
    const gx = Math.round(cw * 0.5);
    px(ctx, gx - 16, wallTop - 8, 32, wallBase - wallTop + 8, C.forest);
    px(ctx, gx - 13, wallTop - 4, 26, wallBase - wallTop + 4, C.deep);
    for (let x = gx - 12; x <= gx + 12; x += 4) {
      px(ctx, x, wallTop - 2, 1, wallBase - wallTop + 1, C.sageDark);
    }
    px(ctx, gx - 15, wallTop - 9, 30, 3, C.goldDeep);
    ctx.globalAlpha = 0.22;
    dot(ctx, gx, Math.round(ch * 0.7), 8, C.gold);
    ctx.globalAlpha = 1;
    px(ctx, gx - 3, Math.round(ch * 0.69), 6, 5, C.gold);
    px(ctx, gx - 1, Math.round(ch * 0.685), 2, 4, C.goldDeep);
    drawPath(ctx, cw, ch, cw * 0.5, cw * 0.5, wallBase, '#cdbe91', '#e7dcb8');
    for (let j = 0; j < 12; j += 1) {
      const vx = Math.round(
        j < 6 ? cw * 0.12 + j * cw * 0.04 : cw * 0.66 + (j - 6) * cw * 0.045,
      );
      const vy = wallTop + Math.round((j % 4) * ch * 0.045) - 2;
      px(ctx, vx, vy, 3, 2, j % 3 === 0 ? C.moss : C.leaf);
      px(ctx, vx + 2, vy - 2, 2, 2, C.sageDark);
    }
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.94), t, 53, 1);
    return;
  }

  if (kind === 'faq') {
    sky(ctx, cw, ch, 0.72, [
      [0, C.forest],
      [0.48, '#284c36'],
      [0.84, C.sageDark],
      [1, C.goldDeep],
    ]);
    stars(
      ctx,
      cw,
      Math.max(1, Math.round(ch * 0.4)),
      Math.round(cw * 0.1),
      59,
      t,
    );
    sun(
      ctx,
      Math.round(cw * 0.22),
      Math.round(ch * 0.26),
      Math.max(4, Math.round(Math.min(cw * 0.04, ch * 0.09))),
      C.soft,
      C.gold,
      t,
    );
    hills(ctx, cw, ch, ch * 0.62, ch * 0.04, 0.035, 0.8, '#1d4530', '#35624a');
    ground(ctx, cw, ch, Math.round(ch * 0.78), '#0b2a1d', '#1b402c');
    trellis(ctx, cw, {
      x: cw * 0.65,
      base: Math.round(ch * 0.86),
      h: ch * 0.54,
      w: cw * 0.16,
      rows: 3,
      lanterns: 4,
      t,
    });
    bench(
      ctx,
      Math.round(cw * 0.34),
      Math.round(ch * 0.86),
      Math.round(cw * 0.26),
      C.goldDeep,
      C.gold,
    );
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.96), t, 61, 1);
    fireflies(ctx, cw, ch, Math.round(ch * 0.78), t, 25, 8);
    return;
  }

  if (kind === 'final') {
    sky(ctx, cw, ch, 0.78, [
      [0, '#03110c'],
      [0.4, C.deep],
      [0.68, C.forest],
      [0.86, '#2c5a45'],
      [1, C.goldDeep],
    ]);
    stars(
      ctx,
      cw,
      Math.max(1, Math.round(ch * 0.54)),
      Math.round(cw * 0.22),
      67,
      t,
    );
    sun(
      ctx,
      Math.round(cw * 0.24),
      Math.round(ch * 0.33),
      Math.max(7, Math.round(Math.min(cw * 0.038, ch * 0.115))),
      C.soft,
      C.gold,
      t,
    );
    hills(ctx, cw, ch, ch * 0.65, ch * 0.05, 0.03, 0.6, '#123928', '#2c6b52');
    hills(ctx, cw, ch, ch * 0.76, ch * 0.045, 0.035, 2.2, '#0a281c', '#1b4330');
    ground(ctx, cw, ch, Math.round(ch * 0.82), C.deep, '#183e2b');
    drawPath(
      ctx,
      cw,
      ch,
      cw * 0.48,
      cw * 0.62,
      Math.round(ch * 0.8),
      '#28503a',
      '#3f654c',
    );
    trellis(ctx, cw, {
      x: cw * 0.64,
      base: Math.round(ch * 0.88),
      h: ch * 0.58,
      w: cw * 0.12,
      rows: 4,
      lanterns: 6,
      t,
      post: 2,
    });
    trellis(ctx, cw, {
      x: cw * 0.8,
      base: Math.round(ch * 0.88),
      h: ch * 0.34,
      w: cw * 0.045,
      rows: 3,
      lanterns: 2,
      frame: '#123a29',
      rail: C.sageDark,
      vine: C.forest,
      leaf: C.moss,
      t: t + 1,
    });
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.97), t, 71, 1.1);
    fireflies(ctx, cw, ch, Math.round(ch * 0.82), t, 73, Math.round(cw * 0.08));
    return;
  }

  if (kind === 'app') {
    sky(ctx, cw, ch, 0.8, [
      [0, C.deep],
      [0.5, C.forest],
      [1, C.goldDeep],
    ]);
    sun(
      ctx,
      Math.round(cw * 0.72),
      Math.round(ch * 0.3),
      Math.max(3, Math.round(Math.min(cw * 0.08, ch * 0.1))),
      C.gold,
      '#e6c37e',
      t,
    );
    hills(ctx, cw, ch, ch * 0.68, ch * 0.05, 0.08, 0.5, '#123a29', '#26523b');
    ground(ctx, cw, ch, Math.round(ch * 0.8), C.deep, '#173d2a');
    trellis(ctx, cw, {
      x: cw * 0.5,
      base: Math.round(ch * 0.9),
      h: ch * 0.58,
      w: cw * 0.2,
      rows: 3,
      lanterns: 3,
      post: 1,
      t,
    });
    gardenEdges(ctx, cw, ch, Math.round(ch * 0.95), t, 79, 0.8);
    fireflies(ctx, cw, ch, Math.round(ch * 0.82), t, 73, Math.round(cw * 0.08));
    return;
  }

  // Fallback garden plate, kept for any future scene key added without a painter.
  sky(ctx, cw, ch, 0.72, [
    [0, C.deep],
    [0.55, C.forest],
    [1, C.goldDeep],
  ]);
  hills(ctx, cw, ch, ch * 0.67, ch * 0.04, 0.04, 0.4, C.forest, C.sageDark);
  ground(ctx, cw, ch, Math.round(ch * 0.74), C.deep, C.sageDark);
}

export function TrellisScene({
  kind,
  className = '',
  animated = Boolean(ANIMATED[kind]),
}: {
  kind: TrellisSceneKind;
  className?: string;
  animated?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = 0;
    let inView = true;
    const start = performance.now();

    const paint = (time: number) => {
      const rect = host.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const scale = 4;
      const cw = Math.max(24, Math.round(rect.width / scale));
      const ch = Math.max(18, Math.round(rect.height / scale));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, cw, ch);
      drawScene(ctx, kind, cw, ch, time / 1000);
    };

    const resize = new ResizeObserver(() => paint(performance.now() - start));
    resize.observe(host);
    const intersection = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true;
    });
    intersection.observe(host);

    paint(0);
    const tick = (now: number) => {
      if (!document.hidden && inView && now - last > 46) {
        last = now;
        paint(now - start);
      }
      frame = requestAnimationFrame(tick);
    };
    if (animated && !reduce.matches) frame = requestAnimationFrame(tick);

    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        paint(0);
      }
    };
    reduce.addEventListener?.('change', onMotionChange);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      reduce.removeEventListener?.('change', onMotionChange);
    };
  }, [kind, animated]);

  return (
    <canvas
      ref={canvasRef}
      className={`block h-full w-full [image-rendering:pixelated] ${className}`}
      aria-hidden="true"
    />
  );
}
