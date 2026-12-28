/**
 * ShareCard.js
 * Downloads today's view of the year as a square image. It is drawn here in the
 * browser, and leaves out your own dates so nothing private gets shared.
 */

import { getDateInfo } from '../utils/dateUtils.js';

const SIZE = 1200;

export class ShareCard {
  constructor(newYear) {
    this.newYear = newYear;
    this.button = document.getElementById('share-btn');
    this.button.addEventListener('click', () => this.download());
    this.button.hidden = false;
  }

  async download() {
    await document.fonts.ready;
    const link = document.createElement('a');
    link.download = `yearly-${new Date().toLocaleDateString('en-CA')}.png`;
    link.href = this.draw().toDataURL('image/png');
    link.click();
  }

  draw() {
    const now = new Date();
    const { year, dayOfYear, totalDays, yearProgress } = getDateInfo(now);

    // Colours and font follow the current theme
    const styles = getComputedStyle(document.documentElement);
    const color = (name) => styles.getPropertyValue(name).trim();
    const font = (weight, size) => `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;

    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = color('--bg-color');
    ctx.fillRect(0, 0, SIZE, SIZE);
    this.paintGradient(ctx, color('--bg-gradient'));

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const write = (text, y, weight, size, fill) => {
      ctx.font = font(weight, size);
      ctx.fillStyle = fill;
      ctx.fillText(text, SIZE / 2, y, SIZE - 120);
    };

    write(now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
      95, 300, 56, color('--text-primary'));
    write(`${yearProgress.toFixed(2)}% of ${year} completed`, 165, 400, 34, color('--text-secondary'));

    // One spoke per day
    const centre = { x: SIZE / 2, y: 640 };
    for (let day = 1; day <= totalDays; day++) {
      const angle = ((day - 1) / totalDays) * 2 * Math.PI - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(centre.x + 270 * Math.cos(angle), centre.y + 270 * Math.sin(angle));
      ctx.lineTo(centre.x + 410 * Math.cos(angle), centre.y + 410 * Math.sin(angle));
      ctx.lineWidth = day === dayOfYear ? 6 : 2.5;
      ctx.strokeStyle = color(day <= dayOfYear ? '--circle-filled' : '--circle-empty');
      ctx.stroke();
    }

    write(String(year), centre.y - 10, 200, 130, color('--text-primary'));
    write(`Day ${dayOfYear} of ${totalDays}`, centre.y + 85, 400, 30, color('--text-secondary'));

    // Your word for the year, unless you hid it
    const word = this.newYear?.word;
    if (word?.year === year && word.text && !this.newYear.hidden) {
      write(`My word for ${year}: ${word.text}`, 1100, 500, 34, color('--text-primary'));
    }
    write('Yearly · heynitin.github.io/yearly', 1160, 400, 24, color('--text-secondary'));

    return canvas;
  }

  // Themes use simple CSS gradients; read the colours out and repaint them
  paintGradient(ctx, css) {
    const colors = css.match(/#[0-9a-f]{3,8}/gi);
    if (!colors || colors.length < 2) return;

    const gradient = css.startsWith('radial')
      ? ctx.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE * 0.7)
      : ctx.createLinearGradient(0, 0, SIZE, SIZE);
    colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }
}
