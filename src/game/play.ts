import Phaser from 'phaser';
import { destinations } from '../site';
import { landscape, player } from './art';

const host = document.querySelector<HTMLElement>('#game')!;
const markers = Array.from(
  document.querySelectorAll<HTMLAnchorElement>('.marker'),
);
const sound = document.querySelector<HTMLButtonElement>('#sound')!;
let audio: AudioContext | undefined;
function beep(hz: number) {
  if (!audio || sound.getAttribute('aria-pressed') !== 'true') return;
  const tone = audio.createOscillator(),
    gain = audio.createGain();
  tone.type = 'square';
  tone.frequency.value = hz;
  gain.gain.setValueAtTime(0.035, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.13);
}
sound.onclick = () => {
  audio ??= new AudioContext();
  void audio.resume();
  sound.setAttribute(
    'aria-pressed',
    String(sound.getAttribute('aria-pressed') !== 'true'),
  );
  beep(660);
};

class Village extends Phaser.Scene {
  width = 0;
  floor = 0;
  x = 0;
  heightAboveGround = 0;
  velocity = 0;
  facing = 1;
  target: number | null = null;
  keys = new Set<string>();
  overlay!: Phaser.Textures.CanvasTexture;

  create() {
    const resize = () => {
      const aspect = host.clientWidth / host.clientHeight;
      const w = Math.round(
        Math.max(220, Math.min(420, 245 * aspect), 155 * aspect),
      );
      const h = Math.round(w / aspect);
      this.x = this.width ? (this.x * w) / this.width : w / 2;
      this.width = w;
      this.floor = Math.round(h * 0.79);
      this.target = null;
      this.scale.resize(w, h);
      this.children.removeAll(true);
      for (const key of ['terrain', 'sprites'])
        if (this.textures.exists(key)) this.textures.remove(key);
      const bg = this.textures.createCanvas('terrain', w, h)!;
      landscape(bg.context, w, h, this.floor);
      this.overlay = this.textures.createCanvas('sprites', w, h)!;
      this.add.image(0, 0, 'terrain').setOrigin(0);
      this.add.image(0, 0, 'sprites').setOrigin(0);
      host.parentElement!.style.setProperty(
        '--label',
        100 * (1 - (this.floor - 81) / h) + '%',
      );
    };
    resize();
    new ResizeObserver(resize).observe(host);
    host.onclick = (event) => {
      const rect = host.getBoundingClientRect();
      const x = ((event.clientX - rect.left) * this.width) / rect.width;
      const y = ((event.clientY - rect.top) * this.scale.height) / rect.height;
      const place = destinations.find(
        (d) =>
          Math.abs(d.x * this.width - x) < 30 &&
          y > this.floor - 63 &&
          y <= this.floor,
      );
      if (place) location.assign(place.href);
      else this.target = Phaser.Math.Clamp(x, 8, this.width - 8);
    };
    window.addEventListener('keydown', (e) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.code === 'Space' && e.target instanceof HTMLButtonElement)
      )
        return;
      if (
        !['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE'].includes(
          e.code,
        )
      )
        return;
      e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space' && !this.heightAboveGround) {
        this.velocity = 184;
        beep(440);
      }
      if (e.code === 'KeyE') {
        const place = destinations.find(
          (d) => Math.abs(d.x * this.width - this.x) < 19,
        );
        if (place) location.assign(place.href);
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  update(time: number, delta: number) {
    const dt = Math.min(delta, 50) / 1000;
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    if (left || right) this.target = null;
    const speed = dt * 84;
    const dx =
      this.target === null
        ? (Number(right) - Number(left)) * speed
        : Phaser.Math.Clamp(this.target - this.x, -speed, speed);
    this.x = Phaser.Math.Clamp(this.x + dx, 8, this.width - 8);
    if (dx) this.facing = Math.sign(dx);
    this.velocity -= 480 * dt;
    this.heightAboveGround = Math.max(
      0,
      this.heightAboveGround + this.velocity * dt,
    );
    if (!this.heightAboveGround) this.velocity = 0;
    const c = this.overlay.context;
    c.clearRect(0, 0, this.width, this.scale.height);
    c.fillStyle = '#26173488';
    c.fillRect(Math.round(this.x) - 8, this.floor, 16, 2);
    player(
      c,
      this.x,
      this.floor - this.heightAboveGround,
      this.facing,
      this.heightAboveGround ? 1 : dx ? Math.round(Math.sin(time / 60)) : 0,
    );
    destinations.forEach((place, i) => {
      const near = Math.abs(this.x - place.x * this.width) < 19;
      if (near && !markers[i].classList.contains('near')) beep(880);
      markers[i].classList.toggle('near', near);
    });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 24; i++) {
        c.fillStyle = Math.sin(time / 400 + i) > 0.2 ? '#ffeb89' : '#ffce7544';
        c.fillRect(
          Math.round(((i * 71) % this.width) + 4 * Math.sin(time / 900 + i)),
          this.floor -
            5 -
            Math.round(((i * 7) % 34) + 5 * Math.sin(time / 700 + i)),
          1,
          1,
        );
      }
    }
  }
}

new Phaser.Game({
  type: Phaser.CANVAS,
  parent: host,
  width: 420,
  height: 240,
  pixelArt: true,
  scene: Village,
  audio: { noAudio: true },
  banner: false,
  input: { keyboard: false, mouse: false, touch: false },
});
