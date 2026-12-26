import {type Ctx, drawRocks, drawScenery, FISH_KINDS, type FishKind, type FishSprite, makeBall, makeBubble, makeFish, makeTurtle, SMALL_FISH, type TurtleSprite} from './aquariumArt';

/** Slower than in air, because it is under water */
const GRAVITY = 620;
const BOUNCE = 0.72;
const MAX_SPEED = 1400;
/** Seconds a drop takes to sink in, and the rings take to fade */
const DROP_TIME = 0.14;
const RIPPLE_TIME = 1.3;

/** How long the turtle keeps asking after a tap, and the tap on which it wants to leave instead */
const TURTLE_ASKS = 3.8;
const TURTLE_LEAVES = 3;
const TURTLE_SAYS = 'আমার আহিই টা কই?';

const random = (min: number, max: number) => min + Math.random() * (max - min);
const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

interface Fish {
  kind: FishKind;
  sprite: FishSprite;
  /** Small fish follow a place next to this one */
  leader?: Fish;
  offX: number;
  offY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  toX: number;
  toY: number;
  /** -1 looks left, 1 looks right; in between while turning */
  facing: number;
  /** 1 right after a tap, then fades to 0 */
  hurry: number;
  /** Where the tail is in its swing */
  swing: number;
}

interface Plant {
  x: number;
  base: number;
  tall: number;
  wide: number;
  color: string;
  phase: number;
  leafy: boolean;
}

/**
 * Runs the aquarium and returns its clean-up. `back` holds everything that lies still and is
 * drawn once; only fish, plants, bubbles and the ball are drawn again for every frame.
 * `onLeave` runs when the turtle has asked for Ahi often enough and wants to go and look.
 */
export function startAquarium(back: HTMLCanvasElement, front: HTMLCanvasElement, onPlay: () => void, onLeave?: () => void): () => void {
  const backCtx = back.getContext('2d', {alpha: false});
  const ctx = front.getContext('2d');
  const button = front.parentElement;
  if (!backCtx || !ctx || !button) return () => {};
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = 0;
  let height = 0;
  let scale = 1;
  let time = 0;
  let last = 0;
  let frame = 0;
  let visible = false;
  let fishes: Fish[] = [];
  let plants: Plant[] = [];
  /** `near` is 1 for a bubble right at the glass and falls to 0 as it sinks into the tank */
  let bubbles: Array<{x: number; y: number; r: number; phase: number; near: number}> = [];
  let ripples: Array<{x: number; y: number; age: number}> = [];
  let rocks: HTMLCanvasElement | null = null;
  let bubbleArt: HTMLCanvasElement | null = null;
  let ballArt: HTMLCanvasElement | null = null;
  const ball = {x: 0, y: 0, vx: 0, vy: 0, r: 26, angle: 0};
  let turtleArt: TurtleSprite | null = null;
  /** It ignores everything; only a tap on it makes it look up and ask (`asks` seconds left) */
  const turtle = {pokes: 0, asks: 0, bubble: 0, blink: 0};
  let held: {id: number; x: number; y: number; time: number} | null = null;
  /** Where and when the ball was picked up, to tell a tap from a throw */
  let grab: {x: number; y: number; time: number} | null = null;

  const sand = (x: number) => height - 56 * scale + (5 * Math.sin(x / (130 * scale) + 1) + 3 * Math.sin(x / (52 * scale))) * scale;
  const floor = () => sand(ball.x) + 26 * scale - ball.r;
  /** The middle of the turtle, in the left corner */
  const turtleAt = () => ({x: 30 * scale, y: height - 27 * scale});
  const lowest = (fish: Fish) => height - 62 * scale - fish.sprite.size * 0.6;

  const newTarget = (fish: Fish) => {
    fish.toX = random(fish.sprite.size * 1.5, width - fish.sprite.size * 1.5);
    fish.toY = random(fish.sprite.size, lowest(fish));
  };

  const build = (ratio: number) => {
    backCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawScenery(backCtx, width, height, scale, sand);
    rocks = document.createElement('canvas');
    rocks.width = back.width;
    rocks.height = Math.round(90 * scale * ratio);
    const rockCtx = rocks.getContext('2d');
    rockCtx?.setTransform(ratio, 0, 0, ratio, 0, -(height - 90 * scale) * ratio);
    if (rockCtx) drawRocks(rockCtx, width, scale, sand);
    bubbleArt = makeBubble(ratio);
    turtleArt = makeTurtle(scale, ratio);
    ball.r = 26 * scale;
    ballArt = makeBall(ball.r, ratio);

    const clumps: Array<[at: number, tall: number, blades: number, color: string, leafy: boolean]> = [
      [0.07, 122, 3, '#4f9f52', false], [0.1, 88, 2, '#5bab6b', true], [0.275, 72, 3, '#3f9a68', false], [0.54, 60, 3, '#2f9d93', true],
      [0.625, 84, 3, '#4f9f52', false], [0.725, 58, 3, '#2fa79b', false], [0.9, 96, 2, '#6aa84f', true], [0.935, 124, 3, '#5aa04a', false],
    ];
    plants = clumps
      .filter((_, i) => width >= 500 || i !== 3)
      .flatMap(([at, tall, blades, color, leafy], c) =>
        Array.from({length: blades}, (_, i) => {
          const x = at * width + (i - (blades - 1) / 2) * (leafy ? 20 : 13) * scale;
          return {x, base: sand(x) + 12 * scale, tall: tall * scale * [1, 0.72, 0.85][(i + c) % 3], wide: 5.5 * scale, color, phase: c * 1.7 + i * 0.8, leafy};
        }),
      );
  };

  const stock = (ratio: number) => {
    const make = (kind: FishKind, leader?: Fish): Fish => ({
      kind, leader, sprite: makeFish(kind, scale, ratio), offX: random(24, 80), offY: random(-34, 34),
      x: random(0.05, 0.95) * width, y: random(0.12, 0.6) * height, vx: 0, vy: 0, toX: 0, toY: 0,
      facing: Math.random() < 0.5 ? -1 : 1, hurry: 0, swing: random(0, 6),
    });
    fishes = FISH_KINDS.slice(0, width < 500 ? 6 : FISH_KINDS.length).map((kind) => make(kind));
    const leader = fishes[3];
    fishes.push(...Array.from({length: width < 500 ? 3 : 5}, () => make(SMALL_FISH, leader)));
    fishes.forEach(newTarget);
  };

  /** Sideways swing of a plant; the tip moves most */
  const sway = (plant: Plant, part: number) => Math.sin(time * 1.1 + plant.phase + part * 2.6) * 9 * scale * part;

  const drawPlant = (plant: Plant) => {
    const {x, base, tall, wide, color, leafy} = plant;
    const steps = 9;
    ctx.fillStyle = ctx.strokeStyle = color;
    if (leafy) {
      ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      ctx.moveTo(x, base);
      for (let i = 1; i <= steps; i++) ctx.lineTo(x + sway(plant, i / steps), base - (tall * i) / steps);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 2; i <= steps; i++) {
        const cx = x + sway(plant, i / steps);
        const cy = base - (tall * i) / steps;
        const long = 9 * scale * (1.15 - (i / steps) * 0.6);
        for (const side of [-1, 1]) {
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(cx + side * long * 0.4, cy - long, cx + side * long * 1.1, cy - long * 0.75);
          ctx.quadraticCurveTo(cx + side * long * 0.9, cy + long * 0.1, cx, cy);
        }
      }
      ctx.fill();
      return;
    }
    // A ribbon that is widest low down and ends in a point
    const half = (part: number) => wide * Math.sin(Math.PI * Math.min(1, 0.22 + part * 0.78));
    const curl = (part: number) => sway(plant, part) + Math.sin(part * 9 + plant.phase) * 4 * scale * part;
    ctx.beginPath();
    ctx.moveTo(x - half(0), base);
    for (let i = 1; i <= steps * 2; i++) {
      const part = i / (steps * 2);
      ctx.lineTo(x + curl(part) - half(part), base - tall * part);
    }
    for (let i = steps * 2 - 1; i >= 0; i--) {
      const part = i / (steps * 2);
      ctx.lineTo(x + curl(part) + half(part), base - tall * part);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgb(255 255 255 / 0.22)';
    ctx.lineWidth = scale;
    ctx.beginPath();
    ctx.moveTo(x, base);
    for (let i = 1; i < steps * 2; i++) ctx.lineTo(x + curl(i / (steps * 2)), base - (tall * i) / (steps * 2));
    ctx.stroke();
  };

  const drawFish = ({x, y, vx, vy, sprite, facing, swing}: Fish) => {
    const {size, body, tail, flow = 1} = sprite;
    const wag = Math.sin(swing);
    ctx.save();
    ctx.translate(x, y);
    // Never fully flat while turning
    ctx.scale(Math.abs(facing) < 0.15 ? (facing < 0 ? -0.15 : 0.15) : facing, 1);
    ctx.rotate(between(Math.atan2(vy, Math.abs(vx) + 12), -0.45, 0.45));
    // Seen from the side, a swinging tail gets shorter and longer
    const long = size * (0.82 + wag * 0.24 / flow) * flow;
    ctx.drawImage(tail, -size * 0.86 - long, -size + wag * size * 0.05, long, size * 2);
    ctx.drawImage(body, -size * 2, -size * 2, size * 4, size * 4);
    ctx.restore();
  };

  const drawBall = (c: Ctx) => {
    const {x, y, r, angle} = ball;
    const ground = sand(x) + 26 * scale;
    const near = between(1 - (ground - r - y) / height, 0, 1);
    c.fillStyle = `rgb(120 72 20 / ${0.35 * near * near})`;
    c.beginPath();
    c.ellipse(x, ground, r * (0.6 + near * 0.5), r * 0.16, 0, 0, Math.PI * 2);
    c.fill();
    if (!ballArt) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.drawImage(ballArt, -r, -r, r * 2, r * 2);
    c.restore();
    // The light stays above while the ball turns
    c.fillStyle = 'rgb(255 255 255 / 0.25)';
    c.beginPath();
    c.ellipse(x - r * 0.32, y - r * 0.45, r * 0.34, r * 0.2, -0.6, 0, Math.PI * 2);
    c.fill();
  };

  const drawTurtle = () => {
    if (!turtleArt) return;
    const {bored, blink, up, size} = turtleArt;
    const {x, y} = turtleAt();
    const side = size * 4;
    // Slow breathing, from the ground up
    const breath = Math.sin(time * 1.4) * 0.018;
    ctx.save();
    ctx.translate(x, y + size);
    ctx.scale(1 - breath, 1 + breath);
    ctx.drawImage(turtle.asks > 0 ? up : turtle.blink > 0 ? blink : bored, -side / 2, -size - side / 2, side, side);
    ctx.restore();
    if (turtle.bubble < 0.05) return;

    ctx.save();
    ctx.globalAlpha = Math.min(1, turtle.bubble);
    const text = Math.max(14, 15 * scale);
    ctx.font = `600 ${text}px "Noto Sans Bengali", "Nirmala UI", "Bangla Sangam MN", sans-serif`;
    ctx.textBaseline = 'middle';
    const wide = ctx.measureText(TURTLE_SAYS).width + text * 1.5;
    const high = text * 2.1;
    const left = x + size * 0.75;
    const top = y - size * 1.55 - high;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(left, top, wide, high, high * 0.42);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(left + 10 * scale, top + high - 3);
    ctx.lineTo(left - 3 * scale, top + high + 9 * scale);
    ctx.lineTo(left + 24 * scale, top + high - 3);
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.fillText(TURTLE_SAYS, left + text * 0.75, top + high / 2 + 1);
    ctx.restore();
  };

  /** The rings of one tap, outermost first; `fade` goes from 1 to 0 */
  const ringsOf = ({age}: {age: number}) =>
    [0, 0.16, 0.32, 0.48].flatMap((delay) => {
      const part = (age - DROP_TIME - delay) / (RIPPLE_TIME - 0.48);
      if (part <= 0 || part >= 1) return [];
      return [{r: (4 + 50 * (1 - (1 - part) ** 2)) * scale, fade: (1 - part) ** 1.5 * (1 - delay)}];
    });

  /** Each ring bends the scenery behind it, like a lens */
  const drawBend = (ripple: {x: number; y: number; age: number}) => {
    const {x, y} = ripple;
    for (const {r, fade} of ringsOf(ripple)) {
      const zoom = 1 + 0.16 * fade;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r + 4 * scale, 0, Math.PI * 2);
      ctx.arc(x, y, Math.max(0, r - 4 * scale), 0, Math.PI * 2, true);
      ctx.clip();
      ctx.translate(x, y);
      ctx.scale(zoom, zoom);
      ctx.drawImage(back, -x, -y, width, height);
      ctx.restore();
    }
  };

  const drawRipple = (ripple: {x: number; y: number; age: number}) => {
    const {x, y, age} = ripple;
    const circle = (cy: number, r: number) => {
      ctx.beginPath();
      ctx.arc(x, cy, r, 0, Math.PI * 2);
    };
    if (age < DROP_TIME) {
      // The drop shrinks away from the viewer, into the tank
      ctx.fillStyle = 'rgb(224 247 255 / 0.6)';
      circle(y, (14 - 12 * (age / DROP_TIME)) * scale);
      ctx.fill();
      return;
    }
    const dip = 1 - (age - DROP_TIME) / 0.5;
    if (dip > 0) {
      const r = 20 * scale * (1.3 - dip * 0.5);
      const hollow = ctx.createRadialGradient(x, y, 0, x, y, r);
      hollow.addColorStop(0, `rgb(8 47 92 / ${0.55 * dip})`);
      hollow.addColorStop(1, 'rgb(8 47 92 / 0)');
      ctx.fillStyle = hollow;
      circle(y, r);
      ctx.fill();
    }
    for (const {r, fade} of ringsOf(ripple)) {
      ctx.lineWidth = (0.8 + 1.8 * fade) * scale;
      // A dark line just below a light one makes the ring stand up
      ctx.strokeStyle = `rgb(8 47 92 / ${0.4 * fade})`;
      circle(y + 1.5 * scale, r);
      ctx.stroke();
      ctx.strokeStyle = `rgb(236 252 255 / ${0.85 * fade})`;
      circle(y, r);
      ctx.stroke();
    }
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    ripples.forEach(drawBend);
    plants.forEach(drawPlant);
    if (rocks) ctx.drawImage(rocks, 0, height - 90 * scale, width, 90 * scale);
    fishes.forEach(drawFish);
    drawBall(ctx);
    drawTurtle();
    ripples.forEach(drawRipple);
    if (!bubbleArt) return;
    for (const {x, y, r, phase, near} of bubbles) {
      const size = r * (1 + near * 1.8);
      ctx.drawImage(bubbleArt, x + Math.sin(y / 16 + phase) * 3 - size, y - size, size * 2, size * 2);
    }
  };

  const addBubble = (x: number, y: number, r: number, near = 0) => {
    if (bubbles.length < 60) bubbles.push({x, y, r: r * scale, phase: random(0, 6), near});
  };

  const step = (dt: number) => {
    time += dt;
    for (const fish of fishes) {
      const {leader, sprite} = fish;
      if (leader && fish.hurry < 0.3) {
        fish.toX = between(leader.x - Math.sign(leader.facing) * fish.offX * scale, sprite.size, width - sprite.size);
        fish.toY = between(leader.y + fish.offY * scale, sprite.size, lowest(fish));
      }
      const dx = fish.toX - fish.x;
      const dy = fish.toY - fish.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      if (!leader && distance < 18) newTarget(fish);
      // Followers slow down when they are in place, so they do not shake
      const pace = leader ? Math.min(46, distance * 1.2) : 24 + sprite.size * 0.6;
      const speed = pace * scale + fish.hurry * 300 * scale;
      const ease = 1 - Math.exp(-dt * (1.3 + fish.hurry * 8));
      fish.vx += ((dx / distance) * speed - fish.vx) * ease;
      fish.vy += ((dy / distance) * speed * 0.7 - fish.vy) * ease;
      fish.x += fish.vx * dt;
      fish.y = between(fish.y + fish.vy * dt, sprite.size * 0.7, lowest(fish));
      fish.hurry = Math.max(0, fish.hurry - dt * 0.9);
      if (Math.abs(fish.vx) > 3) fish.facing += (Math.sign(fish.vx) - fish.facing) * (1 - Math.exp(-dt * 7));
      fish.swing += dt * (5 + Math.min(18, Math.hypot(fish.vx, fish.vy) * 0.09));
      if (!leader && Math.random() < dt * 0.25) addBubble(fish.x + fish.facing * sprite.size, fish.y - 3, random(1.5, 3));
    }

    turtle.asks = Math.max(0, turtle.asks - dt);
    turtle.bubble += ((turtle.asks > 0 ? 1 : 0) - turtle.bubble) * (1 - Math.exp(-dt * 7));
    turtle.blink -= dt;
    if (turtle.blink < -random(3, 9)) turtle.blink = 0.22;

    if (Math.random() < dt * 0.9) addBubble(random(10, width - 10), sand(0), random(2.5, 8));
    for (const bubble of bubbles) {
      bubble.y -= (22 + bubble.r * 5) * dt * (1 - bubble.near);
      bubble.near = Math.max(0, bubble.near - dt * 2);
    }
    for (const ripple of ripples) ripple.age += dt;
    ripples = ripples.filter(({age}) => age < RIPPLE_TIME + DROP_TIME);
    bubbles = bubbles.filter(({y, r}) => y > -r);

    if (held) return;
    ball.vy += GRAVITY * scale * dt;
    const drag = Math.exp(-0.5 * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x < ball.r || ball.x > width - ball.r) {
      ball.vx = (ball.x < ball.r ? 1 : -1) * Math.abs(ball.vx) * BOUNCE;
      ball.x = between(ball.x, ball.r, width - ball.r);
    }
    if (ball.y < ball.r) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy) * BOUNCE;
    }
    if (ball.y >= floor()) {
      ball.y = floor();
      ball.vy = Math.abs(ball.vy) < 40 ? 0 : -Math.abs(ball.vy) * BOUNCE;
      ball.vx *= Math.exp(-1.6 * dt);
      if (Math.abs(ball.vx) < 3) ball.vx = 0;
    }
    ball.angle += (ball.vx * dt) / ball.r;
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    // Swimming fish need only 30 pictures a second, which saves battery; a tap or a moving ball gets them all
    const lively = held || ripples.length > 0 || ball.vx !== 0 || ball.vy !== 0;
    if (!lively && now - last < 30) return;
    // A long gap (slow phone, hidden tab) must not make anything jump
    step(Math.min(0.04, Math.max(0, now - last) / 1000));
    last = now;
    draw();
  };
  const update = () => {
    const run = visible && !calm && width > 0;
    if (run && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const pointOf = (e: {clientX: number; clientY: number}) => {
    const box = front.getBoundingClientRect();
    return {x: e.clientX - box.left, y: e.clientY - box.top};
  };
  const onBall = ({x, y}: {x: number; y: number}) => Math.hypot(x - ball.x, y - ball.y) < ball.r + 12;

  const onTurtle = ({x, y}: {x: number; y: number}) => {
    const at = turtleAt();
    return Math.abs(x - at.x) < 27 * scale && Math.abs(y - at.y) < 27 * scale;
  };
  /** It asks for Ahi; after a few times it wants to leave and look for her */
  const poke = () => {
    onPlay();
    // A double tap counts once
    if (turtle.asks > TURTLE_ASKS - 0.7) return;
    turtle.pokes++;
    if (turtle.pokes >= TURTLE_LEAVES && onLeave) {
      turtle.pokes = 0;
      turtle.asks = 0;
      onLeave();
      return;
    }
    turtle.asks = TURTLE_ASKS;
  };

  /** Fish dart away from the tap; the ball jumps only when it was tapped itself */
  const splash = (point: {x: number; y: number}) => {
    onPlay();
    // A few at a time is plenty, also for a slow phone
    ripples = [...ripples.slice(-3), {...point, age: 0}];
    for (const fish of fishes) {
      const {size} = fish.sprite;
      const away = Math.atan2(fish.y - point.y, fish.x - point.x) + random(-0.5, 0.5);
      const reach = random(150, 340) * scale;
      fish.toX = fish.x + Math.cos(away) * reach;
      // At a wall the only way out is back
      if (fish.toX < size * 1.5 || fish.toX > width - size * 1.5) fish.toX = random(size * 1.5, width - size * 1.5);
      fish.toY = between(fish.y + Math.sin(away) * reach, size, lowest(fish));
      fish.hurry = 1;
    }
    for (let i = 0; i < 9; i++) addBubble(point.x + random(-18, 18), point.y + random(-12, 12), random(2, 6), 1);
    if (!onBall(point)) return;
    ball.vx = random(-165, 165);
    ball.vy = -Math.sqrt(2 * GRAVITY * scale * Math.max(20, floor() - ball.r * 1.6));
  };

  const onDown = (e: PointerEvent) => {
    const point = pointOf(e);
    if (!held) grab = null;
    if (held || !onBall(point)) return;
    held = {id: e.pointerId, ...point, time: e.timeStamp};
    grab = {...point, time: e.timeStamp};
    ball.vx = ball.vy = 0;
    front.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    const point = pointOf(e);
    if (!held) {
      front.style.cursor = onBall(point) ? 'grab' : 'pointer';
      return;
    }
    if (e.pointerId !== held.id) return;
    front.style.cursor = 'grabbing';
    const dt = Math.max(0.008, (e.timeStamp - held.time) / 1000);
    ball.vx = between(ball.vx * 0.4 + ((point.x - held.x) / dt) * 0.6, -MAX_SPEED, MAX_SPEED);
    ball.vy = between(ball.vy * 0.4 + ((point.y - held.y) / dt) * 0.6, -MAX_SPEED, MAX_SPEED);
    ball.x = between(point.x, ball.r, width - ball.r);
    ball.y = between(point.y, ball.r, floor());
    held = {id: held.id, ...point, time: e.timeStamp};
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== held?.id) return;
    // Held still before letting go: drop it instead of throwing it
    if (e.timeStamp - held.time > 80) ball.vx = ball.vy = 0;
    held = null;
    const point = pointOf(e);
    const isTap = grab && e.timeStamp - grab.time < 300 && Math.hypot(point.x - grab.x, point.y - grab.y) < 8;
    if (isTap && e.type === 'pointerup') splash(point);
    else onPlay();
  };
  // `click` and not `pointerdown`, so scrolling the page across the tank does nothing
  const onClick = (e: MouseEvent) => {
    // The click that ends a grab was already handled in onUp
    if (e.detail !== 0 && grab) {
      grab = null;
      return;
    }
    if (e.detail !== 0 && onTurtle(pointOf(e))) {
      poke();
      return;
    }
    // Enter and Space arrive without a position
    splash(e.detail === 0 ? {x: random(0.2, 0.8) * width, y: height / 2} : pointOf(e));
  };
  // Only a finger on the ball stops the page from scrolling
  const onTouchStart = (e: TouchEvent) => {
    if (onBall(pointOf(e.touches[0])) && e.cancelable) e.preventDefault();
  };

  if (!calm) {
    front.addEventListener('pointerdown', onDown);
    front.addEventListener('pointermove', onMove);
    front.addEventListener('pointerup', onUp);
    front.addEventListener('pointercancel', onUp);
    front.addEventListener('touchstart', onTouchStart, {passive: false});
    button.addEventListener('click', onClick);
  }

  const resize = new ResizeObserver(() => {
    const before = width;
    width = front.clientWidth;
    height = front.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const oldScale = scale;
    scale = height / 240;
    // The moving layer is redrawn all the time, so on wide screens it gets fewer pixels
    const frontRatio = Math.min(ratio, Math.max(1, 1800 / width));
    back.width = Math.round(width * ratio);
    back.height = Math.round(height * ratio);
    front.width = Math.round(width * frontRatio);
    front.height = Math.round(height * frontRatio);
    ctx.setTransform(frontRatio, 0, 0, frontRatio, 0, 0);
    build(ratio);
    if (!before) {
      ball.x = width * 0.4;
      ball.y = floor();
    } else {
      ball.x = between((ball.x * width) / before, ball.r, width - ball.r);
    }
    if (!before || oldScale !== scale) stock(ratio);
    else {
      for (const fish of fishes) {
        fish.x *= width / before;
        newTarget(fish);
      }
    }
    draw();
    update();
  });
  resize.observe(front);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  seen.observe(front);

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    seen.disconnect();
    front.removeEventListener('pointerdown', onDown);
    front.removeEventListener('pointermove', onMove);
    front.removeEventListener('pointerup', onUp);
    front.removeEventListener('pointercancel', onUp);
    front.removeEventListener('touchstart', onTouchStart);
    button.removeEventListener('click', onClick);
  };
}
