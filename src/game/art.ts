import { destinations } from '../site';

type Context = CanvasRenderingContext2D;
const ink = '#241c39',
  wood = '#66334a',
  light = '#ffcb68',
  cream = '#fff2a1';
function brush(c: Context) {
  return (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
}

// Draw in world pixels. A fixed seed keeps the scenery stable on resize.
export function landscape(c: Context, w: number, h: number, floor: number) {
  let seed = 21;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const r = brush(c);
  const horizon = Math.round(floor * 0.72),
    sun = horizon - 20;
  const sky = c.createLinearGradient(0, 0, 0, horizon);
  ['#514584', '#995c9c', '#ec8294', '#ffab79', '#ffdc87'].forEach((col, i) =>
    sky.addColorStop(i / 4, col),
  );
  c.fillStyle = sky;
  c.fillRect(0, 0, w, horizon);
  for (let i = 0; i < w / 6; i++) {
    const x = rand() * w,
      y = rand() * horizon * 0.55;
    r(x, y, 1, 1, '#ffe9c9');
    if (i % 9 === 0) {
      r(x - 1, y, 3, 1, cream);
      r(x, y - 1, 1, 3, cream);
    }
  }
  for (let i = 0; i < 18; i++) {
    const x = rand() * w,
      y = rand() * horizon * 0.8 + 8;
    const col = y < horizon * 0.5 ? '#ce79a2' : '#ffaf8a';
    for (let j = 0; j < 7; j++) {
      const tall = 2 + Math.floor(rand() * 7);
      r(x + j * 5, y - tall, 7 + rand() * 12, tall, col);
    }
    r(x - 5, y, 44, 2, '#ffb48e');
    r(x + 8, y + 4, 18, 1, '#ffcc93');
  }
  for (let size = 32; size >= 24; size -= 4) {
    for (let y = -size; y <= size; y++) {
      const dx = Math.round(Math.sqrt(size * size - y * y));
      r(w / 2 - dx, sun + y, dx * 2, 1, size === 24 ? cream : '#ffda8044');
    }
  }
  for (let i = 0; i < 6; i++)
    r(w / 2 - 29 + rand() * 30, sun + 4 + i * 3, rand() * 37, 1, '#ffb879');
  function pine(x: number, y: number, size: number, color: string) {
    r(x - 1, y - size, 2, size, color);
    for (let i = 2; i < size * 0.9; i += 2) {
      const d = Math.floor(i * 0.25 * (0.72 + (i % 10) / 26));
      r(x - d, y - size + i, 2 * d + 1, 2, color);
      if (d > 3) r(x - d - 1, y - size + i + 2, 2 * d + 3, 1, color);
    }
  }
  for (const [layer, col] of ['#d57288', '#995988', '#644477'].entries()) {
    for (let x = 0; x < w; x++) {
      const hill = Math.abs(x - w / 2) / w;
      const y =
        horizon -
        9 +
        layer * 6 -
        hill * 53 +
        7 * Math.sin(x / 17 + layer * 4) +
        3 * Math.sin(x / 6) +
        rand() * 2;
      r(x, y, 1, horizon - y + 1, col);
      if (layer === 2 && x % 3 === 0) pine(x, y + 3, 4 + rand() * 10, col);
    }
  }
  const water = c.createLinearGradient(0, horizon, 0, floor);
  water.addColorStop(0, '#ffad84');
  water.addColorStop(1, '#915e9c');
  c.fillStyle = water;
  c.fillRect(0, horizon, w, floor - horizon);
  for (let i = 0; i < w; i++) {
    const x = rand() * w,
      y = horizon + rand() * (floor - horizon);
    r(x, y, rand() * 11, 1, '#ffd3a361');
    if (i % 4 === 0)
      r(w / 2 + (rand() - 0.5) * 36 - 6, y, rand() * 14, 1, '#ffe699');
  }
  for (let x = 0; x < w; x += 4) {
    const edge = Math.abs(x / w - 0.5) * 2;
    pine(x, floor + 4, rand() * 15 + edge ** 2 * 88, '#473361');
    if (edge > 0.72)
      pine(x, floor + 8, rand() * 50 + edge ** 5 * 91, '#2c244a');
  }
  // Timber fence
  for (const dy of [7, 13]) {
    r(0, floor - dy, w, 3, ink);
    r(0, floor - dy, w, 1, '#b45d55');
  }
  for (let x = 2; x < w; x += 19) {
    r(x, floor - 16, 4, 16, ink);
    r(x, floor - 16, 4, 2, '#dd8057');
    r(x, floor - 14, 2, 12, wood);
  }
  destinations.forEach((place) => {
    c.save();
    c.translate(Math.round(w * place.x), floor);
    building(c, place.building);
    c.restore();
  });
  // Grassy ledge, rock strata and flowers
  r(0, floor, w, h - floor, ink);
  for (let i = 0; i < w * 2; i++) {
    const x = rand() * w,
      y = floor + 5 + rand() * (h - floor);
    r(
      x,
      y,
      3 + rand() * 9,
      2 + rand() * 5,
      y < floor + 15 ? '#66364b' : '#33223f',
    );
  }
  r(0, floor, w, 6, '#a24e50');
  r(0, floor, w, 3, '#f49150');
  r(0, floor, w, 1, '#ffda78');
  for (let i = 0; i < w; i++) {
    const x = rand() * w;
    r(x, floor + 3, 2 + rand() * 3, rand() * 6, '#ba5550');
    r(x, floor + 1, rand() * 5, 1, '#ffc460');
    if (
      Math.abs(x - w / 2) < 20 ||
      destinations.some((p) => Math.abs(p.x * w - x) < 16)
    )
      continue;
    const height = rand() * 7;
    r(x, floor - height, 2, height, i % 2 ? '#864455' : '#d96546');
    if (i % 4 === 0) r(x, floor - height - 1, 2, 2, i % 8 ? cream : '#ff9562');
  }
}

function building(c: Context, kind: string) {
  const r = brush(c);
  function windowAt(x: number, y: number, width: number, height: number) {
    r(x - 2, y - 2, width + 4, height + 5, ink);
    r(x, y, width, height, light);
    r(x, y, width, 3, '#ff9145');
    r(x, y + height - 4, width, 4, cream);
    r(x + Math.floor(width / 2), y, 1, height, wood);
    r(x, y + 5, width, 1, wood);
    r(x - 3, y + height + 1, width + 6, 1, '#dd7857');
  }
  if (kind === 'bookshop') {
    // Bookshop, chimney and tiled roof
    r(-28, -37, 56, 37, ink);
    for (let y = -34; y < -2; y += 4) r(-26, y, 52, 3, '#ae5247');
    r(-22, -59, 9, 26, ink);
    r(-20, -57, 5, 21, '#934050');
    r(-24, -61, 13, 5, ink);
    r(-22, -60, 9, 2, '#eb7450');
    for (let i = 0; i < 10; i++) {
      const d = 19 + i * 2,
        y = -58 + i * 3;
      r(-d, y, d * 2, 6, ink);
      r(-d + 2, y + 2, d * 2 - 4, 2, '#bb4141');
      for (let x = -d + 3; x < d - 4; x += 6)
        r(x, y + 1, 4, 2, (x + i) % 3 ? '#ed6540' : '#ff9350');
    }
    r(-22, -59, 44, 2, '#ffaf5d');
    // Open book emblem
    r(-12, -52, 24, 17, ink);
    r(-10, -50, 20, 13, wood);
    for (const s of [-1, 1]) {
      for (let i = 1; i <= 8; i++)
        r(i * s, -47 - Math.floor(i / 4), 1, 8, cream);
      r(s * 5, -47, 2, 1, '#f09b56');
    }
    windowAt(-23, -22, 13, 15);
    windowAt(10, -22, 13, 15);
    for (const x of [-23, 10]) {
      for (let i = 0; i < 6; i++)
        r(
          x + i * 2,
          -11 - (i % 3),
          2,
          4 + (i % 3),
          [wood, '#387071', '#ba4749'][i % 3],
        );
    }
    for (let i = 0; i < 12; i++) {
      const x = -30 + i * 5;
      r(x, -28, 5, 6, i % 2 ? '#fff0ab' : '#eb5040');
      r(x + 1, -22, 3, 2, i % 2 ? '#ffc775' : '#ad343e');
    }
  } else {
    // Copper telescope above the observatory dome
    for (let i = 0; i < 26; i++) {
      const d = Math.round(Math.sqrt(26 ** 2 - (26 - i) ** 2));
      r(-d, -58 + i, d * 2, 1, ink);
      if (d > 2) r(-d + 2, -58 + i, d * 2 - 4, 1, '#40718b');
      if (d > 4) r(-d + 3, -58 + i, Math.max(1, d * 0.4), 1, '#69b0b1');
      r(d * 0.46, -58 + i, d * 0.5, 1, '#3c4468');
      if (d > 4) r(-d * 0.35, -58 + i, 2, 1, ink);
    }
    for (let i = 0; i < 22; i++) {
      const x = 4 + i,
        y = -50 - Math.round(i * 0.56);
      const rim = i > 16;
      r(x, y - (rim ? 3 : 0), 2, rim ? 15 : 10, ink);
      if (i !== 17 && i !== 21) {
        r(x, y + (rim ? -1 : 2), 1, rim ? 11 : 6, rim ? '#ed9149' : '#976053');
        r(x, y + (rim ? -1 : 2), 1, 2, light);
      }
    }
    r(-26, -34, 52, 34, ink);
    r(-24, -31, 48, 29, '#905065');
    for (let i = 0; i < 45; i++)
      r(((i * 13) % 44) - 23, -30 + ((i * 7) % 27), 4, 2, '#743e58');
    r(-30, -36, 60, 8, ink);
    r(-29, -35, 58, 2, '#70b5b4');
    r(-28, -33, 56, 3, '#386387');
    windowAt(-20, -22, 9, 14);
    windowAt(11, -22, 9, 14);
    for (const x of [-26, 23]) r(x, -28, 3, 27, '#423452');
  }
  r(-8, -22, 16, 22, ink);
  r(-6, -20, 12, 19, wood);
  windowAt(-4, -18, 8, 8);
  r(3, -7, 2, 2, light);
  r(-10, -2, 20, 2, '#dc895c');
}

const sprite = [
  '    kkkkkk    ',
  '   kooooookk  ',
  '  kooyyooork  ',
  '  koooooorrk  ',
  ' krokkkkkkkkk ',
  ' krksswwwwwk  ',
  ' krkswwkwkwk  ',
  '  kksswwwwwk  ',
  '   krrrrrrk   ',
  '  kroyyyook   ',
  '  kkkbbwbkkk  ',
  '  kwkbbwbkwk  ',
  '  kkkbbbbkkk  ',
  '    kkkkkk    ',
];
const palette: Record<string, string> = {
  k: '#17172e',
  o: '#ff743c',
  r: '#bd3043',
  y: '#ffcb54',
  w: '#fff4ce',
  s: '#efa575',
  b: '#395584',
};
export function player(
  c: Context,
  x: number,
  y: number,
  facing: number,
  step: number,
) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(facing, 1);
  const r = brush(c);
  r(-11, -9 + step, 8, 3, ink);
  r(-10, -9 + step, 7, 2, '#fd4f35');
  sprite.forEach((row, j) =>
    [...row].forEach((p, i) => {
      if (p !== ' ') r(i - 7, j - 16 + Math.abs(step), 1, 1, palette[p]);
    }),
  );
  r(-3 - step, -2, 3, 2, ink);
  r(1 + step, -2, 3, 2, ink);
  c.restore();
}
