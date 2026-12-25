import React, {useEffect, useRef} from 'react';

const RADIUS = 22;
const GRAVITY = 1500;
const BOUNCE = 0.78;
const MAX_SPEED = 1600;
const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e'];

const limit = (value: number, max: number) => Math.max(-max, Math.min(max, value));

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

/** Runs the toy on a canvas and returns its clean-up. Draws only while something moves on screen. */
function startBall(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ball = {x: 0, y: RADIUS, vx: calm ? 0 : 140, vy: 0, angle: 0};
  let sparks: Spark[] = [];
  let width = 0;
  let height = 0;
  let held: {id: number; x: number; y: number; time: number} | null = null;
  /** Where and when the ball was picked up, to tell a tap from a throw */
  let grab: {x: number; y: number; time: number} | null = null;
  let visible = false;
  let frame = 0;
  let last = 0;

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    const lift = Math.max(0, Math.min(1, (height - RADIUS - ball.y) / height));
    ctx.fillStyle = `rgba(100, 116, 139, ${0.3 * (1 - lift)})`;
    ctx.beginPath();
    ctx.ellipse(ball.x, height - 3, RADIUS * (1 - lift * 0.5), 3, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const spark of sparks) {
      ctx.globalAlpha = Math.max(0, spark.life);
      ctx.fillStyle = spark.color;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Beach ball: the coloured slices make the rolling visible
    COLORS.forEach((color, i) => {
      const from = ball.angle + (i * Math.PI * 2) / COLORS.length;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y);
      ctx.arc(ball.x, ball.y, RADIUS, from, from + (Math.PI * 2) / COLORS.length);
      ctx.fill();
    });
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 5, 0, Math.PI * 2);
    ctx.fill();
  };

  /** Returns true while anything still moves */
  const step = (dt: number): boolean => {
    for (const spark of sparks) {
      spark.vy += GRAVITY * 0.5 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.life -= dt * 1.6;
    }
    sparks = sparks.filter((spark) => spark.life > 0);
    if (held) return true;

    const floor = height - RADIUS;
    ball.vy += GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x < RADIUS || ball.x > width - RADIUS) {
      ball.vx = (ball.x < RADIUS ? 1 : -1) * Math.abs(ball.vx) * BOUNCE;
      ball.x = Math.max(RADIUS, Math.min(width - RADIUS, ball.x));
    }
    if (ball.y < RADIUS) {
      ball.y = RADIUS;
      ball.vy = Math.abs(ball.vy) * BOUNCE;
    }
    let resting = false;
    if (ball.y >= floor) {
      ball.y = floor;
      resting = Math.abs(ball.vy) < 60;
      ball.vy = resting ? 0 : -Math.abs(ball.vy) * BOUNCE;
      ball.vx *= Math.exp(-1.2 * dt);
    }
    ball.angle += (ball.vx * dt) / RADIUS;
    return sparks.length > 0 || !resting || Math.abs(ball.vx) > 4;
  };

  const tick = (now: number) => {
    // A long gap (slow phone, hidden tab) must not throw the ball through a wall
    const moving = step(Math.min(0.032, (now - last) / 1000));
    last = now;
    draw();
    frame = moving && visible ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame || !visible) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const burst = (x: number, y: number) => {
    if (calm) return;
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 220;
      sparks.push({x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 80, life: 1, color: COLORS[i % COLORS.length]});
    }
    sparks = sparks.slice(-120);
  };

  const pointOf = (e: {clientX: number; clientY: number}) => {
    const box = canvas.getBoundingClientRect();
    return {x: e.clientX - box.left, y: e.clientY - box.top};
  };
  const onBall = ({x, y}: {x: number; y: number}) => Math.hypot(x - ball.x, y - ball.y) < RADIUS + 14;

  /** Sparks where tapped, and the ball jumps that way */
  const jump = (point: {x: number; y: number}) => {
    burst(point.x, point.y);
    const towardX = onBall(point) ? ball.x + (Math.random() - 0.5) * 200 : point.x;
    ball.vx = limit((towardX - ball.x) * 2, 500);
    ball.vy = -Math.sqrt(2 * GRAVITY * Math.max(20, height - RADIUS * 2.5));
    wake();
  };

  const onDown = (e: PointerEvent) => {
    const point = pointOf(e);
    if (!held) grab = null;
    if (held || !onBall(point)) return;
    held = {id: e.pointerId, ...point, time: e.timeStamp};
    grab = {...point, time: e.timeStamp};
    ball.vx = ball.vy = 0;
    canvas.setPointerCapture(e.pointerId);
    wake();
  };
  const onMove = (e: PointerEvent) => {
    const point = pointOf(e);
    if (!held) {
      canvas.style.cursor = onBall(point) ? 'grab' : 'pointer';
      return;
    }
    if (e.pointerId !== held.id) return;
    canvas.style.cursor = 'grabbing';
    const dt = Math.max(0.008, (e.timeStamp - held.time) / 1000);
    ball.vx = limit(ball.vx * 0.4 + ((point.x - held.x) / dt) * 0.6, MAX_SPEED);
    ball.vy = limit(ball.vy * 0.4 + ((point.y - held.y) / dt) * 0.6, MAX_SPEED);
    ball.x = Math.max(RADIUS, Math.min(width - RADIUS, point.x));
    ball.y = Math.max(RADIUS, Math.min(height - RADIUS, point.y));
    held = {id: held.id, ...point, time: e.timeStamp};
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== held?.id) return;
    // Held still before letting go: drop it instead of throwing it
    if (e.timeStamp - held.time > 80) ball.vx = ball.vy = 0;
    held = null;
    const point = pointOf(e);
    const isTap = grab && e.timeStamp - grab.time < 300 && Math.hypot(point.x - grab.x, point.y - grab.y) < 8;
    if (isTap && e.type === 'pointerup') jump(point);
    wake();
  };
  // `click` and not `pointerdown`, so scrolling the page across the box does nothing
  const onClick = (e: MouseEvent) => {
    // Enter and Space arrive without a position
    const point = e.detail === 0 ? {x: Math.random() * width, y: height / 2} : pointOf(e);
    // The click that ends a grab was already handled in onUp
    if (e.detail !== 0 && grab) {
      grab = null;
      return;
    }
    jump(point);
  };
  // Only a finger on the ball stops the page from scrolling
  const onTouchStart = (e: TouchEvent) => {
    if (onBall(pointOf(e.touches[0])) && e.cancelable) e.preventDefault();
  };

  const button = canvas.parentElement as HTMLElement;
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('touchstart', onTouchStart, {passive: false});
  button.addEventListener('click', onClick);

  const resize = new ResizeObserver(() => {
    const first = width === 0;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (first) {
      ball.x = width * 0.3;
      if (calm) ball.y = height - RADIUS;
    }
    ball.x = Math.max(RADIUS, Math.min(width - RADIUS, ball.x));
    draw();
    wake();
  });
  resize.observe(canvas);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  });
  seen.observe(canvas);

  return () => {
    cancelAnimationFrame(frame);
    visible = false;
    resize.disconnect();
    seen.disconnect();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    canvas.removeEventListener('touchstart', onTouchStart);
    button.removeEventListener('click', onClick);
  };
}

/** A small toy above the footer: throw the ball, or tap anywhere to make it jump. */
export const PlayBall: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => (canvasRef.current ? startBall(canvasRef.current) : undefined), []);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 lg:px-8 pt-6 pb-8">
      <button
        type="button"
        aria-label="Play: make the ball jump"
        className="relative block h-40 w-full select-none overflow-hidden rounded-xl border border-slate-200 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        <span className="pointer-events-none absolute inset-x-0 top-3 text-center text-xs text-slate-500">Throw the ball or tap anywhere</span>
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      </button>
    </div>
  );
};
