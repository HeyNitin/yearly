/**
 * Stage.js
 * A clear sheet over the whole screen for loose paper and sparks: the whirl of
 * slips when the app opens, and the burst when a slip lands. It only draws
 * while something is moving.
 */

const GOLD = ['#f0b445', '#ffc93c', '#e9a93a'];
const TAU = Math.PI * 2;
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

export class Stage {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'stage';
    this.canvas.setAttribute('aria-hidden', 'true');
    document.body.append(this.canvas);
    this.pen = this.canvas.getContext('2d');
    this.things = [];
    this.frame = this.frame.bind(this);
  }

  // thing(now, pen) draws itself and returns false once it is finished
  add(...things) {
    this.things.push(...things);
    if (this.running) return;
    this.running = true;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = innerWidth * ratio;
    this.canvas.height = innerHeight * ratio;
    this.ratio = ratio;
    requestAnimationFrame(this.frame);
  }

  clear() {
    this.things = [];
  }

  frame(now) {
    const { pen, ratio } = this;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, innerWidth, innerHeight);
    this.things = this.things.filter((thing) => thing(now, pen));
    pen.globalAlpha = 1;
    this.running = this.things.length > 0;
    if (this.running) requestAnimationFrame(this.frame);
  }

  // Sparks thrown up and out, then pulled down
  burst({ x, y }, color, count = 26) {
    const from = performance.now();
    this.add(...Array.from({ length: count }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
      const speed = 140 + Math.random() * 260;
      const size = 3 + Math.random() * 4.5;
      const life = 650 + Math.random() * 500;
      const fill = i % 3 ? GOLD[i % GOLD.length] : color;
      return (now, pen) => {
        const t = (now - from) / 1000;
        const left = 1 - (now - from) / life;
        if (left <= 0) return false;
        pen.globalAlpha = Math.min(1, left * 1.6);
        star(pen, x + Math.cos(angle) * speed * t, y + Math.sin(angle) * speed * t + 420 * t * t, size * (0.5 + left / 2), t * 6 + i, fill);
        return true;
      };
    }));
  }

  /**
   * Slips and sparks spin down a funnel and into the jar.
   * slips: [{ color, rest: {x, y, turn} }], on screen. landed(i) is called as
   * each one reaches its place.
   */
  whirl({ mouth, scale, slips, duration, landed }) {
    const from = performance.now();
    const high = Math.min(mouth.y + 40, 430);
    const wide = innerWidth * 0.62;
    // The funnel: wide at the top, as narrow as the jar at the bottom
    const onFunnel = (t, start, turns) => {
      const angle = start + turns * TAU * (t * t * 0.55 + t * 0.45);
      const radius = mix(wide, 8 * scale, ease(Math.min(1, t * 1.05)));
      return {
        x: mouth.x + Math.cos(angle) * radius,
        y: mouth.y - high * (1 - t) ** 1.25 + Math.sin(angle) * radius * 0.26,
        near: (Math.sin(angle) + 1) / 2
      };
    };

    const each = slips.length ? Math.min(90, (duration * 0.42) / slips.length) : 0;
    const spin = duration * 0.46;
    const fall = duration * 0.12;
    this.add(...slips.map(({ color, rest }, i) => {
      const begin = from + i * each;
      const start = (i * 2.4) % TAU;
      return (now, pen) => {
        const t = (now - begin) / spin;
        if (t < 0) return true;
        if (t < 1) {
          const { x, y, near } = onFunnel(t, start, 1.7);
          pen.globalAlpha = Math.min(1, t * 6);
          paper(pen, x, y, scale * mix(0.75, 1.35, near) * mix(1.15, 0.85, t), t * 9 + i, Math.cos(t * 16 + i), color);
          return true;
        }
        const down = (now - begin - spin) / fall;
        if (down < 1) {
          pen.globalAlpha = 1;
          paper(pen, mix(mouth.x, rest.x, ease(down)), mix(mouth.y, rest.y, down * down), scale * 0.95, mix(3, (rest.turn * Math.PI) / 180, down), 1, color);
          return true;
        }
        landed(i);
        return false;
      };
    }));

    // Sparks fill it out, so even an empty jar gets its moment
    this.add(...Array.from({ length: 46 }, (_, i) => {
      const begin = from + Math.random() * duration * 0.45;
      const start = Math.random() * TAU;
      const turns = 1.3 + Math.random() * 1.2;
      const size = 2 + Math.random() * 3.4;
      return (now, pen) => {
        const t = (now - begin) / (duration * 0.52);
        if (t < 0) return true;
        if (t >= 1) return false;
        const { x, y, near } = onFunnel(t, start, turns);
        pen.globalAlpha = Math.min(1, t * 5) * (0.45 + near * 0.55);
        star(pen, x, y, size * (0.7 + near * 0.7), t * 8 + i, GOLD[i % GOLD.length]);
        return true;
      };
    }));
  }
}

// A folded slip, like the ones in the jar. flip from -1 to 1 turns it over.
function paper(pen, x, y, scale, turn, flip, color) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.scale(scale, scale * (Math.abs(flip) * 0.75 + 0.25));
  pen.fillStyle = color;
  pen.beginPath();
  pen.roundRect(-18, -10, 36, 20, 2.5);
  pen.fill();
  pen.fillStyle = flip > 0 ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.12)';
  pen.fillRect(-18, -10, 36, 9);
  pen.restore();
}

function star(pen, x, y, size, turn, color) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.fillStyle = color;
  pen.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const reach = i % 2 ? size * 0.42 : size * 1.5;
    pen.lineTo(Math.cos((i * Math.PI) / 4) * reach, Math.sin((i * Math.PI) / 4) * reach);
  }
  pen.fill();
  pen.restore();
}
