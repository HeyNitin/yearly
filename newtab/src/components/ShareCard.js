/**
 * ShareCard.js
 * The Share button: today's view of the year as a square picture, or as a short
 * video on a day with a celebration. It is drawn here in the browser. Nothing is
 * sent anywhere: the person saves, copies or shares it. Festivals and special
 * days are named on it, tasks never are. Birthdays and anniversaries get their
 * own picture.
 */

import { getDateInfo } from '../utils/dateUtils.js';
import { effectsFor, hideEffects } from '../dates/effects.js';

const SITE = 'https://yearly.heynitin.com';
const VIDEO_SECONDS = 6;
const APPS = {
  whatsapp: { label: 'WhatsApp', url: (text) => `https://wa.me/?text=${text}` },
  linkedin: { label: 'LinkedIn', url: (text) => `https://www.linkedin.com/feed/?shareActive=true&text=${text}` },
  instagram: { label: 'Instagram', url: () => 'https://www.instagram.com/', save: true }
};
const videoType = () => ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm']
  .find((type) => globalThis.MediaRecorder?.isTypeSupported(type));

const SIZE = 1200;

export class ShareCard {
  constructor(newYear, celebration) {
    this.newYear = newYear;
    this.celebration = celebration;
    this.panel = null;
    this.button = document.getElementById('share-btn');
    this.button.addEventListener('click', () => this.open());
    this.button.hidden = false;
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });
  }

  // The pictures to offer today: one, unless there is also a birthday or an
  // anniversary
  cards() {
    const info = this.celebration?.info;
    const cards = (info?.cards || []).map(({ id, greeting, events }) =>
      ({ id, greeting, effects: info.confetti ? effectsFor(events) : [] }));
    return cards.length ? cards : [{ id: 'day', greeting: '', effects: [] }];
  }

  // Puts one of them on show
  select(card) {
    this.card = card;
    this.scenes = card.effects.map(({ scene, narrow }) => ({ draw: scene(), narrow }));
    this.canvas.replaceWith(this.canvas = this.draw(card.greeting));
    this.canvas.className = 'share-preview';
    this.panel.querySelector('#share-video').hidden = !this.scenes.length || !videoType();
    this.panel.querySelectorAll('[data-card]').forEach((tab) =>
      tab.setAttribute('aria-pressed', String(tab.dataset.card === card.id)));
    this.say('');
  }

  async open() {
    if (this.panel) return;
    await document.fonts.ready;
    const cards = this.cards();
    const label = ({ id }) => ({ day: 'Today', birthday: 'Birthday', anniversary: 'Anniversary' })[id];

    const panel = document.createElement('div');
    panel.id = 'share-panel';
    panel.innerHTML = `
      <div class="share-box" role="dialog" aria-modal="true" aria-label="Share">
        <div class="share-head"><h2>Share</h2><button type="button" class="share-close" aria-label="Close">×</button></div>
        <div class="share-tabs" role="group" aria-label="Which picture"${cards.length > 1 ? '' : ' hidden'}>
          ${cards.map((card) => `<button type="button" data-card="${card.id}">${label(card)}</button>`).join('')}
        </div>
        <canvas></canvas>
        <div class="share-actions">
          <button type="button" id="share-system">Share…</button>
          ${Object.entries(APPS).map(([id, { label }]) => `<button type="button" data-app="${id}">${label}</button>`).join('')}
          <button type="button" id="share-copy">Copy picture</button>
          <button type="button" id="share-download">Download picture</button>
          <button type="button" id="share-video">Download video</button>
        </div>
        <p class="share-note" role="status"></p>
      </div>`;
    document.body.append(panel);
    this.panel = panel;
    hideEffects();

    const find = (selector) => panel.querySelector(selector);
    this.note = find('.share-note');
    this.canvas = panel.querySelector('canvas');
    panel.querySelectorAll('[data-card]').forEach((tab) =>
      tab.addEventListener('click', () => this.select(cards.find(({ id }) => id === tab.dataset.card))));
    find('.share-close').addEventListener('click', () => this.close());
    panel.addEventListener('click', (e) => e.target === panel && this.close());
    find('#share-download').addEventListener('click', () => this.download());
    find('#share-copy').addEventListener('click', async () => this.say(await this.copy()
      ? 'Picture copied. Paste it where you like.' : 'Copying was blocked. Use Download picture.'));
    panel.querySelectorAll('[data-app]').forEach((button) =>
      button.addEventListener('click', () => this.send(button.dataset.app)));

    // The system's own share sheet, where the browser can hand it a picture
    const probe = new File([''], 'yearly.png', { type: 'image/png' });
    find('#share-system').hidden = !navigator.canShare?.({ files: [probe] });
    find('#share-system').addEventListener('click', () => this.system());
    find('#share-video').addEventListener('click', () => this.record());

    this.select(cards[0]);

    // The animation plays in the preview too
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let shown = null;
      let start = 0;
      const frame = (time) => {
        if (this.panel !== panel) return;
        if (shown !== this.card) [shown, start] = [this.card, performance.now()];
        if (this.scenes.length) this.paint(this.canvas, this.card.greeting, Math.max(0, time - start) / 1000 + 3);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
    find('.share-close').focus();
  }

  close() {
    this.panel?.remove();
    this.panel = null;
  }

  say(text) {
    if (this.note) this.note.textContent = text;
  }

  fileName(extension) {
    const which = this.card.id === 'day' ? '' : `-${this.card.id}`;
    return `yearly-${new Date().toLocaleDateString('en-CA')}${which}.${extension}`;
  }

  picture() {
    return new Promise((done) => this.canvas.toBlob(done, 'image/png'));
  }

  save(blob, name) {
    const link = document.createElement('a');
    link.download = name;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  async download() {
    this.save(await this.picture(), this.fileName('png'));
    this.say('Saved to your downloads.');
  }

  async copy() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': this.picture() })]);
      return true;
    } catch {
      return false;
    }
  }

  // No website can attach a picture to these for you, so it is copied (or
  // saved) first and their page is opened
  async send(id) {
    const { label, url, save } = APPS[id];
    const copied = !save && await this.copy();
    if (!copied) await this.download();
    const keys = /Mac/.test(navigator.platform) ? '⌘V' : 'Ctrl+V';
    this.say(copied ? `Picture copied. Paste it into ${label} with ${keys}.` : `Picture saved. Add it to your ${label} post.`);
    const text = encodeURIComponent(`My year, one day at a time. ${SITE}/?utm_source=share-${id}`);
    window.open(url(text), '_blank', 'noopener');
  }

  async system() {
    const file = new File([await this.picture()], this.fileName('png'), { type: 'image/png' });
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name !== 'AbortError') this.say('Sharing did not work here. Use Copy or Download.');
    }
  }

  // Records the card with its animation
  async record() {
    const type = videoType();
    const button = this.panel.querySelector('#share-video');
    const { greeting } = this.card;
    const canvas = this.draw(greeting);
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 6000000 });
    const parts = [];
    recorder.addEventListener('dataavailable', (e) => e.data.size && parts.push(e.data));
    const stopped = new Promise((done) => recorder.addEventListener('stop', done));
    // Changing picture half way would change the video
    const locked = [button, ...this.panel.querySelectorAll('[data-card]')];
    locked.forEach((node) => { node.disabled = true; });
    this.say(`Making a ${VIDEO_SECONDS} second video. Keep this tab open.`);
    this.paint(canvas, greeting, 0);
    recorder.start();
    const start = performance.now();
    await new Promise((done) => {
      const frame = (time) => {
        const seconds = Math.max(0, time - start) / 1000;
        this.paint(canvas, greeting, seconds);
        if (seconds < VIDEO_SECONDS) requestAnimationFrame(frame);
        else done();
      };
      requestAnimationFrame(frame);
    });
    recorder.stop();
    await stopped;
    locked.forEach((node) => { node.disabled = false; });
    this.save(new Blob(parts, { type }), this.fileName(type.startsWith('video/mp4') ? 'mp4' : 'webm'));
    this.say('Video saved to your downloads.');
  }

  draw(greeting = '') {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    this.paint(canvas, greeting, 3);
    return canvas;
  }

  // One frame, `seconds` into the animation
  paint(canvas, greeting, seconds) {
    const now = new Date();
    const { year, dayOfYear, totalDays, yearProgress } = getDateInfo(now);

    // Colours and font follow the current theme
    const styles = getComputedStyle(document.documentElement);
    const color = (name) => styles.getPropertyValue(name).trim();
    const font = (weight, size) => `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;

    const ctx = canvas.getContext('2d');
    // On a celebration the ring is smaller, to leave the animation room
    const party = this.scenes?.length > 0;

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

    if (greeting) write(greeting, party ? 225 : 222, 600, 40, color('--text-primary'));
    write(now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
      95, 300, 56, color('--text-primary'));
    write(`${yearProgress.toFixed(2)}% of ${year} completed`, 165, 400, 34, color('--text-secondary'));

    // One spoke per day
    const centre = { x: SIZE / 2, y: party ? 560 : 660 };
    const size = party ? 0.7 : greeting ? 0.94 : 1;
    for (let day = 1; day <= totalDays; day++) {
      const angle = ((day - 1) / totalDays) * 2 * Math.PI - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(centre.x + 270 * size * Math.cos(angle), centre.y + 270 * size * Math.sin(angle));
      ctx.lineTo(centre.x + 410 * size * Math.cos(angle), centre.y + 410 * size * Math.sin(angle));
      ctx.lineWidth = day === dayOfYear ? 6 : 2.5;
      ctx.strokeStyle = color(day <= dayOfYear ? '--circle-filled' : '--circle-empty');
      ctx.stroke();
    }

    write(String(year), centre.y - 10, 200, 130, color('--text-primary'));
    write(`Day ${dayOfYear} of ${totalDays}`, centre.y + 85, 400, 30, color('--text-secondary'));

    // The animation, drawn smaller from the foot of the picture
    this.scenes?.forEach(({ draw, narrow }) => {
      const width = narrow ? 700 : SIZE;
      const shrink = 0.65;
      ctx.save();
      ctx.translate((SIZE - width * shrink) / 2, 1125 - SIZE * shrink);
      ctx.scale(shrink, shrink);
      draw(ctx, seconds, width, SIZE);
      ctx.restore();
    });

    // Your word for the year, unless you hid it
    const word = this.newYear?.word;
    if (word?.year === year && word.text && !this.newYear.hidden) {
      write(`My word for ${year}: ${word.text}`, 1100, 500, 34, color('--text-primary'));
    }
    write('Yearly · yearly.heynitin.com', 1160, 400, 24, color('--text-secondary'));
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
