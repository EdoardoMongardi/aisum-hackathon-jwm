// A link as a QR code on a share picture. The squares come from uqr (a copy of Project Nayuki's
// QR Code generator, MIT), kept unchanged in ../vendor/uqr.js.
import { encode } from '../vendor/uqr.js';

// Rows of squares, true where a square is dark. Error correction M: a link stays a small code and
// still reads after a chat app squeezes the picture.
export function qrSquares(text) {
  return encode(text, { ecc: 'M', border: 0 }).data;
}

// Paints the code on paper in a size x size box at (x, y), with the quiet zone of 4 squares that
// scanners need. Squares are whole pixels, so the code stays sharp. Returns one square's side.
export function drawQr(ctx, text, x, y, size, { ink = '#1D1830', paper = '#FFFCF6' } = {}) {
  const rows = qrSquares(text);
  const cell = Math.max(1, Math.floor(size / (rows.length + 8)));
  const start = Math.floor((size - cell * (rows.length + 8)) / 2) + cell * 4;
  ctx.fillStyle = paper;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = ink;
  rows.forEach((row, r) => row.forEach((dark, c) => {
    if (dark) ctx.fillRect(x + start + c * cell, y + start + r * cell, cell, cell);
  }));
  return cell;
}
