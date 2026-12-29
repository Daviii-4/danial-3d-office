// ============================================================
// DANIAL 3D AI Office — State terpusat + localStorage
// ============================================================
import {
  STORAGE_KEY,
  MAX_HISTORY,
  AGENT_DEFAULTS,
  DEFAULT_SETTINGS,
  MODE_LABELS,
  KANBAN_COLUMNS,
  AGENT_CANONICAL_TAG,
} from './config.js';

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const HEX_RE = /^#[0-9a-f]{6}$/i;

function str(value, fallback = '', max = 500, min = 0) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (s.length < min) return fallback;
  return s.length > max ? s.slice(0, max) : s;
}

function num(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function hex(value, fallback) {
  return typeof value === 'string' && HEX_RE.test(value.trim()) ? value.trim().toLowerCase() : fallback;
}

function normalizeAgents(raw) {
  return AGENT_DEFAULTS.map((def) => {
    const saved = Array.isArray(raw) ? raw.find((a) => a && a.id === def.id) : null;
    return {
      ...def,
      name: str(saved?.name, def.name, 24, 2),
      role: str(saved?.role, def.role, 44, 2),
      focus: str(saved?.focus, def.focus, 220, 2),
      instruction: str(saved?.instruction, def.instruction, 800, 2),
      color: hex(saved?.color, def.color),
    };
  });
}

function normalizeMessage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const validAgents = ['manager', 'researcher', 'analyst', 'factchecker', 'user'];
  const agentId = validAgents.includes(raw.agentId) ? raw.agentId : null;
  const text = str(raw.text, '', 8000, 1);
  if (!agentId || !text) return null;
  return {
    id: str(raw.id, uid('msg'), 48, 3),
    agentId,
    text,
    time: str(raw.time, '', 20, 0) || '--:--',
    source: str(raw.source, 'manual', 20, 0) || 'manual',
  };
}

function normalizeMessages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-400)
    .map(normalizeMessage)
    .filter(Boolean);
}

function normalizeTask(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = str(raw.title, '', 140, 2);
  const agentId = AGENT_DEFAULTS.some((a) => a.id === raw.agentId) ? raw.agentId : 'manager';
  if (!title) return null;
  return {
    id: str(raw.id, uid('task'), 48, 3),
    title,
    agentId,
    priority: ['tinggi', 'sedang', 'rendah'].includes(raw.priority) ? raw.priority : 'sedang',
    createdAt: num(raw.createdAt, Date.now()),
  };
}

function normalizeTasks(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 120)
    .map(normalizeTask)
    .filter(Boolean);
}

function normalizeKanban(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    plan: normalizeTasks(src.plan),
    progress: normalizeTasks(src.progress),
    done: normalizeTasks(src.done),
  };
}

function normalizeFact(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = str(raw.text, '', 400, 2);
  if (!text) return null;
  return {
    id: str(raw.id, uid('fact'), 48, 3),
    text,
    done: Boolean(raw.done),
    createdAt: num(raw.createdAt, Date.now()),
  };
}

function normalizeFacts(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 250)
    .map(normalizeFact)
    .filter(Boolean);
}

function normalizeHistoryItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const messages = normalizeMessages(raw.messages);
  const topic = str(raw.topic, '', 300, 0);
  const title = str(raw.title, '', 140, 2) || topic || 'Sesi tanpa judul';
  return {
    id: str(raw.id, uid('hist'), 48, 3),
    title,
    topic,
    mode: ['manual', 'demo', 'ollama'].includes(raw.mode) ? raw.mode : 'manual',
    createdAt: num(raw.createdAt, Date.now()),
    messages,
  };
}

function normalizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeHistoryItem)
    .filter(Boolean)
    .slice(0, MAX_HISTORY);
}

function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const ollama = src.ollama && typeof src.ollama === 'object' ? src.ollama : {};
  const speed = num(src.speed, 1);
  return {
    perfMode: Boolean(src.perfMode),
    sound: Boolean(src.sound),
    mode: ['manual', 'demo', 'ollama'].includes(src.mode) ? src.mode : 'manual',
    speed: [0, 0.5, 1, 2].includes(speed) ? speed : 1,
    ollama: {
      baseUrl: /^https?:\/\//i.test(str(ollama.baseUrl, ''))
        ? str(ollama.baseUrl, DEFAULT_SETTINGS.ollama.baseUrl, 200)
        : DEFAULT_SETTINGS.ollama.baseUrl,
      model: str(ollama.model, DEFAULT_SETTINGS.ollama.model, 80, 1),
    },
  };
}

export function createDefaultState() {
  return {
    version: 1,
    topic: '',
    agents: normalizeAgents([]),
    settings: normalizeSettings(DEFAULT_SETTINGS),
    meeting: { messages: [] },
    kanban: { plan: [], progress: [], done: [] },
    factcheck: [],
    history: [],
  };
}

export function normalizeState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    version: 1,
    topic: str(src.topic, '', 300, 0),
    agents: normalizeAgents(src.agents),
    settings: normalizeSettings(src.settings),
    meeting: { messages: normalizeMessages(src.meeting?.messages) },
    kanban: normalizeKanban(src.kanban),
    factcheck: normalizeFacts(src.factcheck),
    history: normalizeHistory(src.history),
  };
}

// ====================== STATE & PERSISTENSI ======================

export const state = createDefaultState();

const listeners = new Set();
let saveTimer = null;

function persistNow() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Gagal menyimpan ke localStorage:', err);
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persistNow();
  }, 200);
}

export function initStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const normalized = normalizeState(parsed);
      Object.keys(state).forEach((k) => delete state[k]);
      Object.assign(state, normalized);
    }
  } catch (err) {
    console.warn('Data lokal rusak, memakai bawaan:', err);
    const fresh = createDefaultState();
    Object.keys(state).forEach((k) => delete state[k]);
    Object.assign(state, fresh);
  }
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch (err) {
      console.error('Listener store gagal:', err);
    }
  });
}

export function commit(mutator, { silent = false } = {}) {
  if (typeof mutator === 'function') mutator(state);
  scheduleSave();
  if (!silent) emit();
}

export function flushSave() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  persistNow();
}

export function resetAllData() {
  const fresh = createDefaultState();
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  persistNow();
  emit();
}

// ====================== BACKUP JSON ======================

export function buildBackup() {
  return JSON.stringify(
    {
      app: 'danial-3d-office',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2,
  );
}

export function importBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(String(text ?? ''));
  } catch {
    return { ok: false, message: 'Berkas bukan JSON yang valid.' };
  }
  const raw = parsed && parsed.app === 'danial-3d-office' && parsed.data ? parsed.data : parsed;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, message: 'Struktur berkas backup tidak dikenali.' };
  }
  const known = ['topic', 'agents', 'settings', 'meeting', 'kanban', 'factcheck', 'history'];
  if (!known.some((k) => k in raw)) {
    return { ok: false, message: 'Berkas backup tidak memuat data DANIAL 3D AI Office.' };
  }
  const normalized = normalizeState(raw);
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, normalized);
  persistNow();
  emit();
  return { ok: true, message: 'Backup berhasil dipulihkan.' };
}

// ====================== LAPORAN MARKDOWN ======================

function formatDateID(ts) {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts || Date.now()));
  } catch {
    return new Date(ts || Date.now()).toLocaleString();
  }
}

export function formatDate(ts) {
  return formatDateID(ts);
}

export function buildMeetingMarkdown(snapshot, agents) {
  const byId = Object.fromEntries((agents || snapshot.agents).map((a) => [a.id, a]));
  const messages = snapshot.meeting?.messages || snapshot.messages || [];
  const lines = [];
  lines.push('# Laporan Rapat Riset — DANIAL 3D AI Office');
  lines.push('');
  lines.push(`**Topik:** ${snapshot.topic || '(belum diisi)'}`);
  lines.push(`**Tanggal:** ${formatDateID(snapshot.createdAt || Date.now())}`);
  lines.push(`**Mode sesi:** ${MODE_LABELS[snapshot.mode] || snapshot.mode || 'Manual Rp 0'}`);
  lines.push('');
  lines.push('> Catatan: laporan ini adalah bahan awal. Klaim bertanda [perlu cari rujukan asli] wajib diverifikasi ke jurnal atau sumber primer.');
  lines.push('');
  lines.push('## Transkrip Rapat');
  lines.push('');
  if (!messages.length) {
    lines.push('_Belum ada dialog rapat._');
  } else {
    messages.forEach((msg) => {
      if (msg.agentId === 'user') {
        lines.push(`### Catatan User — ${msg.time || ''}`.trim());
        lines.push('');
        lines.push(msg.text);
      } else {
        const agent = byId[msg.agentId];
        const canonical = AGENT_CANONICAL_TAG[msg.agentId] || msg.agentId;
        const name = agent ? agent.name : canonical;
        const role = agent ? ` (${agent.role})` : '';
        lines.push(`### ${name}${role} — ${msg.time || ''}`.trim());
        lines.push('');
        lines.push(msg.text);
      }
      lines.push('');
    });
  }

  const kanban = snapshot.kanban || { plan: [], progress: [], done: [] };
  lines.push('## Status Tugas (Kanban)');
  lines.push('');
  KANBAN_COLUMNS.forEach((col) => {
    const tasks = kanban[col.id] || [];
    lines.push(`**${col.label} (${tasks.length})**`);
    if (!tasks.length) {
      lines.push('- _kosong_');
    } else {
      tasks.forEach((task) => {
        const agent = byId[task.agentId];
        lines.push(`- [${task.priority}] ${task.title} — ${agent ? agent.name : task.agentId}`);
      });
    }
    lines.push('');
  });

  const facts = snapshot.factcheck || [];
  lines.push('## Checklist Cek Fakta');
  lines.push('');
  if (!facts.length) {
    lines.push('_Belum ada item verifikasi._');
  } else {
    facts.forEach((f) => {
      lines.push(`- [${f.done ? 'x' : ' '}] ${f.text}`);
    });
  }
  lines.push('');
  return lines.join('\n');
}
