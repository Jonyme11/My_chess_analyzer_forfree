import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Function to encode RGBA buffer to valid PNG
function createPNG(width, height, getPixel) {
  const rowSize = 1 + width * 4; // 1 filter byte + RGBA per pixel
  const buffer = Buffer.alloc(rowSize * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowSize;
    buffer[rowOffset] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = getPixel(x, y, width, height);
      const pxOffset = rowOffset + 1 + x * 4;
      buffer[pxOffset] = r;
      buffer[pxOffset + 1] = g;
      buffer[pxOffset + 2] = b;
      buffer[pxOffset + 3] = a;
    }
  }

  const deflated = zlib.deflateSync(buffer, { level: 9 });

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // color type RGBA
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace

  const ihdrChunk = createChunk('IHDR', ihdrData);
  const idatChunk = createChunk('IDAT', deflated);
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function createChunk(type, data) {
  const len = data.length;
  const chunk = Buffer.alloc(8 + len + 4);
  chunk.writeUInt32BE(len, 0);
  chunk.write(type, 4, 4, 'ascii');
  data.copy(chunk, 8);

  const crc = crc32(chunk.subarray(4, 8 + len));
  chunk.writeUInt32BE(crc, 8 + len);
  return chunk;
}

// CRC32 table & calculation
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function drawIconPixel(x, y, w, h, isMaskable) {
  const nx = (x / w) * 2 - 1;
  const ny = (y / h) * 2 - 1;
  const dist = Math.sqrt(nx * nx + ny * ny);

  // Background dark slate gradient
  let r = Math.round(15 + (1 - ny) * 10);
  let g = Math.round(23 + (1 - ny) * 12);
  let b = Math.round(42 + (1 - ny) * 15);
  let a = 255;

  const scale = isMaskable ? 0.72 : 0.88;
  const cx = -0.05 * scale;
  const cy = -0.05 * scale;
  const lensRadius = 0.55 * scale;
  const lensDist = Math.sqrt((nx - cx) * (nx - cx) + (ny - cy) * (ny - cy));

  // Lens ring
  if (lensDist >= lensRadius - 0.05 * scale && lensDist <= lensRadius + 0.05 * scale) {
    // Emerald green ring
    r = 16;
    g = 185;
    b = 129;
  } else if (lensDist < lensRadius - 0.05 * scale) {
    // Inside lens
    r = Math.round(20 + 15 * (1 - lensDist));
    g = Math.round(35 + 20 * (1 - lensDist));
    b = Math.round(60 + 35 * (1 - lensDist));

    // Simple knight silhouette centered
    const kx = nx - cx;
    const ky = ny - cy;
    // Knight head & chest check
    if (ky >= -0.25 * scale && ky <= 0.3 * scale && Math.abs(kx) <= 0.22 * scale) {
      if ((kx < 0.15 * scale && ky < 0.1 * scale) || (ky >= 0.1 * scale && Math.abs(kx) <= 0.25 * scale)) {
        r = 240;
        g = 244;
        b = 248;
      }
    }
  }

  // Handle of magnifying lens
  const hx = nx - 0.35 * scale;
  const hy = ny - 0.35 * scale;
  const handleDist = Math.abs(hx - hy) / Math.SQRT2;
  const handleLen = (hx + hy) / Math.SQRT2;
  if (handleDist < 0.05 * scale && handleLen > 0.15 * scale && handleLen < 0.55 * scale) {
    r = 5;
    g = 150;
    b = 105;
  }

  return [r, g, b, a];
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

// Generate apple-touch-icon.png (180x180)
const appleIcon = createPNG(180, 180, (x, y, w, h) => drawIconPixel(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), appleIcon);

// Generate pwa-192x192.png
const pwa192 = createPNG(192, 192, (x, y, w, h) => drawIconPixel(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), pwa192);

// Generate pwa-512x512.png
const pwa512 = createPNG(512, 512, (x, y, w, h) => drawIconPixel(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), pwa512);

// Generate pwa-maskable-512x512.png (with safe margin)
const pwaMaskable = createPNG(512, 512, (x, y, w, h) => drawIconPixel(x, y, w, h, true));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), pwaMaskable);

console.log('Successfully generated all PWA icons: 180x180, 192x192, 512x512, maskable 512x512');
