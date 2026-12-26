import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '..', 'public', 'icons');
mkdirSync(outDir, { recursive: true });

// 16x16 pixel art emblem: ember sword over a crimson gothic shield on obsidian
const PALETTE = {
  '.': [11, 9, 12, 255],       // obsidian bg
  'a': [24, 18, 22, 255],      // subtle border stone
  'b': [140, 106, 61, 255],    // tarnished bronze
  'B': [205, 162, 92, 255],    // bright bronze highlight
  'r': [122, 24, 24, 255],     // deep crimson
  'R': [186, 38, 38, 255],     // crimson shield fill
  'h': [224, 62, 54, 255],     // shield highlight
  's': [148, 152, 164, 255],   // steel shadow
  'S': [218, 222, 232, 255],   // steel bright
  'w': [248, 244, 232, 255],   // white glint
  'o': [222, 104, 34, 255],    // ember orange
  'y': [255, 198, 72, 255],    // flame gold
  'k': [64, 44, 28, 255],      // hilt grip
};

const SPRITE = [
  '................',
  '..bbbbbbbbbbbb..',
  '.bBrrrrrrrrrrBb.',
  '.brRhhRwSshRrrb.',
  '.brRhRSwwSsRrrb.',
  '.brRRSswSsoRrrb.',
  '.brRRSsSsyoRrrb.',
  '.brRRoSsyoRRrrb.',
  '..brRoBSBoRrrb..',
  '..brbBkkBbrrrb..',
  '...brrbbbrrrb...',
  '...brrokkorrb...',
  '....brrBBrrb....',
  '.....brrrrb.....',
  '......bBBb......',
  '.......bb.......',
];

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function writePng(filePath, size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const spriteSize = 16;

  // Render crisp centered nearest-neighbor emblem with subtle obsidian border
  const innerSize = Math.floor(size * 0.82);
  const offset = Math.floor((size - innerSize) / 2);

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      let color = PALETTE['.'];

      // Subtle frame near outer edge
      const border = Math.max(2, Math.floor(size * 0.04));
      if (
        x >= border &&
        x < size - border &&
        y >= border &&
        y < size - border &&
        (x < border + 2 || x >= size - border - 2 || y < border + 2 || y >= size - border - 2)
      ) {
        color = PALETTE['a'];
      }

      if (x >= offset && x < offset + innerSize && y >= offset && y < offset + innerSize) {
        const sx = Math.min(spriteSize - 1, Math.floor(((x - offset) / innerSize) * spriteSize));
        const sy = Math.min(spriteSize - 1, Math.floor(((y - offset) / innerSize) * spriteSize));
        const ch = SPRITE[sy][sx];
        if (ch !== '.') {
          color = PALETTE[ch] ?? PALETTE['.'];
        }
      }

      raw[px] = color[0];
      raw[px + 1] = color[1];
      raw[px + 2] = color[2];
      raw[px + 3] = color[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);

  writeFileSync(filePath, png);
  console.log(`Generated ${filePath} (${size}x${size})`);
}

writePng(join(outDir, 'icon-192.png'), 192);
writePng(join(outDir, 'icon-512.png'), 512);
writePng(join(outDir, 'apple-touch-icon.png'), 180);
