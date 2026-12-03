// 32 x 32 pixel-art portraits of the bet owners, drawn from their photos in the
// project's own style (no photos are stored or published).
type Ctx = CanvasRenderingContext2D;

const SKIN = { light: '#f2c6a0', warm: '#e8b48c', tan: '#e0a882' };

function r(ctx: Ctx, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

interface Base {
  bg: string;
  skin: string;
  shirt: string;
  grin?: boolean;
  smirk?: boolean;
}

/** Shared head, neck, shoulders, eyes and mouth. */
function base(ctx: Ctx, b: Base) {
  r(ctx, 0, 0, 32, 32, b.bg);
  // shoulders
  r(ctx, 5, 26, 22, 6, b.shirt);
  r(ctx, 3, 28, 26, 4, b.shirt);
  // neck
  r(ctx, 13, 22, 6, 5, b.skin);
  r(ctx, 13, 24, 6, 1, shade(b.skin));
  // head with clipped corners
  r(ctx, 10, 8, 12, 15, b.skin);
  r(ctx, 10, 8, 1, 1, b.bg);
  r(ctx, 21, 8, 1, 1, b.bg);
  r(ctx, 10, 22, 1, 1, b.skin === b.bg ? b.bg : shade(b.skin));
  r(ctx, 21, 22, 1, 1, shade(b.skin));
  // ears
  r(ctx, 9, 13, 1, 4, b.skin);
  r(ctx, 22, 13, 1, 4, b.skin);
  // eyes and nose
  r(ctx, 13, 14, 1, 2, '#2a1c14');
  r(ctx, 18, 14, 1, 2, '#2a1c14');
  r(ctx, 15, 16, 2, 2, shade(b.skin));
  // mouth
  if (b.grin) {
    r(ctx, 13, 19, 6, 2, '#7a2a2a');
    r(ctx, 13, 19, 6, 1, '#ffffff');
  } else if (b.smirk) {
    r(ctx, 14, 20, 4, 1, '#8a3a32');
    r(ctx, 18, 19, 1, 1, '#8a3a32');
  } else {
    r(ctx, 14, 19, 4, 1, '#8a3a32');
    r(ctx, 13, 18, 1, 1, '#8a3a32');
    r(ctx, 18, 18, 1, 1, '#8a3a32');
  }
}

function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.82));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const DRAW: Record<string, (ctx: Ctx) => void> = {
  santi(ctx) {
    base(ctx, { bg: '#2f6b4a', skin: SKIN.warm, shirt: '#4a4d55', smirk: true });
    const hair = '#3a2a20';
    r(ctx, 9, 6, 14, 4, hair);
    r(ctx, 10, 5, 11, 1, hair);
    // messy fringe
    r(ctx, 10, 10, 3, 1, hair);
    r(ctx, 14, 10, 4, 1, hair);
    r(ctx, 19, 10, 2, 1, hair);
    r(ctx, 9, 9, 1, 5, hair);
    r(ctx, 22, 9, 1, 4, hair);
    r(ctx, 12, 12, 3, 1, hair);
    r(ctx, 17, 12, 3, 1, hair);
    // light stubble along the jaw and chin
    const stub = '#b08868';
    for (let y = 17; y < 23; y++) {
      for (let x = 10; x < 22; x++) {
        const jaw = x <= 11 || x >= 20 || y >= 21;
        if (jaw && (x + y) % 2 === 0) r(ctx, x, y, 1, 1, stub);
      }
    }
    r(ctx, 14, 18, 4, 1, stub);
    // backpack straps
    r(ctx, 7, 26, 3, 6, '#b89a78');
    r(ctx, 22, 26, 3, 6, '#b89a78');
    // ice cream
    r(ctx, 25, 21, 5, 4, '#ffffff');
    r(ctx, 26, 20, 3, 1, '#ffffff');
    r(ctx, 26, 25, 3, 5, '#d9a05b');
    r(ctx, 27, 30, 1, 1, '#d9a05b');
    r(ctx, 24, 27, 2, 3, SKIN.warm);
  },
  haydn(ctx) {
    base(ctx, { bg: '#22356b', skin: SKIN.light, shirt: '#8fb4e8', grin: true });
    const hair = '#c98a52';
    r(ctx, 12, 6, 9, 2, hair);
    r(ctx, 15, 8, 7, 2, hair); // side sweep
    r(ctx, 9, 9, 2, 6, hair);
    r(ctx, 21, 9, 2, 5, hair);
    r(ctx, 12, 12, 3, 1, hair);
    r(ctx, 17, 12, 3, 1, hair);
    // moustache and chin tuft
    r(ctx, 13, 18, 6, 1, '#b5703a');
    r(ctx, 15, 22, 2, 1, '#b5703a');
    // collar and dotted yellow tie
    r(ctx, 11, 25, 4, 2, '#c8dbf5');
    r(ctx, 17, 25, 4, 2, '#c8dbf5');
    r(ctx, 15, 25, 2, 7, '#e8d06a');
    r(ctx, 15, 27, 1, 1, '#b8a040');
    r(ctx, 16, 29, 1, 1, '#b8a040');
    // pointing hand
    r(ctx, 22, 27, 4, 3, SKIN.light);
    r(ctx, 26, 27, 4, 1, SKIN.light);
    r(ctx, 22, 29, 3, 1, '#d4a020'); // gold watch
  },
  sam(ctx) {
    base(ctx, { bg: '#4a7a3a', skin: SKIN.light, shirt: '#1f2128' });
    const hair = '#8a6240';
    r(ctx, 10, 6, 12, 3, hair);
    r(ctx, 9, 8, 1, 4, hair);
    r(ctx, 22, 8, 1, 4, hair);
    r(ctx, 12, 12, 3, 1, hair);
    r(ctx, 17, 12, 3, 1, hair);
    // short beard
    r(ctx, 10, 18, 2, 4, '#6b4a30');
    r(ctx, 20, 18, 2, 4, '#6b4a30');
    r(ctx, 12, 21, 8, 2, '#6b4a30');
    r(ctx, 13, 18, 6, 1, '#6b4a30');
    // jacket zip and collar
    r(ctx, 15, 27, 1, 5, '#55585f');
    r(ctx, 11, 25, 3, 2, '#2c2f37');
    r(ctx, 18, 25, 3, 2, '#2c2f37');
  },
  div(ctx) {
    base(ctx, { bg: '#6b4a2a', skin: SKIN.light, shirt: '#b8b8bc', grin: true });
    const hair = '#8c5e3c';
    r(ctx, 9, 5, 14, 4, hair);
    r(ctx, 8, 7, 3, 16, hair);
    r(ctx, 21, 7, 3, 16, hair);
    r(ctx, 7, 10, 1, 10, hair);
    r(ctx, 24, 10, 1, 10, hair);
    r(ctx, 11, 9, 4, 1, hair);
    r(ctx, 18, 9, 3, 1, hair);
    // curls
    r(ctx, 7, 21, 2, 2, hair);
    r(ctx, 23, 21, 2, 2, hair);
    r(ctx, 9, 7, 1, 1, '#a87650');
    r(ctx, 22, 12, 1, 1, '#a87650');
    r(ctx, 8, 16, 1, 1, '#a87650');
    r(ctx, 12, 12, 3, 1, hair);
    r(ctx, 17, 12, 3, 1, hair);
    // pumpkin
    r(ctx, 23, 26, 7, 5, '#e07a2e');
    r(ctx, 24, 25, 5, 1, '#e07a2e');
    r(ctx, 26, 26, 1, 5, '#c0601e');
    r(ctx, 26, 23, 1, 2, '#4a7a2a');
  },
  david(ctx) {
    base(ctx, { bg: '#4a8ad6', skin: SKIN.tan, shirt: '#1f6fd1' });
    // cycling cap: cream crown, navy peak
    r(ctx, 9, 5, 14, 4, '#ece3c8');
    r(ctx, 10, 4, 12, 1, '#ece3c8');
    r(ctx, 9, 8, 14, 1, '#2b3a7a');
    r(ctx, 8, 9, 16, 2, '#2b3a7a');
    r(ctx, 12, 6, 6, 1, '#2b3a7a'); // logo text
    r(ctx, 12, 12, 3, 1, '#7a4a2a');
    r(ctx, 17, 12, 3, 1, '#7a4a2a');
    // full auburn beard
    const beard = '#a0562a';
    r(ctx, 10, 15, 1, 6, beard);
    r(ctx, 21, 15, 1, 6, beard);
    r(ctx, 10, 19, 12, 4, beard);
    r(ctx, 11, 23, 10, 1, beard);
    r(ctx, 13, 18, 6, 1, beard);
    r(ctx, 14, 20, 4, 1, '#7a2a2a');
    // jersey: zip and darker shoulder panels
    r(ctx, 15, 25, 1, 7, '#154f99');
    r(ctx, 5, 26, 5, 2, '#154f99');
    r(ctx, 22, 26, 5, 2, '#154f99');
  },
  rachel(ctx) {
    base(ctx, { bg: '#3fa0a8', skin: SKIN.light, shirt: '#a9c4dc', grin: true });
    const hair = '#7a4e30';
    r(ctx, 8, 9, 3, 15, hair);
    r(ctx, 21, 9, 3, 15, hair);
    r(ctx, 7, 14, 1, 9, hair);
    r(ctx, 24, 14, 1, 9, hair);
    // salmon-pink cap with brim
    r(ctx, 9, 5, 14, 4, '#d9908a');
    r(ctx, 10, 4, 12, 1, '#d9908a');
    r(ctx, 9, 9, 16, 2, '#c07a74');
    r(ctx, 12, 12, 3, 1, hair);
    r(ctx, 17, 12, 3, 1, hair);
    // life-jacket straps
    r(ctx, 8, 26, 4, 6, '#1a1a1f');
    r(ctx, 20, 26, 4, 6, '#1a1a1f');
    r(ctx, 9, 28, 1, 2, '#e04040');
    // binoculars
    r(ctx, 23, 21, 3, 5, '#1a1a1f');
    r(ctx, 27, 21, 3, 5, '#1a1a1f');
    r(ctx, 26, 22, 1, 2, '#33333a');
    r(ctx, 23, 21, 3, 1, '#55555f');
    r(ctx, 27, 21, 3, 1, '#55555f');
    r(ctx, 24, 26, 3, 2, SKIN.light);
  },
  sophie(ctx) {
    // Mystery player until a photo is supplied.
    r(ctx, 0, 0, 32, 32, '#5a3a7a');
    r(ctx, 10, 7, 12, 16, '#2a1c3a');
    r(ctx, 9, 10, 14, 10, '#2a1c3a');
    r(ctx, 13, 22, 6, 5, '#2a1c3a');
    r(ctx, 5, 26, 22, 6, '#2a1c3a');
    r(ctx, 3, 28, 26, 4, '#2a1c3a');
    // "?"
    const q = '#ffcd75';
    r(ctx, 14, 10, 4, 1, q);
    r(ctx, 13, 11, 1, 2, q);
    r(ctx, 18, 11, 1, 3, q);
    r(ctx, 16, 14, 2, 1, q);
    r(ctx, 15, 15, 2, 2, q);
    r(ctx, 15, 18, 2, 2, q);
  },
};

export const AVATAR_IDS = Object.keys(DRAW);

/** A pixelated <canvas> portrait, displayed at `size` CSS pixels. */
export function avatarCanvas(id: string, size = 64, label?: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  c.className = 'avatar';
  c.style.width = `${size}px`;
  c.style.height = `${size}px`;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', label ?? `Pixel-art avatar of ${id}`);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  (DRAW[id] ?? DRAW.sophie)(ctx);
  return c;
}
