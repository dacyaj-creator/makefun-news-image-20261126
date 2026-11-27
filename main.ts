// news-image-20261126: "The World in One Day" — FINAL version, Thursday 26 November 2026.
// Rebuilt with the complete day's news (the first version was built before the day
// ended; this one covers events reported through the end of 26 Nov everywhere).
// Node 22+ standard library only. Draws a 1024x1024 newspaper front page with a
// hand-written PNG encoder and a 5x7 bitmap font, then writes entry.png.
// No network, no randomness, no timestamps: two runs give byte-identical output.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------------------
// 5x7 bitmap font. Each glyph is 7 rows of 5 bits, '#' = on, '.' = off.
// Only the characters this page needs: A-Z, 0-9 and a small punctuation set.
// ---------------------------------------------------------------------------
const GLYPHS: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '..#..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '..#..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '%': ['##..#', '##.#.', '....#', '...#.', '..#..', '.#.#.', '#..##'],
  '+': ['.....', '..#..', '..#..', '.###.', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  $: ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.##.', '#....', '.###.'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '>': ['#....', '.#...', '..#..', '...#.', '..#..', '.#...', '#....'],
  '<': ['....#', '...#.', '..#..', '.#...', '..#..', '...#.', '....#'],
};

// ---------------------------------------------------------------------------
// Canvas: 1024x1024 RGB buffer with rectangle, line and text drawing.
// ---------------------------------------------------------------------------
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const INK: RGB = [17, 17, 17];
const PAPER: RGB = [253, 251, 244];
const NAVY: RGB = [18, 38, 66];
const RED: RGB = [178, 32, 44];
const BLUE: RGB = [28, 79, 138];
const GREY: RGB = [96, 96, 96];
const LIGHT: RGB = [238, 234, 222];
const WHITE: RGB = [255, 255, 255];

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, c);
  }
}

function hline(x: number, y: number, w: number, c: RGB): void {
  fillRect(x, y, w, 2, c);
}

// Draw one character at (x, y); returns the advance in pixels.
function drawChar(x: number, y: number, ch: string, s: number, c: RGB): number {
  const g = GLYPHS[ch] ?? GLYPHS['?'];
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === '#') fillRect(x + col * s, y + r * s, s, s, c);
    }
  }
  return 6 * s;
}

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(x: number, y: number, s: string, scale: number, c: RGB): number {
  let cx = x;
  for (const ch of s) cx += drawChar(cx, y, ch, scale, c);
  return cx;
}

function drawTextCentered(cx: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(cx - Math.floor(textWidth(s, scale) / 2), y, s, scale, c);
}

// Word-wrap: split on spaces, and split any single word longer than the limit.
function wrap(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(' ').filter((w) => w.length > 0);
    let line = '';
    for (const word of words) {
      let rest = word;
      while (rest.length > maxChars) {
        if (line.length > 0) {
          lines.push(line);
          line = '';
        }
        lines.push(rest.slice(0, maxChars));
        rest = rest.slice(maxChars);
      }
      if (line.length === 0) {
        line = rest;
      } else if (line.length + 1 + rest.length <= maxChars) {
        line += ' ' + rest;
      } else {
        lines.push(line);
        line = rest;
      }
    }
    if (line.length > 0) lines.push(line);
  }
  return lines;
}

function drawBlock(x: number, y: number, text: string, maxChars: number, scale: number, c: RGB, leading: number): number {
  const lines = wrap(text, maxChars);
  let yy = y;
  for (const ln of lines) {
    drawText(x, yy, ln, scale, c);
    yy += leading;
  }
  return yy;
}

// ---------------------------------------------------------------------------
// PNG encoder: 8-bit RGB, no interlace, filter 0 on every row. Deterministic.
// ---------------------------------------------------------------------------
function crc32(buf: Buffer): number {
  let table = (crc32 as unknown as { t?: Int32Array }).t;
  if (!table) {
    table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let v = n;
      for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
      table[n] = v;
    }
    (crc32 as unknown as { t: Int32Array }).t = table;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Page layout. All text is upper-case so the 5x7 font covers it.
// ---------------------------------------------------------------------------
fillRect(0, 0, W, H, PAPER);

// Masthead.
fillRect(0, 0, W, 104, NAVY);
drawText(24, 16, 'THE WORLD IN ONE DAY', 4, WHITE);
drawText(24, 66, 'THURSDAY 26 NOVEMBER 2026', 2, [255, 196, 66]);
// Small globe emblem at the right of the masthead.
{
  const cx = 948;
  const cy = 52;
  const r = 32;
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    setPixel(cx + Math.round(Math.cos(rad) * r), cy + Math.round(Math.sin(rad) * r), WHITE);
    setPixel(cx + Math.round(Math.cos(rad) * (r - 12)), cy + Math.round(Math.sin(rad) * (r - 12)), [255, 196, 66]);
  }
  hline(cx - r, cy, 2 * r, WHITE);
  for (let yy = cy - r; yy <= cy + r; yy++) setPixel(cx, yy, WHITE);
}
fillRect(0, 104, W, 6, RED);
drawTextCentered(512, 122, 'ONE DAY. ONE PICTURE. THE NEWS THAT MATTERED.', 2, GREY);

// Lead story (left) + tariff bar chart (right).
const LEAD_Y = 156;
drawText(24, LEAD_Y, 'LEAD STORY - TRADE', 2, RED);
drawText(24, LEAD_Y + 24, "TRUMP'S NEW TARIFFS", 3, INK);
drawText(24, LEAD_Y + 54, 'SHAKE WORLD TRADE', 3, INK);
drawBlock(
  24,
  LEAD_Y + 96,
  'WASHINGTON PROPOSES NEW TARIFFS ON 14 TRADING PARTNERS, INCLUDING CHINA, THE EU, INDIA, JAPAN AND SOUTH KOREA. CHINA FACES 20 PERCENT, INDIA 25 PERCENT IF NO DEAL. BRAZIL AND CHINA DENOUNCE THE PLAN AS MARKETS REBOUND. A HEARING IS SET FOR 25 JANUARY.',
  44,
  2,
  INK,
  17,
);
// Chart box.
fillRect(620, LEAD_Y - 6, 380, 196, LIGHT);
drawText(636, LEAD_Y + 6, 'TOP PROPOSED RATES, %', 2, NAVY);
const BARS: Array<[string, number]> = [
  ['CHINA', 20],
  ['INDIA', 25],
  ['VIETNAM', 35],
  ['JAPAN', 15],
  ['EU', 15],
  ['KOREA', 15],
];
{
  let by = LEAD_Y + 34;
  for (const [label, val] of BARS) {
    drawText(636, by, label, 2, INK);
    const bw = Math.round((val / 35) * 150);
    fillRect(760, by + 2, bw, 10, val >= 20 ? RED : BLUE);
    drawText(920, by, String(val), 2, INK);
    by += 24;
  }
  drawText(636, by + 2, 'RATES WITHOUT A DEAL; INDIA 17% AND VIETNAM 20% WITH ONE.', 1, GREY);
}
hline(24, 356, 976, INK);

// Six story columns, 3 + 3.
type Story = { kicker: string; head: string; body: string };
const STORIES: Story[] = [
  {
    kicker: 'UKRAINE',
    head: 'KYIV HIT AS UKRAINE STRIKES BACK',
    body: 'RUSSIAN BALLISTIC MISSILES HIT A KYIV SHOPPING CENTRE, WOUNDING SEVEN. DRONES KILLED TWO IN KHARKIV. UKRAINE SAYS ITS DRONES DAMAGED FIVE RUSSIAN WARPLANES AT THE SAVASLEYKA AIRBASE.',
  },
  {
    kicker: 'GAZA',
    head: 'NINE KILLED IN GAZA STRIKES',
    body: 'ISRAELI STRIKES OVERNIGHT KILLED AT LEAST NINE PALESTINIANS, INCLUDING HAMAS EDUCATION OFFICIAL KHALED ABU NADA, DESPITE THE CEASEFIRE. ISRAEL THREATENS TO DISPLACE ONE MILLION IN GAZA IF HAMAS WILL NOT DISARM.',
  },
  {
    kicker: 'NORTH KOREA',
    head: 'KIM ORDERS NUCLEAR BUILD-UP',
    body: 'KIM JONG UN CALLS WIDER DEPLOYMENT OF TACTICAL NUCLEAR WEAPONS AN URGENT TASK AND VOWS TO EXPAND NUCLEAR MATERIAL PRODUCTION.',
  },
  {
    kicker: 'MIDDLE EAST',
    head: 'HOUTHIS HIT JAZAN REFINERY',
    body: 'A HOUTHI PROJECTILE STRUCK A REFINERY AT SAUDI ARABIA\'S JAZAN PORT, KILLING ONE WORKER AND HALTING OPERATIONS. BRITAIN FREEZES HOUTHI ASSETS AND BANS TRAVEL FOR ITS LEADERS.',
  },
  {
    kicker: 'EUROPE',
    head: "DE COS TO LEAD EUROPE'S BANK",
    body: 'EUROZONE LEADERS PICK SPAIN\'S PABLO HERNANDEZ DE COS AS THE NEXT ECB PRESIDENT, THE FIRST SPANIARD IN THE JOB. HE TAKES OVER FROM LAGARDE ON 7 FEBRUARY AS SPAIN HEADS TO A SNAP VOTE.',
  },
  {
    kicker: 'AMERICAS',
    head: "MACY'S PARADE MOVED TO SATURDAY",
    body: 'THE 100TH MACY\'S THANKSGIVING DAY PARADE MOVES TO SATURDAY, THE FIRST WEATHER POSTPONEMENT IN ITS 100-YEAR HISTORY, AS A STORM BRINGS HIGH WINDS AND RAIN TO NEW YORK.',
  },
];
const COL_X = [24, 352, 680];
const COL_W = 320;
const ROW_Y = [376, 608];
for (let i = 0; i < STORIES.length; i++) {
  const s = STORIES[i];
  const x = COL_X[i % 3];
  const y = ROW_Y[Math.floor(i / 3)];
  drawText(x, y, s.kicker, 2, RED);
  hline(x, y + 20, COL_W, RED);
  const headLines = wrap(s.head, 26);
  let yy = y + 30;
  for (const ln of headLines) {
    drawText(x, yy, ln, 2, INK);
    yy += 17;
  }
  drawBlock(x, yy + 4, s.body, 26, 2, INK, 17);
}

// "Also on 26 November" bullets, two columns of three.
const ALSO_Y = 844;
hline(24, ALSO_Y - 8, 976, INK);
drawText(24, ALSO_Y + 6, 'ALSO ON 26 NOVEMBER', 2, RED);
const ALSO: string[] = [
  'FUEL TANKER FIRE NEAR CAIRO KILLS 31',
  'TWO ITALIANS KILLED IN KUWAIT STRIKE',
  'BOGOR GOLD MINE FLOOD KILLS 13',
  'GUINEA-BISSAU VOTE DELAYED TO 2028',
  'MYANMAR REJECTS ICJ GENOCIDE RULING',
  'FEDEX JET OVERRUNS RUNWAY IN MIAMI',
];
{
  let ay = ALSO_Y + 34;
  for (let i = 0; i < ALSO.length; i++) {
    const bx = i % 2 === 0 ? 24 : 512;
    if (i % 2 === 0 && i > 0) ay += 22;
    drawText(bx, ay, '> ' + ALSO[i], 2, INK);
  }
}

// Footer.
hline(24, 968, 976, INK);
drawText(24, 980, 'SOURCES: REUTERS, AP, AFP, AL JAZEERA, BBC, TBS NEWS, DAILY SUMMARY OF WORLD - ALL STORIES REPORTED 26 NOV 2026', 1, GREY);

// Write the image.
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePng());
