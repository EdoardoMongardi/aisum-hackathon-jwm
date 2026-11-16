// /team, the team's stats page: the score, sign-ins over the window, how far people get,
// campfires and the LLM budget. The server lets only team accounts read the numbers.
// Refreshes every minute while the page is open.
import { html, render, useEffect, useState } from '../ui.js';
import { authState, onAuth, signIn, signOut } from '../auth.js';
import { api } from '../api.js';
import { formatDay, todayISO } from '../lib/dates.js';
import { Columns, HBars, LineChart, Meter } from './charts.js';
import {
  STEPS, burnPerDay, count, daysLeft, money, monthDay, perDay, percent, runsOutAt, windowDays,
} from './data.js';

const REFRESH_MS = 60000;
const SIGNED = 'var(--viz-1)';
const JOINED = 'var(--viz-2)';
const at = (time, options) => new Date(time).toLocaleString('en-US', options);

function Notice() {
  // Required notice next to the sign-in button: do not remove (AGENTS.md hard rule 5).
  return html`<p class="team-notice">Built for AISUM Hackathon 2026. Signing in creates an account in a
    Google Cloud project AISUM operates. Your searches are sent to AISUM's services to produce results and
    are logged there against this app, not against your account. The team that built this app can see the
    email you sign in with. <a href="https://aisum-hackathon.web.app/privacy">Privacy notice</a></p>`;
}

function SignIn({ error }) {
  const [problem, setProblem] = useState(null);
  const go = () => signIn().catch((e) => setProblem(e.message));   // first thing in the tap
  return html`<section class="card narrow">
    <h1>Corgift · Team stats</h1>
    <p>For the Corgift team. Sign in with your team Google account.</p>
    <button class="team-btn" onClick=${go}>Sign in with Google</button>
    ${(problem || error) && html`<p class="error">${problem || error}</p>`}
    <${Notice} />
  </section>`;
}

function useStats() {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      setState((s) => ({ ...s, loading: true }));
      api.get('/api/team/stats').then(
        (data) => alive && setState({ data, error: null, loading: false }),
        (error) => alive && setState((s) => ({ ...s, error, loading: false })));
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    document.addEventListener('visibilitychange', load);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);
  return state;
}

function Tile({ label, value, note, wide = false }) {
  return html`<section class=${wide ? 'card tile tile--wide' : 'card tile'}>
    <p class="label">${label}</p><p class="tile-value">${value}</p>${note && html`<p class="muted">${note}</p>`}
  </section>`;
}

function Hero({ main, signins, teamAccounts }) {
  const latest = main[main.length - 1] || { total: 0, added: 0 };
  const week = main.slice(-7).reduce((sum, day) => sum + day.added, 0);
  return html`<section class="card">
    <p class="label">${signins.available ? 'Sign-ins that count (our estimate)' : "Sign-ins we've seen (our estimate)"}</p>
    <p class="hero-value">${count(latest.total)}</p>
    <p class="delta">+${count(latest.added)} today · +${count(week)} in the last 7 days</p>
    <p class="muted">${signins.available
      ? `Google accounts outside the team that signed in during the window. ${teamAccounts} team accounts are left out. AISUM's official count can differ.`
      : `${signins.problem} Until it loads, this counts Google accounts outside the team that this app has seen signed in, and everyone who joined a campfire or got their card. AISUM's official count can differ.`}</p>
  </section>`;
}

// main: the top number's days (sign-ins, or the sign-ins this app has seen while the sign-in list is down).
function DayTable({ days, main, signed, joined }) {
  const mainByDay = new Map(main.map((row) => [row.day, row]));
  return html`<div class="table-wrap"><table class="table">
    <thead><tr><th>Day</th>${signed ? html`<th>New sign-ins</th><th>Sign-ins</th>` : html`<th>New sign-ins seen</th><th>Sign-ins seen</th>`}<th>New in campfires</th><th>In campfires</th></tr></thead>
    <tbody>${joined.slice().reverse().map((row) => html`<tr key=${row.day}>
      <td>${formatDay(row.day)}</td>
      <td>${count(mainByDay.get(row.day)?.added)}</td><td>${count(mainByDay.get(row.day)?.total)}</td>
      <td>${count(row.added)}</td><td>${count(row.total)}</td>
    </tr>`)}</tbody>
  </table></div>${days.length === 0 && html`<p class="muted">The window hasn't started.</p>`}`;
}

function OverTime({ days, signed, used, joined }) {
  const [table, setTable] = useState(false);
  const points = (rows) => rows.map((row, i) => ({ x: i, y: row.total, note: `+${count(row.added)} that day` }));
  const series = [signed ? { label: 'Signed in', color: SIGNED, points: points(signed) }
    : { label: 'Seen signed in', color: SIGNED, points: points(used) },
    { label: 'Joined a campfire', color: JOINED, points: points(joined) }];
  const main = signed || used;
  const xTicks = days.map((day, i) => ({ x: i, label: monthDay(day) }))
    .filter((t) => t.x === days.length - 1 || (t.x % 7 === 0 && days.length - 1 - t.x >= 3));
  const daily = days.map((day, i) => ({ key: day, label: monthDay(day), value: main[i]?.added || 0,
    tip: formatDay(day), unit: signed ? 'new sign-ins' : 'new sign-ins seen', future: i >= main.length }));
  return html`<section class="card span-8">
    <div class="card-head"><h2>Over the window</h2>
      <button class="link" onClick=${() => setTable(!table)}>${table ? 'Show the chart' : 'Show a table'}</button></div>
    ${table ? html`<${DayTable} days=${days} main=${main} signed=${signed} joined=${joined} />` : html`
      ${series.length > 1 && html`<ul class="legend">${series.map((s) => html`<li key=${s.label}><i class="legend-key" style=${{ background: s.color }}></i>${s.label}</li>`)}</ul>`}
      <${LineChart} series=${series} domain=${[-0.5, days.length - 0.5]} xTicks=${xTicks}
        title=${(x) => formatDay(days[x])} label="People outside the team over the scoring window" />
      <h3>New each day</h3>
      <${Columns} items=${daily} color=${SIGNED} right=${52} height=${130}
        label=${signed ? 'New sign-ins each day' : 'New sign-ins seen each day'} />`}
  </section>`;
}

function Funnel({ funnel, signedTotal }) {
  const rows = [...(signedTotal == null ? [] : [{ step: 'signed_in', count: signedTotal }]), ...funnel];
  const first = rows[0]?.count || 0;
  return html`<section class="card span-4">
    <h2>How far people get</h2>
    <${HBars} color=${SIGNED} rows=${rows.map((row, i) => ({ label: STEPS[row.step] || row.step, value: row.count,
      text: i ? `${count(row.count)} · ${percent(row.count, first)}%` : count(row.count) }))} />
    <p class="muted">People outside the team. Each step counts a person once, from any of their campfires.</p>
  </section>`;
}

function Budget({ llm, end }) {
  if (llm.spent == null || llm.budget == null) {
    return html`<section class="card span-4"><h2>LLM budget</h2>
      <p class="muted">The budget lookup didn't answer. The page asks again within a minute.</p></section>`;
  }
  const left = llm.budget - llm.spent;
  const used = percent(llm.spent, llm.budget);
  const burn = burnPerDay(llm.log);
  const out = runsOutAt(left, burn);
  const points = llm.log.map(([hour, spent]) => ({ x: Date.parse(`${hour}:00:00Z`), y: spent }));
  const span = points.length > 1 ? [points[0].x, points[points.length - 1].x] : null;
  const pace = burn == null ? 'The daily pace shows after a few hours of notes.'
    : `About ${money(burn)} a day lately. ${out == null ? 'At this pace it never runs out.'
      : out.getTime() >= Date.parse(end) ? `At this pace it lasts past ${at(end, { month: 'short', day: 'numeric' })}.`
        : `At this pace it runs out ${at(out, { month: 'short', day: 'numeric', hour: 'numeric' })}.`}`;
  return html`<section class="card span-4">
    <h2>LLM budget</h2>
    <p class="tile-value">${money(left)} <span class="muted">left of ${money(llm.budget)}</span></p>
    <${Meter} used=${llm.spent} total=${llm.budget} />
    <p class=${used >= 50 ? 'warn' : ''}>${used >= 50 ? '⚠ ' : ''}${used}% used · ${money(llm.spent)} spent</p>
    <p>${pace}</p>
    <p>Lofi's model calls today: ${count(llm.calls_today)}. ${count(llm.at_daily_limit)} ${llm.at_daily_limit === 1 ? 'person is' : 'people are'} at the daily limit of ${llm.daily_limit}.</p>
    ${span && html`<${LineChart} height=${160} format=${money} domain=${span} label="LLM spend over time"
      series=${[{ label: 'Spent', color: SIGNED, points }]}
      xTicks=${span.map((x) => ({ x, label: at(x, { month: 'short', day: 'numeric', hour: 'numeric' }) }))}
      title=${(x) => at(x, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric' })} />`}
    <p class="muted">The budget is shared by the app key and the Claude Code key. This page notes the spend once an hour while someone has it open. Daily model calls start over at midnight UTC (7 PM in New York).</p>
  </section>`;
}

function Campfires({ campfires, meta }) {
  const most = meta?.max_participants || 16;
  const sizes = Array.from({ length: most }, (_, i) => ({ key: String(i + 1), label: String(i + 1),
    value: campfires.sizes[String(i + 1)] || 0, tip: `${i + 1} ${i ? 'people' : 'person'}`, unit: 'campfires' }));
  const people = sizes.reduce((sum, s, i) => sum + s.value * (i + 1), 0);
  const names = new Map((meta?.occasions || []).map((o) => [o.key, o.label]));
  const occasions = Object.entries(campfires.occasions).map(([key, n]) => ({ label: names.get(key) || key, value: n }));
  return html`<section class="card span-4">
    <h2>Campfires</h2>
    <p>${count(campfires.outside)} with people outside the team · ${count(campfires.status.drawn || 0)} drawn · ${count(campfires.ready_to_draw)} ready to draw${campfires.outside ? ` · ${(people / campfires.outside).toFixed(1)} people on average` : ''}</p>
    <h3>People in each campfire</h3>
    <${Columns} items=${sizes} color=${SIGNED} labelWidth=${18} height=${140} label="Campfires by number of people" />
    ${occasions.length > 0 && html`<h3>Occasions</h3><${HBars} rows=${occasions} color=${SIGNED} />`}
  </section>`;
}

function Dashboard({ data, error, loading, user }) {
  const [meta, setMeta] = useState(null);
  useEffect(() => { api.get('/api/meta').then(setMeta, () => {}); }, []);
  const days = windowDays(data.window.start, data.window.end);
  const today = todayISO();
  const signed = data.signins.available ? perDay(data.signins.counted, days, today) : null;
  const joined = perDay(data.people.joined, days, today);
  const used = perDay(data.people.used, days, today);   // the top number while the sign-in list is down
  const left = daysLeft(data.window.end);
  const fires = data.campfires;
  return html`<header class="team-head">
      <h1 class="team-brand">Corgift · Team stats</h1>
      <p>Updated ${at(data.updated_at, { hour: 'numeric', minute: '2-digit' })} · refreshes every minute · ${user.email} · <button onClick=${() => signOut()}>Sign out</button></p>
    </header>
    ${error && html`<p class="banner">Couldn't refresh: ${error.message} Showing the last numbers.</p>`}
    <div class=${`team-grid${loading ? ' is-loading' : ''}`}>
      <div class="stack span-4">
        <${Hero} main=${signed || used} signins=${data.signins} teamAccounts=${data.team_accounts} />
        <div class="tiles">
          <${Tile} label="Days left" value=${count(left)}
            note=${`Closes ${at(data.window.end, { month: 'short', day: 'numeric', hour: 'numeric', timeZone: 'America/Los_Angeles' })} PT`} />
          <${Tile} label="People in campfires" value=${count(data.people.funnel[0].count)} note="Outside the team" />
          <${Tile} label="Campfires" value=${count(fires.outside)} note=${`with outside people · ${count(fires.ready_to_draw)} ready to draw`} />
          <${Tile} label="Outside organizers" value=${count(fires.outside_organizers)} note="Started their own campfire" />
          <${Tile} label="Cards made alone" value=${count(data.solo.finished)} wide=${true}
            note=${`${count(data.solo.started)} started · ${count(data.solo.then_campfire)} then joined a campfire`} />
        </div>
      </div>
      <${OverTime} days=${days} signed=${signed} used=${used} joined=${joined} />
      <${Funnel} funnel=${data.people.funnel} signedTotal=${signed ? (signed[signed.length - 1]?.total || 0) : null} />
      <${Budget} llm=${data.llm} end=${data.window.end} />
      <${Campfires} campfires=${fires} meta=${meta} />
    </div>`;
}

function Stats({ user }) {
  const { data, error, loading } = useStats();
  if (error && error.status === 403) {
    return html`<section class="card narrow"><h1>Corgift · Team stats</h1><p>${error.message}</p>
      <p class="muted">Signed in as ${user.email}.</p><button class="team-btn" onClick=${() => signOut()}>Sign out</button></section>`;
  }
  if (!data) return html`<p class="team-muted">${error ? error.message : 'Counting…'}</p>`;
  return html`<${Dashboard} data=${data} error=${error} loading=${loading} user=${user} />`;
}

function App() {
  const [auth, setAuth] = useState(authState());
  useEffect(() => onAuth(setAuth), []);
  if (!auth.ready) return html`<p class="team-muted">Loading…</p>`;
  if (!auth.user) return html`<${SignIn} error=${auth.error} />`;
  return html`<${Stats} user=${auth.user} />`;
}

const root = document.getElementById('team');
root.textContent = '';
render(html`<${App} />`, root);
