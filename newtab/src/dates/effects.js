/**
 * effects.js
 * What plays on a festival. Lohri, Makar Sankranti and Pongal have their own
 * animation; every other celebration is confetti. Skipped for people who ask
 * their system to reduce motion.
 */

import { throwConfetti } from './confetti.js';

const KITE_COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00a6ff', '#af52de', '#ff2d92'];
const playing = new Set();

// A full-screen canvas for a few seconds, fading in and out
function play(name, duration, draw) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || playing.has(name)) return;
  playing.add(name);
  const canvas = document.createElement('canvas');
  canvas.id = `effect-${name}`;
  canvas.className = 'effect';
  canvas.setAttribute('aria-hidden', 'true');
  const width = window.innerWidth;
  const height = window.innerHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);

  let start = null;
  const frame = (time) => {
    start ??= time;
    const age = time - start;
    if (age > duration) {
      canvas.remove();
      playing.delete(name);
      return;
    }
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = Math.max(0, Math.min(1, age / 400, (duration - age) / 1200));
    draw(ctx, age / 1000, width, height, duration / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const shape = (ctx, color, points) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fill();
};

// Kites climb from below, each swaying on its own string
function kites() {
  const flock = Array.from({ length: 9 }, (_, i) => ({
    at: (i + 0.5) / 9 + (Math.random() - 0.5) * 0.08,
    top: 0.08 + Math.random() * 0.45,
    size: 26 + Math.random() * 30,
    delay: Math.random() * 1.6,
    phase: Math.random() * 6,
    color: KITE_COLORS[i % KITE_COLORS.length],
    other: KITE_COLORS[(i + 3) % KITE_COLORS.length]
  }));
  return (ctx, t, width, height) => {
    flock.forEach((k) => {
      const rise = Math.min(1, Math.max(0, (t - k.delay) / 3));
      const eased = 1 - (1 - rise) ** 3;
      const x = k.at * width + Math.sin(t * 1.3 + k.phase) * 30;
      const y = height + k.size * 3 - eased * (height * (1 - k.top) + k.size * 3) + Math.sin(t * 2.1 + k.phase) * 10;
      const lean = Math.sin(t * 1.3 + k.phase + 1.4) * 0.22;
      const s = k.size;

      // The string runs down to someone out of sight
      ctx.strokeStyle = 'rgba(128, 128, 128, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (width / 2 - x) * 0.1, (y + height) / 2 + 60, x + (width / 2 - x) * 0.35, height + 20);
      ctx.stroke();

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lean);
      shape(ctx, k.color, [[0, -s], [s * 0.8, 0], [0, s]]);
      shape(ctx, k.other, [[0, -s], [-s * 0.8, 0], [0, s]]);
      shape(ctx, k.color, [[0, s * 0.85], [s * 0.34, s * 1.4], [-s * 0.34, s * 1.4]]);
      ctx.strokeStyle = 'rgba(60, 40, 20, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(0, s);
      ctx.moveTo(-s * 0.8, 0);
      ctx.quadraticCurveTo(0, -s * 0.75, s * 0.8, 0);
      ctx.stroke();
      ctx.restore();
    });
  };
}

const flame = (ctx, x, y, w, h, sway, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w, y - h * 0.45, x - w * 0.2 + sway, y - h * 0.55, x + sway, y - h);
  ctx.bezierCurveTo(x + w * 0.2 + sway, y - h * 0.55, x + w, y - h * 0.45, x + w, y);
  ctx.quadraticCurveTo(x, y + w * 0.45, x - w, y);
  ctx.fill();
};

// A bonfire at the foot of the page, throwing sparks
function bonfire() {
  const sparks = Array.from({ length: 90 }, () => ({
    x: Math.random() - 0.5, speed: 90 + Math.random() * 180, delay: Math.random() * 2.4,
    size: 1 + Math.random() * 2.6, phase: Math.random() * 6
  }));
  return (ctx, t, width, height) => {
    const unit = Math.min(width, height) / 800;
    const cx = width / 2;
    const base = height - 40 * unit;

    const glow = ctx.createRadialGradient(cx, base, 0, cx, base, 520 * unit);
    glow.addColorStop(0, `rgba(255, 140, 20, ${0.38 + Math.sin(t * 9) * 0.04})`);
    glow.addColorStop(1, 'rgba(255, 90, 0, 0)');
    ctx.fillStyle = glow;
    // Past the edges, so the share picture, which draws this smaller, has no box
    ctx.fillRect(-width, 0, width * 3, height * 2);

    // Back to front, each layer smaller and brighter
    [['#d9360b', 1], ['#ff7a00', 0.72], ['#ffb300', 0.5], ['#ffe47a', 0.28]].forEach(([color, scale], layer) => {
      [-70, 0, 70].forEach((offset, i) => {
        const flicker = 1 + Math.sin(t * (9 + layer * 2) + i * 2.1) * 0.13 + Math.sin(t * 17 + i + layer) * 0.07;
        flame(ctx, cx + offset * unit * scale, base, 62 * unit * scale,
          (i === 1 ? 300 : 200) * unit * scale * flicker, Math.sin(t * 6 + i * 3 + layer) * 24 * unit * scale, color);
      });
    });

    ctx.fillStyle = '#6b3b1c';
    [-0.32, 0.32].forEach((turn) => {
      ctx.save();
      ctx.translate(cx, base + 6 * unit);
      ctx.rotate(turn);
      ctx.beginPath();
      ctx.roundRect(-130 * unit, -14 * unit, 260 * unit, 28 * unit, 14 * unit);
      ctx.fill();
      ctx.restore();
    });

    sparks.forEach((s) => {
      const age = (t - s.delay + 2.4) % 2.4;
      ctx.fillStyle = `rgba(255, ${170 + Math.round(60 * Math.sin(s.phase))}, 40, ${1 - age / 2.4})`;
      ctx.beginPath();
      ctx.arc(cx + s.x * 220 * unit + Math.sin(t * 3 + s.phase) * 26 * unit,
        base - 90 * unit - age * s.speed * unit, s.size, 0, Math.PI * 2);
      ctx.fill();
    });
  };
}

// A clay pot of milk boiling over, between two stalks of sugarcane
function pongal() {
  const froth = Array.from({ length: 46 }, (_, i) => ({
    x: (i / 45 - 0.5) * 2, size: 8 + Math.random() * 12, phase: Math.random() * 6
  }));
  return (ctx, t, width, height) => {
    const unit = Math.min(width, height) / 800;
    // To one side, so it can share a day with the kites
    const cx = width > 700 ? width * 0.8 : width / 2;
    const base = height - 30 * unit;
    ctx.save();
    ctx.translate(cx, base);
    ctx.scale(unit, unit);

    [-170, 170].forEach((x) => {
      const lean = x < 0 ? -0.08 : 0.08;
      ctx.save();
      ctx.translate(x, 0);
      ctx.rotate(lean);
      ctx.fillStyle = '#7a3f6b';
      ctx.fillRect(-9, -330, 18, 330);
      ctx.fillStyle = '#e8c1d8';
      for (let y = -300; y < 0; y += 52) ctx.fillRect(-9, y, 18, 4);
      ctx.fillStyle = '#3fa34d';
      [-1, 1].forEach((side) => [0, 1].forEach((n) => {
        ctx.beginPath();
        ctx.moveTo(0, -320 + n * 20);
        ctx.quadraticCurveTo(side * (60 + n * 25), -420 + n * 50, side * (95 + n * 20) + Math.sin(t * 2 + n) * 6, -340 + n * 70);
        ctx.quadraticCurveTo(side * 50, -385 + n * 45, 0, -305 + n * 20);
        ctx.fill();
      }));
      ctx.restore();
    });

    ctx.fillStyle = '#b5562b';
    ctx.beginPath();
    ctx.ellipse(0, -95, 118, 95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-72, -205, 144, 45);
    ctx.fillStyle = '#8f3f1d';
    ctx.beginPath();
    ctx.roundRect(-86, -222, 172, 24, 10);
    ctx.fill();
    // Painted bands
    ctx.strokeStyle = '#fff2d8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-108, -130);
    ctx.quadraticCurveTo(0, -108, 108, -130);
    ctx.stroke();
    ctx.fillStyle = '#ffc93c';
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(i * 23, -90 - Math.abs(i) * 3, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // The milk rises, then spills down the sides
    const boil = Math.min(1, t / 2.5);
    ctx.fillStyle = '#fffaf0';
    ctx.strokeStyle = 'rgba(160, 130, 90, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -218, 82, 10 + boil * 30, 0, 0, Math.PI * 2);
    ctx.fill();
    froth.forEach((f) => {
      const spill = Math.max(0, Math.abs(f.x) - 0.6) * 150 * Math.max(0, Math.min(1, (t - 2) / 2));
      ctx.beginPath();
      ctx.arc(f.x * 84, -222 - boil * (1 - f.x * f.x) * 38 + spill + Math.sin(t * 7 + f.phase) * 4,
        f.size * boil, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    ctx.strokeStyle = 'rgba(190, 190, 190, 0.7)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    [-45, 0, 45].forEach((x, i) => {
      const lift = (t * 45 + i * 40) % 110;
      ctx.beginPath();
      ctx.moveTo(x, -290 - lift);
      ctx.bezierCurveTo(x - 22, -315 - lift, x + 22, -335 - lift, x, -365 - lift);
      ctx.stroke();
    });
    ctx.restore();
  };
}

// Confetti that keeps falling, for the share picture
function fallingPieces() {
  const pieces = Array.from({ length: 130 }, (_, i) => ({
    x: Math.random(), y: Math.random(), speed: 0.08 + Math.random() * 0.14,
    size: 10 + Math.random() * 10, phase: Math.random() * 6, color: KITE_COLORS[i % KITE_COLORS.length]
  }));
  return (ctx, t, width, height) => pieces.forEach((p) => {
    ctx.save();
    ctx.translate(p.x * width + Math.sin(t * 2 + p.phase) * 14, ((p.y + t * p.speed) % 1) * height);
    ctx.rotate(p.phase + t * 2);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  });
}

const onPage = (name, scene) => () => play(name, 8000, scene());
const FESTIVALS = {
  Lohri: { icon: '🔥', scene: bonfire, run: onPage('bonfire', bonfire) },
  'Makar Sankranti': { icon: '🪁', scene: kites, run: onPage('kites', kites) },
  Pongal: { icon: '🌾', scene: pongal, run: onPage('pongal', pongal), narrow: true }
};
const CONFETTI = { icon: '🎉', scene: fallingPieces, run: throwConfetti };

// Your own days get confetti even if they share a festival's name
const effectOf = (event) => (event.kind === 'festival' && FESTIVALS[event.id]) || CONFETTI;

export const effectsFor = (events) => [...new Set(events.map(effectOf))];
export const celebrate = (events) => effectsFor(events).forEach((effect) => effect.run());
