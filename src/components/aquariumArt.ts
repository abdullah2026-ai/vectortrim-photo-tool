/** Drawings for the aquarium. Everything here is drawn once and then reused as a picture. */

export type Ctx = CanvasRenderingContext2D;

/** Same "random" numbers every time, so the scene does not change when the window is resized */
export function seeded(seed: number): (min: number, max: number) => number {
  return (min, max) => {
    seed = (seed * 16807) % 2147483647;
    return min + (seed / 2147483647) * (max - min);
  };
}

export interface FishKind {
  /** Half the body length, in pixels for a 240 px high tank */
  size: number;
  /** Body height compared with its length */
  tall: number;
  back: string;
  belly: string;
  fin: string;
  tail: string;
  /** Drawn by `makeBetta` */
  betta?: boolean;
  /** Height of the top fin */
  crest: number;
  /** Bands from top to bottom: place and width along the body (1 = nose, -1 = tail) */
  bands: Array<{x: number; w: number; color: string; edge?: string}>;
}

export const CLOWN: FishKind = {
  size: 21, tall: 0.5, back: '#ea580c', belly: '#fb923c', fin: '#f97316', tail: '#f97316', crest: 0.22,
  bands: [{x: 0.48, w: 0.2, color: '#ffffff', edge: '#1c1917'}, {x: -0.08, w: 0.24, color: '#ffffff', edge: '#1c1917'}, {x: -0.68, w: 0.14, color: '#ffffff', edge: '#1c1917'}],
};
/** First in the list, so it swims behind the others */
export const BETTA: FishKind = {size: 21, tall: 0.34, betta: true, back: '#1e1b4b', belly: '#4f46e5', fin: '#be123c', tail: '#be123c', crest: 0, bands: []};
export const FISH_KINDS: FishKind[] = [
  BETTA,
  CLOWN,
  {size: 22, tall: 0.72, back: '#eab308', belly: '#fde047', fin: '#facc15', tail: '#fde047', crest: 0.32, bands: []},
  {size: 21, tall: 0.56, back: '#1d4ed8', belly: '#3b82f6', fin: '#1e3a8a', tail: '#facc15', crest: 0.2, bands: [{x: -0.2, w: 0.34, color: '#172554'}]},
  {...CLOWN, size: 18},
  {size: 19, tall: 0.7, back: '#f59e0b', belly: '#fcd34d', fin: '#fbbf24', tail: '#fbbf24', crest: 0.3, bands: [{x: 0.4, w: 0.08, color: '#ea580c'}, {x: 0.12, w: 0.08, color: '#ea580c'}, {x: -0.16, w: 0.08, color: '#ea580c'}, {x: -0.44, w: 0.08, color: '#ea580c'}]},
  {size: 23, tall: 0.62, back: '#3b82c4', belly: '#93c5fd', fin: '#facc15', tail: '#fde68a', crest: 0.3, bands: [{x: 0.8, w: 0.36, color: '#1e3a5f'}, {x: 0.5, w: 0.06, color: '#ffffff'}]},
  {size: 17, tall: 0.78, back: '#f8fafc', belly: '#fef9c3', fin: '#e2e8f0', tail: '#1e293b', crest: 0.85, bands: [{x: 0.45, w: 0.28, color: '#1e293b'}, {x: -0.3, w: 0.26, color: '#1e293b'}, {x: -0.62, w: 0.14, color: '#facc15'}]},
];
export const SMALL_FISH: FishKind = {
  size: 9, tall: 0.44, back: '#e07a5f', belly: '#fecaca', fin: '#f4a28c', tail: '#f4a28c', crest: 0.2, bands: [{x: 0.15, w: 0.1, color: '#b45309'}, {x: -0.25, w: 0.1, color: '#b45309'}],
};

function sheet(width: number, height: number, ratio: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(ratio, ratio);
  return [canvas, ctx];
}

export interface FishSprite {
  body: HTMLCanvasElement;
  tail: HTMLCanvasElement;
  /** Half the body length on screen; the body picture is 4 × 4 of these, the tail 1 × 2 */
  size: number;
  /** Length of a long tail compared with a normal one */
  flow?: number;
}

/** The betta: a slim body with long, soft fins that fade towards the edge. */
function makeBetta(kind: FishKind, scale: number, ratio: number): FishSprite {
  const size = kind.size * scale;
  const h = kind.tall;
  const flow = 1.6;
  const [body, ctx] = sheet(size * 4, size * 4, ratio);
  ctx.scale(size, size);
  ctx.translate(2, 2);

  /** Rays run from a point near the root to every point on the edge */
  const veil = (c: Ctx, shape: string, [x, y, r]: number[], rays: number[][]) => {
    const silk = c.createRadialGradient(x, y, 0, x, y, r);
    silk.addColorStop(0, '#312e81');
    silk.addColorStop(0.3, '#9f1239');
    silk.addColorStop(0.75, '#e11d48');
    silk.addColorStop(1, 'rgb(251 113 133 / 0.7)');
    c.fillStyle = silk;
    c.fill(new Path2D(shape));
    c.strokeStyle = 'rgb(76 5 25 / 0.35)';
    c.lineWidth = 0.025;
    for (const [x0, y0, bend, x1, y1] of rays) {
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bend, x1, y1);
      c.stroke();
    }
  };
  veil(ctx, 'M0.05 -0.28 C0 -0.7 -0.35 -1.02 -0.95 -0.98 C-0.85 -0.82 -0.98 -0.72 -0.86 -0.6 C-0.78 -0.45 -0.72 -0.3 -0.62 -0.16 Z', [-0.3, -0.2, 0.9],
    [[-0.08, -0.28, -0.1, -0.38, -0.84], [-0.22, -0.26, -0.1, -0.64, -0.88], [-0.36, -0.24, -0.06, -0.82, -0.8], [-0.48, -0.2, -0.04, -0.82, -0.62]]);
  veil(ctx, 'M0.32 0.24 C0.2 0.6 -0.1 0.78 -0.4 0.92 C-0.42 0.82 -0.56 0.98 -0.72 1.02 C-0.74 0.9 -0.9 0.98 -1.08 0.96 C-0.95 0.7 -0.86 0.4 -0.8 0.1 Z', [-0.2, 0.2, 0.95],
    [[0.18, 0.28, 0.08, -0.14, 0.72], [0, 0.3, 0.08, -0.38, 0.82], [-0.2, 0.28, 0.08, -0.62, 0.9], [-0.4, 0.24, 0.06, -0.82, 0.88], [-0.58, 0.18, 0.04, -0.94, 0.8]]);
  // The two thin fins under the chest
  veil(ctx, 'M0.5 0.24 C0.42 0.5 0.3 0.7 0.12 0.86 C0.2 0.62 0.28 0.42 0.36 0.24 Z', [0.42, 0.24, 0.7], []);

  ctx.save();
  ctx.clip(new Path2D(`M1 -0.02 C0.82 ${-h * 0.8} 0.4 ${-h * 1.1} 0 ${-h * 0.95} C-0.4 ${-h * 0.8} -0.7 ${-h * 0.5} -0.95 ${-h * 0.42} L-0.95 ${h * 0.42} C-0.6 ${h * 0.75} -0.2 ${h * 1.05} 0.3 ${h * 0.95} C0.7 ${h * 0.85} 0.92 ${h * 0.4} 1 -0.02`));
  const skin = ctx.createLinearGradient(0, -h, 0, h);
  skin.addColorStop(0, kind.back);
  skin.addColorStop(0.55, kind.belly);
  skin.addColorStop(1, '#312e81');
  ctx.fillStyle = skin;
  ctx.fillRect(-1, -1, 2, 2);
  // Scales that catch the light
  ctx.strokeStyle = 'rgb(125 211 252 / 0.4)';
  ctx.lineWidth = 0.025;
  for (let row = 0; row < 6; row++) {
    for (let x = -0.9; x < 0.4; x += 0.13) {
      ctx.beginPath();
      ctx.arc(x + (row % 2) * 0.065, -0.27 + row * 0.11, 0.06, -1.2, 1.2);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Gill cover
  ctx.strokeStyle = 'rgb(15 23 42 / 0.45)';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.arc(0.42, 0, 0.2, -1.1, 1.1);
  ctx.stroke();
  veil(ctx, 'M0.36 0.04 C0.16 -0.06 -0.06 0.06 -0.1 0.24 C0.08 0.32 0.28 0.26 0.36 0.04', [0.36, 0.04, 0.55], []);
  for (const [x, y, r, color] of [[0.72, -0.07, 0.085, '#fde68a'], [0.73, -0.07, 0.06, '#0c0a09'], [0.75, -0.095, 0.02, '#ffffff']] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const [tail, tailCtx] = sheet(size * flow, size * 2, ratio);
  tailCtx.scale(size, size);
  tailCtx.translate(flow, 1);
  veil(tailCtx, 'M0 -0.14 C-0.3 -0.5 -0.7 -0.86 -1.2 -0.82 C-1.14 -0.66 -1.42 -0.56 -1.38 -0.38 C-1.3 -0.24 -1.54 -0.12 -1.48 0.08 C-1.36 0.22 -1.56 0.4 -1.46 0.56 C-1.32 0.62 -1.4 0.82 -1.3 0.94 C-0.8 0.9 -0.35 0.5 0 0.14 Z', [0, 0, 1.6],
    [[-0.1, -0.1, -0.12, -1.1, -0.74], [-0.1, -0.06, -0.08, -1.28, -0.42], [-0.1, -0.02, -0.04, -1.38, -0.12], [-0.1, 0.02, 0.02, -1.38, 0.2], [-0.1, 0.06, 0.06, -1.34, 0.5], [-0.1, 0.1, 0.1, -1.2, 0.8]]);
  return {body, tail, size, flow};
}

/** Body and tail are separate pictures, so the tail can swing. The fish looks right. */
export function makeFish(kind: FishKind, scale: number, ratio: number): FishSprite {
  if (kind.betta) return makeBetta(kind, scale, ratio);
  const size = kind.size * scale;
  const h = kind.tall;
  const [body, ctx] = sheet(size * 4, size * 4, ratio);
  ctx.scale(size, size);
  ctx.translate(2, 2);

  ctx.fillStyle = kind.fin;
  ctx.beginPath();
  ctx.moveTo(0.5, -h * 0.6);
  ctx.bezierCurveTo(0.2, -h - kind.crest * 0.9, -0.3, -h - kind.crest * 1.2, -0.7, -h * 0.35 - kind.crest * 0.7);
  ctx.lineTo(-0.62, -h * 0.2);
  ctx.moveTo(0, h * 0.6);
  ctx.quadraticCurveTo(-0.35, h + 0.28, -0.7, h * 0.5);
  ctx.lineTo(-0.6, h * 0.2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1, 0.04);
  ctx.bezierCurveTo(0.72, -h * 0.85, 0.05, -h * 1.2, -0.5, -h * 0.5);
  ctx.quadraticCurveTo(-0.72, -h * 0.22, -0.95, -h * 0.2);
  ctx.lineTo(-0.95, h * 0.2);
  ctx.quadraticCurveTo(-0.72, h * 0.22, -0.5, h * 0.5);
  ctx.bezierCurveTo(0.05, h * 1.2, 0.72, h * 0.85, 1, 0.04);
  ctx.clip();
  const skin = ctx.createLinearGradient(0, -h, 0, h);
  skin.addColorStop(0, kind.back);
  skin.addColorStop(0.75, kind.belly);
  ctx.fillStyle = skin;
  ctx.fillRect(-1, -1, 2, 2);
  const band = (x: number, w: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x - 0.05, -1);
    ctx.quadraticCurveTo(x + 0.1, 0, x - 0.05, 1);
    ctx.stroke();
  };
  for (const {x, w, color, edge} of kind.bands) {
    if (edge) band(x, w + 0.1, edge);
    band(x, w, color);
  }
  // Light from above
  const shine = ctx.createLinearGradient(0, -h, 0, h * 0.2);
  shine.addColorStop(0, 'rgb(255 255 255 / 0.4)');
  shine.addColorStop(1, 'rgb(255 255 255 / 0)');
  ctx.fillStyle = shine;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  ctx.fillStyle = kind.fin;
  ctx.strokeStyle = 'rgb(0 0 0 / 0.18)';
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  ctx.moveTo(0.22, h * 0.12);
  ctx.quadraticCurveTo(-0.12, h * 0.05, -0.2, h * 0.5);
  ctx.quadraticCurveTo(0.1, h * 0.65, 0.22, h * 0.12);
  ctx.fill();
  ctx.stroke();

  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(0.66, -h * 0.16, 0.13, '#ffffff');
  dot(0.68, -h * 0.16, 0.085, '#0f172a');
  dot(0.71, -h * 0.16 - 0.035, 0.03, '#ffffff');

  const [tail, tailCtx] = sheet(size, size * 2, ratio);
  tailCtx.scale(size, size);
  tailCtx.translate(1, 1);
  tailCtx.fillStyle = kind.tail;
  tailCtx.beginPath();
  tailCtx.moveTo(0, -h * 0.18);
  tailCtx.quadraticCurveTo(-0.3, -h * 0.3, -0.75, -0.55);
  tailCtx.quadraticCurveTo(-0.5, 0, -0.75, 0.55);
  tailCtx.quadraticCurveTo(-0.3, h * 0.3, 0, h * 0.18);
  tailCtx.fill();
  tailCtx.strokeStyle = 'rgb(0 0 0 / 0.15)';
  tailCtx.lineWidth = 0.04;
  for (const y of [-0.28, 0, 0.28]) {
    tailCtx.beginPath();
    tailCtx.moveTo(-0.12, y * 0.2);
    tailCtx.lineTo(-0.52, y);
    tailCtx.stroke();
  }
  return {body, tail, size};
}

export interface TurtleSprite {
  /** The same turtle with its eyes ahead, closed, and up */
  bored: HTMLCanvasElement;
  blink: HTMLCanvasElement;
  up: HTMLCanvasElement;
  /** Every picture is 4 × 4 of these, with the turtle's middle in the middle */
  size: number;
}

/** A tired baby turtle that sits with a towel on its head and looks left. */
export function makeTurtle(scale: number, ratio: number): TurtleSprite {
  const size = 19 * scale;
  const ink = '#3c5a34';
  const draw = (eyes: 'bored' | 'blink' | 'up') => {
    const [canvas, ctx] = sheet(size * 4, size * 4, ratio);
    ctx.scale(size, size);
    ctx.translate(2, 2);
    // Drawn looking right, then mirrored
    ctx.scale(-1, 1);
    ctx.lineCap = ctx.lineJoin = 'round';
    const shape = (path: string, fill: string, stroke = ink, width = 0.045) => {
      const outline = new Path2D(path);
      ctx.fillStyle = fill;
      ctx.fill(outline);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke(outline);
      return outline;
    };
    const line = (path: string, width: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(new Path2D(path));
    };
    const oval = (x: number, y: number, rx: number, ry: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    // Tail and shell: a dome with plates and a light rim
    shape('M-0.8 0.7 L-1.12 0.92 L-0.7 0.92 Z', '#86b56c');
    const shell = shape('M-0.1 -0.42 C-0.78 -0.5 -1.14 0.06 -1.02 0.6 C-0.94 0.92 -0.5 1 -0.12 0.92 Z', '#557f45');
    ctx.save();
    ctx.clip(shell);
    line('M-0.62 -0.5 L-0.52 -0.02 L-0.84 0.22 L-1.2 0.1 M-0.52 -0.02 L-0.2 0.06 M-0.84 0.22 L-0.72 0.6 L-1.1 0.72 M-0.72 0.6 L-0.4 0.72', 0.05, ink);
    ctx.restore();
    line('M-0.16 -0.4 C-0.46 -0.06 -0.5 0.6 -0.24 0.92', 0.13, ink);
    line('M-0.16 -0.4 C-0.46 -0.06 -0.5 0.6 -0.24 0.92', 0.07, '#d8bd80');

    // Tummy, legs stretched out in front, arms hanging down
    shape('M-0.2 0.02 C-0.42 0.4 -0.34 0.92 0.12 0.94 C0.6 0.94 0.68 0.4 0.46 0 Z', '#93c178');
    shape('M-0.02 0.08 C-0.16 0.4 -0.08 0.84 0.18 0.86 C0.48 0.84 0.5 0.4 0.38 0.06 Z', '#f0dba4', '#c3a566', 0.035);
    line('M-0.09 0.4 L0.46 0.4 M-0.06 0.62 L0.42 0.62', 0.03, '#c3a566');
    for (const x of [-0.12, 0.6]) {
      shape(`M${x - 0.27} 0.88 C${x - 0.3} 0.6 ${x + 0.24} 0.56 ${x + 0.28} 0.82 C${x + 0.3} 1 ${x - 0.22} 1.02 ${x - 0.27} 0.88 Z`, '#9acb7e');
      for (const claw of [0.08, 0.17, 0.25]) oval(x + claw, 0.95 - claw * 0.12, 0.035, 0.045, '#fdf6dc');
    }
    shape('M-0.24 0.06 C-0.46 0.3 -0.42 0.62 -0.2 0.7 C-0.06 0.72 -0.04 0.56 -0.12 0.46 C-0.18 0.36 -0.1 0.2 -0.04 0.1 Z', '#8dbd72');
    shape('M0.42 0.04 C0.62 0.2 0.74 0.5 0.62 0.68 C0.5 0.74 0.42 0.62 0.46 0.5 C0.46 0.36 0.38 0.22 0.3 0.12 Z', '#8dbd72');

    // Head
    shape('M0.18 -0.98 C0.68 -0.98 0.86 -0.62 0.82 -0.32 C0.78 0.02 0.5 0.14 0.2 0.14 C-0.14 0.14 -0.42 -0.04 -0.42 -0.38 C-0.42 -0.72 -0.2 -0.98 0.18 -0.98 Z', '#9ccc80');
    for (const [x, y, r] of [[-0.28, -0.18, 0.05], [-0.2, -0.06, 0.035], [-0.32, -0.32, 0.03], [0.68, -0.08, 0.035]]) oval(x, y, r, r * 0.8, '#76a65f');
    for (const [x, tilt] of [[0.04, -1], [0.54, 1]]) {
      if (eyes === 'blink') {
        line(`M${x - 0.15} -0.32 Q${x} -0.24 ${x + 0.15} -0.32`, 0.05, ink);
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(x, -0.35, 0.165, 0.185, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 0.2, -0.6, 0.4, 0.5);
        const y = eyes === 'up' ? -0.42 : -0.28;
        oval(x + 0.02, y, 0.09, 0.095, '#1c2b2a');
        oval(x + 0.05, y - 0.03, 0.03, 0.03, '#ffffff');
        // Heavy lid, lower on the outside; it lifts just enough to look up
        const lid = eyes === 'up' ? -0.5 : -0.41;
        ctx.fillStyle = '#83b369';
        ctx.fill(new Path2D(`M${x - 0.2} -0.6 L${x + 0.2} -0.6 L${x + 0.2} ${lid + tilt * 0.035} L${x - 0.2} ${lid - tilt * 0.035} Z`));
        line(`M${x - 0.2} ${lid - tilt * 0.035} L${x + 0.2} ${lid + tilt * 0.035}`, 0.045, ink);
        ctx.restore();
        line(`M${x - 0.12} -0.12 Q${x} -0.08 ${x + 0.12} -0.12`, 0.025, '#6f9d59');
      }
    }
    line('M0.16 0 Q0.32 -0.12 0.48 -0.01', 0.05, ink);

    // Towel over the top of the head, hanging down on both sides
    const towel = shape(
      'M-0.56 -0.16 C-0.6 -0.5 -0.48 -0.98 0.06 -1.12 C0.5 -1.2 0.84 -0.94 0.98 -0.5 C0.92 -0.42 0.82 -0.42 0.76 -0.5 C0.62 -0.68 0.36 -0.7 0.1 -0.66 C-0.14 -0.62 -0.28 -0.46 -0.3 -0.12 C-0.38 -0.06 -0.5 -0.08 -0.56 -0.16 Z',
      '#f8fafc',
      '#7d8fa3',
      0.04,
    );
    ctx.save();
    ctx.clip(towel);
    line('M-0.62 -0.34 L-0.24 -0.28 M-0.62 -0.24 L-0.24 -0.18 M0.72 -0.72 L1 -0.6 M0.68 -0.62 L0.98 -0.5', 0.05, '#6f9fcb');
    line('M-0.3 -0.72 Q-0.06 -0.94 0.3 -0.92 M0.14 -1.02 Q0.44 -1.02 0.62 -0.86', 0.03, '#cbd5e1');
    ctx.restore();

    // The colour of the water over everything, so it belongs to the scene
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgb(28 92 140 / 0.14)';
    ctx.fillRect(-2, -2, 4, 4);
    ctx.globalCompositeOperation = 'destination-over';
    oval(0, 0.95, 1, 0.12, 'rgb(120 72 20 / 0.3)');
    return canvas;
  };
  return {bored: draw('bored'), blink: draw('blink'), up: draw('up'), size};
}

export function makeBubble(ratio: number): HTMLCanvasElement {
  const [canvas, ctx] = sheet(24, 24, ratio);
  const glass = ctx.createRadialGradient(12, 12, 4, 12, 12, 11);
  glass.addColorStop(0, 'rgb(255 255 255 / 0.05)');
  glass.addColorStop(1, 'rgb(255 255 255 / 0.4)');
  ctx.fillStyle = glass;
  ctx.strokeStyle = 'rgb(255 255 255 / 0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(12, 12, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgb(255 255 255 / 0.85)';
  ctx.beginPath();
  ctx.ellipse(8, 8, 3, 1.8, -0.8, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

export function makeBall(radius: number, ratio: number): HTMLCanvasElement {
  const [canvas, ctx] = sheet(radius * 2, radius * 2, ratio);
  const colors = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e'];
  const slice = (Math.PI * 2) / colors.length;
  colors.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(radius, radius);
    ctx.arc(radius, radius, radius, i * slice, (i + 1) * slice + 0.02);
    ctx.fill();
  });
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(radius, radius, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

function coral(ctx: Ctx, x: number, y: number, tall: number, color: string, random: ReturnType<typeof seeded>) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  const branch = (bx: number, by: number, angle: number, length: number, depth: number) => {
    const ex = bx + Math.cos(angle) * length;
    const ey = by + Math.sin(angle) * length;
    ctx.lineWidth = tall * 0.035 * (depth + 0.6);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + Math.cos(angle) * length * 0.5 + random(-2, 2), by + Math.sin(angle) * length * 0.6, ex, ey);
    ctx.stroke();
    if (depth === 0) return;
    for (const turn of [-0.55, 0.1, 0.6]) branch(ex, ey, angle + turn + random(-0.15, 0.15), length * random(0.6, 0.8), depth - 1);
  };
  for (const lean of [-0.5, 0, 0.5]) branch(x, y, -Math.PI / 2 + lean, tall * 0.34, 2);
}

function rock(ctx: Ctx, x: number, y: number, w: number, color: string, shade: string) {
  const h = w * 0.62;
  ctx.fillStyle = 'rgb(120 72 20 / 0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 1, w * 0.62, w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.bezierCurveTo(x - w * 0.55, y - h * 0.7, x - w * 0.2, y - h * 1.05, x + w * 0.1, y - h);
  ctx.bezierCurveTo(x + w * 0.45, y - h * 0.9, x + w * 0.6, y - h * 0.3, x + w / 2, y);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.42, y - h * 0.3);
  ctx.bezierCurveTo(x - w * 0.42, y - h * 0.8, x - w * 0.15, y - h * 0.97, x + w * 0.1, y - h * 0.92);
  ctx.bezierCurveTo(x + w * 0.32, y - h * 0.85, x + w * 0.2, y - h * 0.5, x - w * 0.42, y - h * 0.3);
  ctx.fill();
}

function starfish(ctx: Ctx, x: number, y: number, r: number, color: string, edge: string, turn: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.72);
  ctx.rotate(turn);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const reach = i % 2 ? r * 0.42 : r;
    ctx.lineTo(Math.cos((i * Math.PI) / 5) * reach, Math.sin((i * Math.PI) / 5) * reach);
  }
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.3;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = edge;
  for (let i = 0; i < 5; i++) {
    for (const part of [0.25, 0.5, 0.75]) {
      ctx.beginPath();
      ctx.arc(Math.cos((i * Math.PI) / 2.5) * r * part, Math.sin((i * Math.PI) / 2.5) * r * part, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function shell(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = '#fbd5bd';
  ctx.strokeStyle = '#d08a6a';
  ctx.lineWidth = Math.max(0.8, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.3, y);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.8, x - r * 0.7, y - r * 1.8, x, y - r * 1.75);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.8, x + r * 1.5, y - r * 0.8, x + r * 0.3, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const lean of [-0.75, -0.4, 0, 0.4, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(x + lean * r * 0.25, y - r * 0.1);
    ctx.lineTo(x + lean * r, y - r * (1.65 - Math.abs(lean) * 0.5));
    ctx.stroke();
  }
}

function snail(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = '#e9b48c';
  ctx.strokeStyle = '#a8653c';
  ctx.lineWidth = Math.max(0.8, r * 0.12);
  ctx.beginPath();
  ctx.arc(x, y - r, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  for (let turn = 0; turn < Math.PI * 5; turn += 0.3) {
    const reach = (r * turn) / (Math.PI * 5);
    ctx.lineTo(x + Math.cos(turn) * reach, y - r + Math.sin(turn) * reach);
  }
  ctx.stroke();
}

export type SandLine = (x: number) => number;

/** Water, light, hills, sand and everything that lies still behind the plants. */
export function drawScenery(ctx: Ctx, width: number, height: number, scale: number, sand: SandLine) {
  const random = seeded(7);
  const water = ctx.createLinearGradient(0, 0, 0, height);
  water.addColorStop(0, '#38b2d2');
  water.addColorStop(0.45, '#2b8fc0');
  water.addColorStop(1, '#1d5a92');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, width, height);

  const wave = (base: number, swing: number, length: number, shift: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 8; x += 8) ctx.lineTo(x, height * base + Math.sin(x / (length * scale) + shift) * swing * scale);
    ctx.lineTo(width + 8, height);
    ctx.fill();
  };
  wave(0.2, 9, 150, 1, 'rgb(29 100 160 / 0.22)');
  wave(0.42, 12, 190, 3.4, 'rgb(25 88 148 / 0.24)');

  const middle = width * 0.52;
  const reach = Math.min(width * 0.36, height * 2.2);
  [-1, -0.55, -0.2, 0.15, 0.5, 0.95].forEach((lean, i) => {
    const top = middle + lean * reach * 0.45;
    const wide = reach * (i % 2 ? 0.07 : 0.12);
    const light = ctx.createLinearGradient(0, 0, 0, height * 0.85);
    light.addColorStop(0, 'rgb(190 242 255 / 0.3)');
    light.addColorStop(1, 'rgb(190 242 255 / 0)');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(top - wide / 2, 0);
    ctx.lineTo(top + wide / 2, 0);
    ctx.lineTo(top + lean * reach * 0.6 + wide * 1.5, height * 0.85);
    ctx.lineTo(top + lean * reach * 0.6 - wide * 0.9, height * 0.85);
    ctx.fill();
  });

  // Currents: thin crescents of lighter water
  const flatter = Math.min(1, width / (1100 * scale));
  for (const [from, to, y, curve] of [[0, 0.24, 0.42, 26], [0.18, 0.43, 0.5, -24], [0.37, 0.6, 0.55, 26], [0.53, 0.74, 0.4, -24], [0.7, 0.99, 0.46, 28], [0.86, 1.02, 0.24, -18]]) {
    const bend = curve * flatter;
    const x0 = from * width;
    const x1 = to * width;
    const y0 = y * height;
    const step = (x1 - x0) / 3;
    ctx.fillStyle = 'rgb(186 230 253 / 0.2)';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + step, y0 + bend * scale, x1 - step, y0 + bend * scale, x1, y0 - bend * 0.3 * scale);
    ctx.bezierCurveTo(x1 - step, y0 + bend * 1.7 * scale, x0 + step, y0 + bend * 1.7 * scale, x0, y0);
    ctx.fill();
  }

  wave(0.72, 9, 120, 0.5, 'rgb(23 78 134 / 0.75)');
  for (const at of [0.2, 0.235, 0.745, 0.6]) coral(ctx, at * width, height * 0.77, 42 * scale, 'rgb(20 66 118 / 0.8)', random);
  wave(0.77, 7, 95, 2.2, 'rgb(86 132 150 / 0.75)');

  const ground = (drop: number, from: string, to: string) => {
    const fill = ctx.createLinearGradient(0, height * 0.75, 0, height);
    fill.addColorStop(0, from);
    fill.addColorStop(1, to);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 8; x += 8) ctx.lineTo(x, sand(x) + drop * scale + (drop ? Math.sin(x / (70 * scale) + 2) * 5 * scale : 0));
    ctx.lineTo(width + 8, height);
    ctx.fill();
  };
  ground(0, '#f8dfa4', '#eec27e');
  ground(28, '#e9bd7b', '#dba765');
  for (let i = 0; i < width / 22; i++) {
    const x = random(0, width);
    ctx.fillStyle = i % 3 ? 'rgb(190 130 70 / 0.45)' : 'rgb(255 244 214 / 0.6)';
    ctx.beginPath();
    ctx.ellipse(x, random(sand(x) + 6 * scale, height - 2), random(1.5, 6) * scale, random(1, 2.5) * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const corals: Array<[number, number, string]> = [[0.035, 74, '#2b9db0'], [0.125, 66, '#2fb5a5'], [0.32, 44, '#2b9db0'], [0.83, 44, '#2fa79b'], [0.875, 68, '#2b9db0'], [0.975, 78, '#2788a8']];
  for (const [at, tall, color] of corals) {
    if (width < 500 && (at === 0.32 || at === 0.83)) continue;
    coral(ctx, at * width, sand(at * width) + 6 * scale, tall * scale, color, random);
  }

  const y = (x: number, down: number) => sand(x) + down * scale;
  const items: Array<[number, (x: number) => void]> = [
    [0.158, (x) => shell(ctx, x, y(x, 32), 13 * scale)],
    [0.215, (x) => snail(ctx, x, y(x, 20), 8 * scale)],
    [0.325, (x) => starfish(ctx, x, y(x, 22), 14 * scale, '#e8694a', '#fbbf9a', 0.3)],
    [0.53, (x) => starfish(ctx, x, y(x, 28), 8 * scale, '#f59e4c', '#fde0b8', 0.9)],
    [0.565, (x) => snail(ctx, x, y(x, 22), 9 * scale)],
    [0.665, (x) => shell(ctx, x, y(x, 24), 12 * scale)],
    [0.77, (x) => snail(ctx, x, y(x, 34), 10 * scale)],
    [0.855, (x) => starfish(ctx, x, y(x, 30), 14 * scale, '#e8694a', '#fbbf9a', 0.1)],
  ];
  // Phones have room for every other one
  items.forEach(([at, draw], i) => (width >= 500 || i % 2 === 0) && draw(at * width));
  for (const at of [0.19, 0.285, 0.475, 0.59, 0.82]) rock(ctx, at * width, y(at * width, 34), 12 * scale, '#a8a29e', '#78716c');
}

/** Rocks that stand in front of the plants. */
export function drawRocks(ctx: Ctx, width: number, scale: number, sand: SandLine) {
  const rocks: Array<[number, number, number]> = [[0.06, 44, 18], [0.088, 32, 21], [0.112, 30, 27], [0.275, 18, 14], [0.63, 26, 16], [0.945, 48, 18], [0.915, 32, 23], [0.93, 14, 26]];
  rocks.forEach(([at, w, down], i) => rock(ctx, at * width, sand(at * width) + down * scale, w * scale, i % 2 ? '#a08d80' : '#8f8a88', i % 2 ? '#7a675c' : '#66625f'));
}
