// The team page's charts. SVG drawn at the card's real width, so the text stays readable on a
// phone: thin marks, hairline grid, a crosshair readout on lines and one on each column.
// With the chart focused, the arrow keys move the same readout.
import { html, useEffect, useRef, useState } from '../ui.js';
import { count, ticks } from './data.js';

const PAD = { top: 16, right: 52, bottom: 28, left: 44 };

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver !== 'function') return undefined;
    const watcher = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    watcher.observe(box);
    return () => watcher.disconnect();
  }, []);
  return [ref, width];
}

// Which point the readout is on: set by the pointer, or by the arrow keys.
function useReadout(size) {
  const [at, setAt] = useState(null);
  const keys = (e) => {
    if (!size) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const step = e.key === 'ArrowRight' ? 1 : -1;
      setAt((i) => (i == null ? size - 1 : Math.min(size - 1, Math.max(0, i + step))));
    } else if (e.key === 'Escape') {
      setAt(null);
    }
  };
  return { at, setAt, keys, focus: () => setAt((i) => i ?? (size ? size - 1 : null)), blur: () => setAt(null) };
}

function Tip({ x, y, width, title, rows }) {
  const left = x > width / 2;
  return html`<div class=${`tip${left ? ' is-left' : ''}`} style=${{ left: `${left ? x - 12 : x + 12}px`, top: `${y}px` }}>
    <p class="tip-title">${title}</p>
    ${rows.map((row) => html`<p class="tip-row" key=${row.label}>
      ${row.color && html`<i class="tip-key" style=${{ background: row.color }}></i>`}
      <strong>${row.value}</strong> <span>${row.label}</span>
    </p>`)}
  </div>`;
}

function Grid({ yTicks, sy, left, right, format }) {
  return yTicks.map((t) => html`<g key=${`y${t}`}>
    <line class=${t === 0 ? 'axis' : 'grid'} x1=${left} x2=${right} y1=${sy(t)} y2=${sy(t)} />
    <text class="tick" x=${left - 8} y=${sy(t)} dy="0.32em" text-anchor="end">${format(t)}</text>
  </g>`);
}

// series: [{ label, color, points: [{ x, y, note }] }], all on one x scale from `domain`.
// xTicks: [{ x, label }]. title(x) heads the readout; format(y) writes a value.
export function LineChart({ series, domain, xTicks, title, label, format = count, height = 220 }) {
  const [ref, width] = useWidth();
  const xs = [...new Set(series.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b);
  const readout = useReadout(xs.length);
  const plotW = Math.max(40, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const yTicks = ticks(Math.max(0, ...series.flatMap((s) => s.points.map((p) => p.y))));
  const top = yTicks[yTicks.length - 1];
  const sx = (x) => PAD.left + ((x - domain[0]) / ((domain[1] - domain[0]) || 1)) * plotW;
  const sy = (y) => PAD.top + plotH - (y / top) * plotH;
  const path = (points) => points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`).join(' ');
  const move = (e) => {
    const px = e.clientX - e.currentTarget.ownerSVGElement.getBoundingClientRect().left;
    let best = 0;
    xs.forEach((x, i) => { if (Math.abs(sx(x) - px) < Math.abs(sx(xs[best]) - px)) best = i; });
    if (xs.length) readout.setAt(best);
  };
  // End labels go on the last points, unless two would overlap: then the legend and readout carry them.
  const ends = series.filter((s) => s.points.length).map((s) => {
    const last = s.points[s.points.length - 1];
    return { ...s, last, cy: sy(last.y) };
  });
  ends.forEach((end, i) => { end.labelled = ends.slice(0, i).every((other) => Math.abs(other.cy - end.cy) >= 16); });
  const only = series.length === 1 && series[0].points.length > 1 ? series[0].points : null;
  const hoverX = readout.at == null ? null : xs[readout.at];

  return html`<div class="chart" ref=${ref} style=${{ height: `${height}px` }}>
    ${width > 0 && html`<svg width=${width} height=${height} role="img" aria-label=${label} tabIndex="0"
        onKeyDown=${readout.keys} onFocus=${readout.focus} onBlur=${readout.blur}>
      <${Grid} yTicks=${yTicks} sy=${sy} left=${PAD.left} right=${PAD.left + plotW} format=${format} />
      ${xTicks.map((t) => html`<text key=${`x${t.x}`} class="tick" x=${sx(t.x)} y=${height - 8} text-anchor="middle">${t.label}</text>`)}
      ${only && html`<path class="area" style=${{ fill: series[0].color }}
        d=${`${path(only)} L${sx(only[only.length - 1].x)} ${sy(0)} L${sx(only[0].x)} ${sy(0)} Z`} />`}
      ${series.map((s) => s.points.length > 1 && html`<path key=${s.label} class="line" d=${path(s.points)} style=${{ stroke: s.color }} />`)}
      ${hoverX != null && html`<line class="crosshair" x1=${sx(hoverX)} x2=${sx(hoverX)} y1=${PAD.top} y2=${PAD.top + plotH} />`}
      ${ends.map((end) => html`<g key=${`end${end.label}`}>
        <circle class="dot" cx=${sx(end.last.x)} cy=${end.cy} r="4" style=${{ fill: end.color }} />
        ${end.labelled && html`<text class="end-label" x=${sx(end.last.x) + 8} y=${end.cy} dy="0.32em">${format(end.last.y)}</text>`}
      </g>`)}
      ${hoverX != null && series.map((s) => {
        const p = s.points.find((q) => q.x === hoverX);
        return p && html`<circle key=${`on${s.label}`} class="dot" cx=${sx(p.x)} cy=${sy(p.y)} r="4" style=${{ fill: s.color }} />`;
      })}
      <rect class="hit" x=${PAD.left} y=${PAD.top} width=${plotW} height=${plotH}
        onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => readout.setAt(null)} />
    </svg>`}
    ${hoverX != null && width > 0 && html`<${Tip} x=${sx(hoverX)} y=${PAD.top} width=${width} title=${title(hoverX)}
      rows=${series.map((s) => [s, s.points.find((q) => q.x === hoverX)]).filter(([, p]) => p)
        .map(([s, p]) => ({ color: s.color, value: format(p.y), label: p.note ? `${s.label} · ${p.note}` : s.label }))} />`}
  </div>`;
}

// items: [{ key, label, value, tip, unit, future }]: one column each, in one color. A future
// item draws nothing and takes no readout. `right` lines the columns up with a LineChart above.
export function Columns({ items, color, label, height = 150, right = 8, labelWidth = 40, format = count }) {
  const [ref, width] = useWidth();
  const readout = useReadout(items.length);
  const pad = { ...PAD, top: 12, right };
  const plotW = Math.max(40, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const yTicks = ticks(Math.max(0, ...items.map((item) => item.value)));
  const top = yTicks[yTicks.length - 1];
  const band = plotW / Math.max(1, items.length);
  const barW = Math.max(2, Math.min(24, band - 2));      // never wider than 24px; 2px of air between
  const base = pad.top + plotH;
  const every = Math.max(1, Math.ceil(labelWidth / band));
  const column = (i, value) => {
    const h = (value / top) * plotH;
    if (!(h > 0)) return '';
    const x = pad.left + i * band + (band - barW) / 2;
    const y = base - h;
    const r = Math.min(4, barW / 2, h);                   // rounded at the top, square at the base
    return `M${x} ${base} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + barW - r} Q${x + barW} ${y} ${x + barW} ${y + r} V${base} Z`;
  };
  const at = readout.at != null && !items[readout.at].future ? readout.at : null;

  return html`<div class="chart" ref=${ref} style=${{ height: `${height}px` }}>
    ${width > 0 && html`<svg width=${width} height=${height} role="img" aria-label=${label} tabIndex="0"
        onKeyDown=${readout.keys} onFocus=${readout.focus} onBlur=${readout.blur} onPointerLeave=${() => readout.setAt(null)}>
      <${Grid} yTicks=${yTicks} sy=${(y) => base - (y / top) * plotH} left=${pad.left} right=${pad.left + plotW} format=${format} />
      ${items.map((item, i) => html`<g key=${item.key}>
        <path class=${`column${at === i ? ' is-on' : ''}`} d=${column(i, item.value)} style=${{ fill: color }} />
        ${i % every === 0 && html`<text class="tick" x=${pad.left + (i + 0.5) * band} y=${height - 8} text-anchor="middle">${item.label}</text>`}
        ${!item.future && html`<rect class="hit" x=${pad.left + i * band} y=${pad.top} width=${band} height=${plotH}
          onPointerEnter=${() => readout.setAt(i)} onPointerDown=${() => readout.setAt(i)} />`}
      </g>`)}
    </svg>`}
    ${at != null && width > 0 && html`<${Tip} x=${pad.left + (at + 0.5) * band} y=${pad.top} width=${width}
      title=${items[at].tip || items[at].label} rows=${[{ value: format(items[at].value), label: items[at].unit || '' }]} />`}
  </div>`;
}

// Bars with the value at each tip, for ordered steps or a ranked list. The values are
// always written out, so nothing depends on hovering.
export function HBars({ rows, color }) {
  const top = Math.max(1, ...rows.map((row) => row.value));
  return html`<ul class="hbars">${rows.map((row) => html`<li key=${row.label}>
    <span class="hbars-label">${row.label}</span>
    <span class="hbars-row">
      <span class="hbars-bar" style=${{ width: `calc((100% - 96px) * ${row.value / top})`, background: color }}></span>
      <span class="hbars-value">${row.text ?? count(row.value)}</span>
    </span>
  </li>`)}</ul>`;
}

// How much of the LLM budget is used. The fill turns gold from 50% and red from 80%, the
// levels of the team's warning emails; the card says the share in words beside it.
export function Meter({ used, total }) {
  const share = total ? Math.min(1, used / total) : 0;
  const level = share >= 0.8 ? 'high' : share >= 0.5 ? 'mid' : 'low';
  return html`<div class=${`meter meter--${level}`} role="img" aria-label=${`${Math.round(share * 100)}% of the LLM budget used`}>
    <span class="meter-fill" style=${{ width: `${share > 0 ? Math.max(1, share * 100) : 0}%` }}></span>
  </div>`;
}
