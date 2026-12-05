// A small QR code maker for the toolbar's QR code button: byte mode, level M, versions 1 to 14 (up to 331 bytes), no library.
// Follows ISO/IEC 18004.
//
// Derived in part from the QR Code generator library by Project Nayuki (MIT License),
// https://www.nayuki.io/page/qr-code-generator-library : the module count, the Reed-Solomon
// divisor and remainder, the format and version bits, the padding bytes and the error correction
// tables follow that project's TypeScript version. See THIRD_PARTY_NOTICES.

// Per version 1..14, level M: error correction codewords per block and number of blocks.
const ECC_PER_BLOCK = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24];
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9];
export const MAX_VERSION = ECC_PER_BLOCK.length;
/** Shown instead of the QR code when the link does not fit. */
export const QR_TOO_LONG = 'This link is too long for a QR code. Use Embed link or copy it.';

// Data and function modules together: every module of the version that is not a codeword bit.
const rawModules = (ver: number) => {
  let result = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const align = Math.floor(ver / 7) + 2;
    result -= (25 * align - 10) * align - 55;
    if (ver >= 7) result -= 36;
  }
  return result;
};
const dataCodewords = (ver: number) =>
  Math.floor(rawModules(ver) / 8) - (ECC_PER_BLOCK[ver - 1] ?? 0) * (BLOCKS[ver - 1] ?? 0);

// Reed-Solomon over GF(256), polynomial 0x11D.
const gfMul = (x: number, y: number) => {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
};
const divisor = (degree: number) => {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMul(result[j] ?? 0, root);
      if (j + 1 < degree) result[j] = (result[j] ?? 0) ^ (result[j + 1] ?? 0);
    }
    root = gfMul(root, 0x02);
  }
  return result;
};
const remainder = (data: number[], div: number[]) => {
  const result = new Array<number>(div.length).fill(0);
  for (const b of data) {
    const factor = b ^ (result.shift() ?? 0);
    result.push(0);
    div.forEach((coef, i) => (result[i] = (result[i] ?? 0) ^ gfMul(coef, factor)));
  }
  return result;
};

// The finished code: size × size modules, true = dark.
export const makeQr = (text: string): boolean[][] => {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 1;
  const bitsNeeded = (v: number) => 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
  while (ver <= MAX_VERSION && bitsNeeded(ver) > dataCodewords(ver) * 8) ver++;
  if (ver > MAX_VERSION) throw new Error('Link too long for the QR code');

  // Data bits: mode 0100 (bytes), the length, the bytes, a terminator, padding.
  const bits: number[] = [];
  const put = (value: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  put(0b0100, 4);
  put(bytes.length, ver < 10 ? 8 : 16);
  bytes.forEach((b) => put(b, 8));
  const capacity = dataCodewords(ver) * 8;
  put(0, Math.min(4, capacity - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  // Blocks with their error correction, interleaved.
  const numBlocks = BLOCKS[ver - 1] ?? 1;
  const eccLen = ECC_PER_BLOCK[ver - 1] ?? 10;
  const total = Math.floor(rawModules(ver) / 8);
  const shortBlocks = numBlocks - (total % numBlocks);
  const shortLen = Math.floor(total / numBlocks) - eccLen;
  const div = divisor(eccLen);
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const part = data.slice(k, k + shortLen + (i < shortBlocks ? 0 : 1));
    k += part.length;
    const ecc = remainder(part, div);
    if (i < shortBlocks) part.push(0);
    blocks.push([...part, ...ecc]);
  }
  const all: number[] = [];
  for (let i = 0; i < (blocks[0]?.length ?? 0); i++)
    blocks.forEach((block, j) => {
      if (i !== shortLen || j >= shortBlocks) all.push(block[i] ?? 0);
    });

  // The grid: function patterns first.
  const size = ver * 4 + 17;
  const dark = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const set = (x: number, y: number, v: boolean) => {
    const row = dark[y];
    const frow = fn[y];
    if (row && frow) {
      row[x] = v;
      frow[x] = true;
    }
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, dist !== 2 && dist !== 4);
      }
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);
  const align: number[] = [];
  if (ver > 1) {
    const n = Math.floor(ver / 7) + 2;
    const step = Math.ceil((size - 13) / (n - 1) / 2) * 2;
    for (let i = 0, pos = size - 7; i < n - 1; i++, pos -= step) align.unshift(pos);
    align.unshift(6);
  }
  align.forEach((ax, i) =>
    align.forEach((ay, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    })
  );
  // Version information (versions 7 and up).
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const v = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = ((v >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, bit);
      set(b, a, bit);
    }
  }
  // Format information (level M = 00, mask chosen below) is drawn per mask; reserve its modules now.
  const drawFormat = (mask: number) => {
    const d = (0b00 << 3) | mask;
    let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const f = ((d << 10) | rem) ^ 0x5412;
    const bit = (i: number) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  drawFormat(0);

  // Codeword bits in the zigzag, then the best of the 8 masks.
  const cells: [number, number][] = [];
  const stream: boolean[] = [];
  all.forEach((cw) => {
    for (let i = 7; i >= 0; i--) stream.push(((cw >>> i) & 1) === 1);
  });
  let idx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!fn[y]?.[x] && idx < stream.length) {
          const row = dark[y];
          if (row) row[x] = stream[idx] ?? false;
          idx++;
          cells.push([x, y]);
        } else if (!fn[y]?.[x]) cells.push([x, y]);
      }
  }
  const masks: ((x: number, y: number) => boolean)[] = [
    (x, y) => (x + y) % 2 === 0,
    (_x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
  ];
  const apply = (mask: number) =>
    cells.forEach(([x, y]) => {
      const row = dark[y];
      if (row && masks[mask]?.(x, y)) row[x] = !row[x];
    });
  let best = 0;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    apply(m);
    drawFormat(m);
    const s = penalty(dark);
    if (s < bestScore) {
      best = m;
      bestScore = s;
    }
    apply(m);
  }
  apply(best);
  drawFormat(best);
  return dark;
};

// The standard penalty score, so the mask with the fewest hard-to-read patterns wins.
const penalty = (g: boolean[][]) => {
  const n = g.length;
  const at = (x: number, y: number) => g[y]?.[x] === true;
  let score = 0;
  const line = (get: (i: number) => boolean) => {
    let run = 1;
    for (let i = 1; i < n; i++) {
      if (get(i) === get(i - 1)) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else run = 1;
    }
    // Finder-like 1:1:3:1:1 with 4 light modules beside it.
    for (let i = 0; i + 11 <= n; i++) {
      const w = Array.from({ length: 11 }, (_, k) => get(i + k));
      const a = [true, false, true, true, true, false, true, false, false, false, false];
      const b = [false, false, false, false, true, false, true, true, true, false, true];
      if (w.every((v, k) => v === a[k])) score += 40;
      if (w.every((v, k) => v === b[k])) score += 40;
    }
  };
  for (let y = 0; y < n; y++) line((i) => at(i, y));
  for (let x = 0; x < n; x++) line((i) => at(x, i));
  for (let y = 0; y < n - 1; y++)
    for (let x = 0; x < n - 1; x++) {
      const c = at(x, y);
      if (c === at(x + 1, y) && c === at(x, y + 1) && c === at(x + 1, y + 1)) score += 3;
    }
  let on = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (at(x, y)) on++;
  score += Math.floor(Math.abs((on * 20) / (n * n) - 10) - 0.0001) * 10;
  return score;
};

// The code as an SVG path (one square per dark module, a 4-module quiet zone around it).
export const qrPath = (grid: boolean[][], quiet = 4) => {
  const parts: string[] = [];
  grid.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on) parts.push(`M${x + quiet},${y + quiet}h1v1h-1z`);
    })
  );
  return { d: parts.join(''), size: grid.length + quiet * 2 };
};
