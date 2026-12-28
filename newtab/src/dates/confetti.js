/**
 * confetti.js
 * A few seconds of confetti over the page. Skipped for people who ask their
 * system to reduce motion.
 */

const COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7ff', '#2f80ed', '#af52de', '#ff2d92'];
const DURATION = 4500;
let falling = false;

export const throwConfetti = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (falling) return;
  falling = true;

  const canvas = document.createElement('canvas');
  canvas.id = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  const width = window.innerWidth;
  const height = window.innerHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);

  // Two bursts from the bottom corners, the rest falling from the top
  const pieces = Array.from({ length: 240 }, (_, i) => {
    const burst = i % 3;
    return {
      x: burst === 0 ? Math.random() * width : burst === 1 ? 0 : width,
      y: burst === 0 ? -Math.random() * height * 0.6 : height,
      vx: burst === 0 ? Math.random() * 2 - 1 : (burst === 1 ? 1 : -1) * (2 + Math.random() * width / 130),
      vy: burst === 0 ? 2 + Math.random() * 3 : -(8 + Math.random() * height / 60),
      size: 6 + Math.random() * 7,
      turn: Math.random() * Math.PI,
      spin: Math.random() * 0.3 - 0.15,
      color: COLORS[i % COLORS.length]
    };
  });

  let start = null;
  let last = null;
  const frame = (time) => {
    start ??= time;
    const step = Math.min((time - (last ?? time)) / 16.7, 3);
    last = time;
    const age = time - start;
    if (age > DURATION) {
      canvas.remove();
      falling = false;
      return;
    }

    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = Math.min(1, (DURATION - age) / 1000);
    pieces.forEach((p) => {
      p.vx *= 0.99 ** step;
      p.vy = Math.min(p.vy + 0.22 * step, 4);
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.turn += p.spin * step;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.turn);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, (p.size / 2) * Math.abs(Math.cos(p.turn * 2)) + 1);
      ctx.restore();
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};
