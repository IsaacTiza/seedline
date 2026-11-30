// All API calls live here. VITE_USE_MOCK=true returns mock data shaped like the contract.
import { mockOptions, mockPredict, mockSegments, mockZones, mockMetrics } from './mock.js';

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const MOCK = String(import.meta.env.VITE_USE_MOCK).toLowerCase() === 'true';
export const API_MODE = MOCK ? 'Mock data' : BASE;

// DEMO DATA flag: shared so the top bar can show the pill on every page.
let demo = false;
const subs = new Set();
function flag(v) {
  const n = !!v;
  if (n !== demo) { demo = n; subs.forEach((f) => f()); }
}
export const demoStore = {
  subscribe: (f) => { subs.add(f); return () => subs.delete(f); },
  get: () => demo,
};

// SLOW-START (free hosts sleep): true while any request has been pending for a few seconds,
// so the UI can tell the user the server is waking up and they should just wait.
let waking = false;
const wsubs = new Set();
function setWaking(v) {
  if (v !== waking) { waking = v; wsubs.forEach((f) => f()); }
}
export const wakeStore = {
  subscribe: (f) => { wsubs.add(f); return () => wsubs.delete(f); },
  get: () => waking,
};
const SLOW_AFTER_MS = 4000;   // show the banner if a request is still pending after this
const MAX_WAIT_MS = 90000;    // keep retrying a sleeping server for up to this long
const RETRY_EVERY_MS = 4000;
const CAN_SLEEP = !/localhost|127\.0\.0\.1/.test(BASE) && !MOCK; // only hosted backends sleep
let pending = 0;
let slowTimer = null;
function begin() {
  pending += 1;
  if (pending === 1) slowTimer = setTimeout(() => setWaking(true), SLOW_AFTER_MS);
}
function end() {
  pending = Math.max(0, pending - 1);
  if (pending === 0) { clearTimeout(slowTimer); slowTimer = null; setWaking(false); }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function mock(fn) {
  await wait(350);
  const d = fn();
  flag(true); // mock responses carry demo_data: true
  return d;
}

async function http(path, body) {
  const started = Date.now();
  const canRetry = () => CAN_SLEEP && Date.now() - started < MAX_WAIT_MS;
  begin();
  try {
    for (;;) {
      let res;
      try {
        res = await fetch(BASE + path, body
          ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
          : undefined);
      } catch {
        // A sleeping Render service often drops the first request: keep trying quietly.
        if (canRetry()) { await wait(RETRY_EVERY_MS); continue; }
        throw new Error(`Cannot reach the API at ${BASE}. Check that the backend is running, then retry.`);
      }
      // The host's proxy answers 502/503/504 while the service is still booting.
      if ([502, 503, 504].includes(res.status) && canRetry()) { await wait(RETRY_EVERY_MS); continue; }
      if (!res.ok) {
        let m = '', fields = null;
        try { const j = await res.json(); m = j.error || j.message || ''; fields = j.fields || null; } catch { /* no body */ }
        const err = new Error(m || `The API returned an error (${res.status}).`);
        err.status = res.status;
        err.fields = fields && Object.keys(fields).length ? fields : null; // per-field messages from HTTP 400
        throw err;
      }
      flag(res.headers.get('x-demo-data') === 'true'); // backend marks synthetic demo data
      return res.json();
    }
  } finally {
    end();
  }
}

const qs = (p) => {
  const q = new URLSearchParams();
  Object.entries(p || {}).forEach(([k, v]) => v && q.set(k, v));
  const s = q.toString();
  return s ? `?${s}` : '';
};

export const getHealth = () => (MOCK ? mock(() => ({ status: 'ok' })) : http('/health'));
export const getOptions = () => (MOCK ? mock(mockOptions) : http('/options'));
// Free hosts sleep: the first call after a pause can take about a minute.
export const predict = async (body) => {
  const d = MOCK ? await mock(() => mockPredict(body)) : await http('/predict', body);
  if (!MOCK) flag(d.demo_data);
  return d;
};
export const getSegments = async (p) => {
  const d = MOCK ? await mock(() => mockSegments(p)) : await http('/segments' + qs(p));
  return d;
};
export const getZones = () => (MOCK ? mock(mockZones) : http('/zones'));
export const getMetrics = async () => {
  const d = MOCK ? await mock(mockMetrics) : await http('/metrics');
  if (!MOCK) flag(d.demo_data);
  return d;
};
