import { html, useCallback, useEffect, useRef, useState } from '../ui.js';
import { TIERS, money } from './tiers.js';
import { MOUSE } from '../lib/pointer.js';

const BRUSH = 24;            // brush radius, CSS px
const GRID_X = 24;
const GRID_Y = 12;
const DONE_AT = 0.6;         // share of the grid scratched before it reveals itself

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function paintFoil(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, cssVar('--foil-1', '#C9C2B8'));
  g.addColorStop(0.5, cssVar('--foil-2', '#F1ECE4'));
  g.addColorStop(1, cssVar('--foil-1', '#C9C2B8'));
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = cssVar('--foil-ink', '#6F655A');
  ctx.font = `600 ${Math.round(h * 0.15)}px ${cssVar('--font-display', 'system-ui')}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Scratch me 🐾', w / 2, h / 2);
}

// Marks the grid cells the brush passed over between points a and b.
function markCells(s, a, b) {
  const cw = s.w / GRID_X;
  const ch = s.h / GRID_Y;
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (BRUSH / 2)));
  for (let i = 0; i <= steps; i += 1) {
    const px = a.x + ((b.x - a.x) * i) / steps;
    const py = a.y + ((b.y - a.y) * i) / steps;
    const x0 = Math.max(0, Math.floor((px - BRUSH) / cw));
    const x1 = Math.min(GRID_X - 1, Math.floor((px + BRUSH) / cw));
    const y0 = Math.max(0, Math.floor((py - BRUSH) / ch));
    const y1 = Math.min(GRID_Y - 1, Math.floor((py + BRUSH) / ch));
    for (let cx = x0; cx <= x1; cx += 1) {
      for (let cy = y0; cy <= y1; cy += 1) {
        if (Math.hypot((cx + 0.5) * cw - px, (cy + 0.5) * ch - py) <= BRUSH) s.cells.add(cy * GRID_X + cx);
      }
    }
  }
}

export function ScratchTicket({ tier, amount, onRevealed, revealed: startRevealed = false }) {
  const canvasRef = useRef(null);
  const done = useRef(Boolean(startRevealed));
  const s = useRef({ ctx: null, w: 0, h: 0, down: false, last: null, cells: new Set(), moves: 0 });
  const [revealed, setRevealed] = useState(Boolean(startRevealed));
  const [canvasOk, setCanvasOk] = useState(true);
  const info = TIERS[tier];
  const label = info ? `${info.emoji} ${info.name}` : 'Your amount';

  const reveal = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setRevealed(true);
    if (onRevealed) onRevealed();
  }, [onRevealed]);

  useEffect(() => {
    if (revealed) return;
    const canvas = canvasRef.current;
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) { setCanvasOk(false); return; }
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.scale(dpr, dpr);
    Object.assign(s.current, { ctx, w: rect.width, h: rect.height, cells: new Set(), moves: 0 });
    paintFoil(ctx, rect.width, rect.height);
  }, [revealed]);

  function scratchTo(p) {
    const st = s.current;
    if (!st.ctx) return;
    const from = st.last || p;
    st.ctx.globalCompositeOperation = 'destination-out';
    st.ctx.lineWidth = BRUSH * 2;
    st.ctx.lineCap = 'round';
    st.ctx.lineJoin = 'round';
    st.ctx.beginPath();
    st.ctx.moveTo(from.x, from.y);
    st.ctx.lineTo(p.x + 0.01, p.y);
    st.ctx.stroke();
    markCells(st, from, p);
    st.last = p;
    st.moves += 1;
    if (st.moves % 4 === 0 && st.cells.size / (GRID_X * GRID_Y) >= DONE_AT) reveal();
  }

  const point = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e) => {
    e.preventDefault();
    s.current.down = true;
    s.current.last = null;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    scratchTo(point(e));
  };
  const onMove = (e) => {
    if (!s.current.down) return;
    e.preventDefault();
    scratchTo(point(e));
  };
  const onUp = () => {
    s.current.down = false;
    s.current.last = null;
  };

  return html`
    <div class="scratch">
      <div class=${`scratch__ticket tier-${tier || 'classic'} ${revealed ? 'is-revealed' : ''}`}>
        <div class="scratch__face" aria-hidden=${revealed ? 'false' : 'true'}>
          <p class="scratch__tier">${label}</p>
          <p class="scratch__amount">${money(amount)}</p>
          ${info ? html`<p class="scratch__line">${info.line}</p>` : null}
        </div>
        ${!revealed && canvasOk
          ? html`<canvas class="scratch__foil" ref=${canvasRef} aria-hidden="true"
              onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp}
              onPointerCancel=${onUp}></canvas>`
          : null}
        ${!revealed && !canvasOk ? html`<div class="scratch__cover" aria-hidden="true">🐾</div>` : null}
      </div>
      <p class="sr-only" aria-live="polite">${revealed ? `You got ${label}: ${money(amount)}` : ''}</p>
      ${revealed
        ? null
        : html`<button type="button" class="btn btn--ghost scratch__tap" onClick=${reveal}>${MOUSE ? 'Click' : 'Tap'} to reveal</button>`}
    </div>`;
}
