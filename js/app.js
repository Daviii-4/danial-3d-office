// ============================================================
// DANIAL 3D AI Office — Entry point & orkestrator aplikasi
// ============================================================
import {
  AGENT_DEFAULTS,
  AGENT_CANONICAL_TAG,
  MAX_HISTORY,
  SPEED_OPTIONS,
  PRIORITIES,
  KANBAN_COLUMNS,
  MODE_LABELS,
  STATUS_LABELS,
  buildJointPrompt,
  buildAgentPrompt,
  buildOllamaMessages,
  buildDemoScript,
} from './config.js';
import {
  initStore,
  state,
  commit,
  resetAllData,
  buildBackup,
  importBackup,
  buildMeetingMarkdown,
  uid,
  flushSave,
} from './store.js';
import { parseMeetingText, stripLeadingSpeaker, extractFactChecks } from './parser.js';
import { checkOllama, chatOllama } from './ollama.js';
import { initAudio, setAudioEnabled, playSound } from './audio.js';
import {
  initToasts,
  toast,
  initModalSystem,
  openModal,
  closeModal,
  confirmDialog,
  copyText,
  downloadText,
  escapeHtml,
  renderHud,
  revealActiveTab,
  setActiveTab,
  renderModeSwitch,
  renderTeamList,
  renderMeetingLog,
  renderKanban,
  renderFactCheck,
  renderHistory,
  renderAgentPicker,
  renderAgentChips,
} from './ui.js';

// ====================== HELPER DOM ======================

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function setInput(selector, value) {
  const el = $(selector);
  if (el) el.value = value ?? '';
}

function toggleHidden(selector, hide) {
  const el = $(selector);
  if (el) el.classList.toggle('hidden', Boolean(hide));
}

function timeNow() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function dateStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function slugify(text) {
  const s = String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return s || 'rapat';
}

function truncate(text, max = 140) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, Math.max(1, max - 1))}…` : s;
}

function normalizeFactKey(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// ====================== RUNTIME (tidak dipersistenkan) ======================

const runtime = {
  statuses: Object.fromEntries(AGENT_DEFAULTS.map((a) => [a.id, { status: 'idle', message: '' }])),
  session: null,
  scene: null,
  sceneReady: false,
  selectedAgentId: 'manager',
  kanbanWorking: new Set(),
  walkToken: null,
  lastSessionMode: 'manual',
  lastHistoryId: null,
};

const mobileQuery = window.matchMedia('(max-width: 1024px)');
const isMobileLayout = () => mobileQuery.matches;

const ALL_AGENT_IDS = AGENT_DEFAULTS.map((a) => a.id);

function agentIds() {
  return state.agents.map((a) => a.id);
}

function getAgent(id) {
  return state.agents.find((a) => a.id === id) || null;
}

function validAgentId(id) {
  return ALL_AGENT_IDS.includes(id) ? id : 'manager';
}

function sceneCfg(agent) {
  return {
    id: agent.id,
    name: agent.name,
    role: agent.role,
    color: agent.color,
    focus: agent.focus,
    instruction: agent.instruction,
  };
}

function createSceneStub() {
  return {
    stub: true,
    setAgentStatus() {},
    refreshAgent() {},
    getAgentConfigs() {
      return state.agents.map((a) => ({ ...a }));
    },
    goToPlace() {
      return Promise.resolve(true);
    },
    goAllTo() {
      return Promise.resolve(true);
    },
    setBoard() {},
    setMeetingActive() {},
    setCameraPreset() {},
    focusAgent() {},
    setPerfMode() {},
    dispose() {},
  };
}

// ====================== STATUS AGEN & HUD ======================

function setAgentRuntime(id, status, message = '') {
  if (!ALL_AGENT_IDS.includes(id)) return;
  if (!runtime.statuses[id]) runtime.statuses[id] = { status: 'idle', message: '' };
  runtime.statuses[id].status = status;
  runtime.statuses[id].message = message;
  if (runtime.scene) runtime.scene.setAgentStatus(id, status, message);
  renderTeamList(state.agents, runtime.statuses);
  renderFallbackTeam();
  updateHud();
}

function renderFallbackTeam() {
  const root = $('#fallback-team');
  if (!root) return;
  root.innerHTML = state.agents
    .map((a) => {
      const st = runtime.statuses[a.id] || { status: 'idle', message: '' };
      const status = STATUS_LABELS[st.status] ? st.status : 'idle';
      return (
        `<div class="fb-agent" style="--agent-color:${escapeHtml(a.color)}" data-status="${status}">` +
        `<span class="fb-dot" aria-hidden="true"></span>` +
        `<span class="fb-name">${escapeHtml(a.name)}</span>` +
        `<span class="fb-status">${escapeHtml(STATUS_LABELS[status])}</span>` +
        `</div>`
      );
    })
    .join('');
}

function currentHudMode() {
  const s = runtime.session;
  if (!s) return { key: 'standby', label: 'Standby' };
  if (s.type === 'demo') return { key: 'demo', label: 'Demo' };
  if (s.type === 'ollama') return { key: 'ollama', label: 'Ollama' };
  return { key: 'meeting', label: 'Rapat' };
}

function updateHud() {
  const activeAgents = ALL_AGENT_IDS.filter((id) => {
    const st = runtime.statuses[id]?.status;
    return st && st !== 'idle';
  }).length;
  const tasksDone = (state.kanban.done || []).length;
  const factTotal = state.factcheck.length;
  const factDone = state.factcheck.filter((f) => f.done).length;
  const mode = currentHudMode();
  renderHud({
    activeAgents,
    totalAgents: AGENT_DEFAULTS.length,
    modeKey: mode.key,
    modeLabel: mode.label,
    tasksDone,
    factDone,
    factTotal,
  });
}

function pushBoard(patch) {
  if (runtime.scene) runtime.scene.setBoard(patch);
}

// ====================== SESI RAPAT (engine pemutaran) ======================

function isActive(session) {
  return runtime.session === session && !session.cancelled;
}

function readingDuration(text, scale = 1) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
  return Math.min(9000, Math.max(2200, 1300 + words * 70)) * scale;
}

function speedAdjusted(ms) {
  const speed = Number(state.settings.speed);
  if (!speed || speed <= 0) return 0;
  return Math.round(ms / speed);
}

function sessionSleep(ms, session) {
  return new Promise((resolve) => {
    if (!ms || ms <= 0 || session.cancelled || session.skip) {
      resolve();
      return;
    }
    let remaining = ms;
    let last = performance.now();
    const tick = () => {
      if (session.cancelled || runtime.session !== session || session.skip) {
        resolve();
        return;
      }
      const now = performance.now();
      if (!session.paused) remaining -= now - last;
      last = now;
      if (remaining <= 0) {
        resolve();
        return;
      }
      session.timer = setTimeout(tick, 50);
    };
    session.timer = setTimeout(tick, 50);
  });
}

function updateSessionControls() {
  const s = runtime.session;
  const running = Boolean(s);

  const playBtn = $('#btn-play');
  if (playBtn) {
    playBtn.disabled = running;
    const lbl = playBtn.querySelector('.btn-label');
    if (lbl) lbl.textContent = running && s.type === 'playback' ? 'Sedang Memutar…' : 'Putar Ulang di Kantor 3D';
  }
  const demoBtn = $('#btn-demo');
  if (demoBtn) {
    demoBtn.disabled = running;
    const lbl = demoBtn.querySelector('.btn-label');
    if (lbl) lbl.textContent = running && s.type === 'demo' ? 'Demo Berjalan…' : 'Mulai Demo Otomatis';
  }
  const runBtn = $('#btn-run-ollama');
  if (runBtn) {
    runBtn.disabled = running;
    const lbl = runBtn.querySelector('.btn-label');
    if (lbl) lbl.textContent = running && s.type === 'ollama' ? 'Rapat Live Berjalan…' : 'Jalankan Rapat Live';
  }
  const pauseBtn = $('#btn-pause');
  if (pauseBtn) {
    pauseBtn.disabled = !running;
    const lbl = pauseBtn.querySelector('.btn-label');
    if (lbl) lbl.textContent = s?.paused ? 'Lanjutkan' : 'Jeda';
    pauseBtn.classList.toggle('is-paused', Boolean(s?.paused));
  }
  toggleHidden('#btn-demo-stop', !(s && s.type === 'demo'));
  toggleHidden('#btn-ollama-stop', !(s && s.type === 'ollama'));
  document.body.classList.toggle('session-active', running);
}

function cancelSession() {
  const s = runtime.session;
  if (!s) return;
  s.cancelled = true;
  if (s.timer) {
    clearTimeout(s.timer);
    s.timer = null;
  }
  try {
    s.controller.abort();
  } catch {
    // abaikan
  }
  runtime.session = null;
  updateSessionControls();
  updateHud();
}

function beginSession(type) {
  cancelSession();
  runtime.walkToken = null;
  runtime.kanbanWorking.clear();
  runtime.lastHistoryId = null;
  const session = {
    id: uid('sess'),
    type,
    paused: false,
    cancelled: false,
    skip: false,
    controller: new AbortController(),
    timer: null,
    entries: [],
    startedAt: Date.now(),
  };
  runtime.session = session;
  runtime.lastSessionMode = type === 'playback' ? 'manual' : type;
  updateSessionControls();
  updateHud();
  if (isMobileLayout()) closePanel('right');
  return session;
}

function togglePause() {
  const s = runtime.session;
  if (!s) return;
  s.paused = !s.paused;
  updateSessionControls();
  toast(
    s.paused ? 'Rapat dijeda. Klik "Lanjutkan" untuk meneruskan.' : 'Rapat dilanjutkan.',
    'info',
    s.paused ? 'Dijeda' : 'Dilanjutkan',
  );
}

function saveHistoryEntry(mode, titlePrefix = '') {
  const messages = state.meeting.messages.slice();
  if (!messages.length) return;
  const topic = state.topic || '(tanpa topik)';
  const baseTitle = truncate(topic, 90);
  const title = (titlePrefix ? `${titlePrefix}: ${baseTitle}` : baseTitle).slice(0, 140);
  const entry = {
    id: uid('hist'),
    title,
    topic: state.topic,
    mode: ['manual', 'demo', 'ollama'].includes(mode) ? mode : 'manual',
    createdAt: Date.now(),
    messages: messages.map((m) => ({ ...m })),
  };
  commit((s) => {
    s.history.unshift(entry);
    if (s.history.length > MAX_HISTORY) s.history.length = MAX_HISTORY;
  });
  runtime.lastHistoryId = entry.id;
  renderHistory(state.history);
  return entry;
}

function finishSession(session, { mode, spoken }) {
  if (!isActive(session)) return;
  agentIds().forEach((id) => {
    if (spoken.has(id)) {
      setAgentRuntime(id, 'done', '');
    } else if (runtime.statuses[id]?.status !== 'idle') {
      setAgentRuntime(id, 'idle', '');
    }
  });
  pushBoard({
    topic: state.topic,
    status: 'Selesai',
    progress: 1,
    activeAgentId: null,
    modeLabel: MODE_LABELS[mode] || 'Selesai',
  });
  saveHistoryEntry(mode);
  const agentText = state.meeting.messages
    .filter((m) => m.agentId !== 'user')
    .map((m) => m.text)
    .join('\n');
  const added = addFactsFromText(agentText);
  runtime.session = null;
  updateSessionControls();
  updateHud();
  playSound('success');
  if (added > 0) {
    toast(`Rapat selesai. ${added} item cek fakta baru ditambahkan ke tab Cek Fakta.`, 'success', 'Rapat selesai');
  } else {
    toast('Rapat selesai. Log dan laporan siap disalin atau diunduh.', 'success', 'Rapat selesai');
  }
  syncKanbanAgents();
}

async function runScriptedSession(type, entries) {
  const session = beginSession(type);
  const isDemo = type === 'demo';
  const source = isDemo ? 'demo' : 'manual';
  const boardStatus = isDemo ? 'Demo' : 'Rapat';
  const modeLabel = isDemo ? 'Demo Otomatis' : 'Manual Rp 0';

  commit((s) => {
    s.meeting.messages = [];
  }, { silent: true });
  renderMeetingLog(state.meeting.messages, state.agents);
  pushBoard({ topic: state.topic, status: boardStatus, progress: 0, activeAgentId: null, modeLabel });
  if (runtime.scene) runtime.scene.setMeetingActive(true);

  agentIds().forEach((id) => setAgentRuntime(id, 'walking', ''));
  await runtime.scene.goAllTo('meeting');
  if (!isActive(session)) return;
  agentIds().forEach((id) => setAgentRuntime(id, 'idle', ''));

  const spoken = new Set();
  let lastSpeaker = null;

  for (let i = 0; i < entries.length; i += 1) {
    if (!isActive(session)) return;
    const entry = entries[i];
    const agentId = validAgentId(entry.agentId);
    const text = String(entry.text ?? '').trim();
    if (!text) continue;

    if (lastSpeaker && lastSpeaker !== agentId) setAgentRuntime(lastSpeaker, 'done', '');
    lastSpeaker = agentId;
    spoken.add(agentId);

    setAgentRuntime(agentId, 'speaking', truncate(text, 170));
    const msg = { id: uid('msg'), agentId, text: text.slice(0, 8000), time: timeNow(), source };
    commit((s) => {
      s.meeting.messages.push(msg);
    }, { silent: true });
    renderMeetingLog(state.meeting.messages, state.agents);
    playSound('message');

    pushBoard({
      topic: state.topic,
      status: boardStatus,
      progress: (i + 1) / entries.length,
      activeAgentId: agentId,
      modeLabel,
    });
    updateHud();
    session.entries.push({ agentId, text });

    await sessionSleep(speedAdjusted(readingDuration(text, isDemo ? 0.72 : 1)), session);
  }

  if (!isActive(session)) return;
  finishSession(session, { mode: isDemo ? 'demo' : 'manual', spoken });
}

async function runOllamaSession(topic, baseUrl, model) {
  const session = beginSession('ollama');
  const boardStatus = 'Ollama Live';

  commit((s) => {
    s.meeting.messages = [];
  }, { silent: true });
  renderMeetingLog(state.meeting.messages, state.agents);
  pushBoard({ topic, status: boardStatus, progress: 0, activeAgentId: null, modeLabel: boardStatus });
  if (runtime.scene) runtime.scene.setMeetingActive(true);

  agentIds().forEach((id) => setAgentRuntime(id, 'walking', ''));
  await runtime.scene.goAllTo('meeting');
  if (!isActive(session)) return 'cancelled';
  agentIds().forEach((id) => setAgentRuntime(id, 'idle', ''));

  const order = ['manager', 'researcher', 'analyst', 'factchecker'];
  const spoken = new Set(order);
  let lastSpeaker = null;

  for (let i = 0; i < order.length; i += 1) {
    if (!isActive(session)) return 'cancelled';
    const agentId = order[i];
    const agent = getAgent(agentId);
    if (!agent) continue;

    if (lastSpeaker && lastSpeaker !== agentId) setAgentRuntime(lastSpeaker, 'done', '');
    setAgentRuntime(agentId, 'working', `Bertanya ke ${model}…`);
    pushBoard({ topic, status: boardStatus, progress: i / order.length, activeAgentId: agentId, modeLabel: boardStatus });

    const transcript = session.entries
      .map((e) => `${AGENT_CANONICAL_TAG[e.agentId] || e.agentId}: ${e.text}`)
      .join('\n\n');
    const messages = buildOllamaMessages(topic, agent, state.agents, transcript);

    let raw;
    try {
      raw = await chatOllama({ baseUrl, model, messages, signal: session.controller.signal });
    } catch (err) {
      if (!isActive(session)) return 'cancelled';
      await handleOllamaFailure(session, err?.message || 'Gagal menghubungi Ollama.');
      return 'failed';
    }
    if (!isActive(session)) return 'cancelled';

    const text = (stripLeadingSpeaker(raw, state.agents) || raw).trim().slice(0, 8000);
    lastSpeaker = agentId;
    setAgentRuntime(agentId, 'speaking', truncate(text, 170));
    const msg = { id: uid('msg'), agentId, text, time: timeNow(), source: 'ollama' };
    commit((s) => {
      s.meeting.messages.push(msg);
    }, { silent: true });
    renderMeetingLog(state.meeting.messages, state.agents);
    playSound('message');
    session.entries.push({ agentId, text });

    pushBoard({
      topic,
      status: boardStatus,
      progress: (i + 1) / order.length,
      activeAgentId: agentId,
      modeLabel: boardStatus,
    });
    updateHud();

    const words = text.split(/\s+/).filter(Boolean).length;
    await sessionSleep(speedAdjusted(Math.min(4200, Math.max(1400, 800 + words * 28))), session);
  }

  if (!isActive(session)) return 'cancelled';
  finishSession(session, { mode: 'ollama', spoken });
  return 'done';
}

async function handleOllamaFailure(session, reason) {
  if (!session || runtime.session !== session) return;
  session.cancelled = true;
  if (session.timer) {
    clearTimeout(session.timer);
    session.timer = null;
  }
  try {
    session.controller.abort();
  } catch {
    // abaikan
  }
  runtime.session = null;
  runtime.lastSessionMode = 'ollama';

  const hadMessages = state.meeting.messages.length > 0;
  if (hadMessages) saveHistoryEntry('ollama', 'Terputus');

  commit((s) => {
    s.settings.mode = 'manual';
  }, { silent: true });
  renderModeSwitch('manual');
  if (runtime.scene) runtime.scene.setMeetingActive(false);
  pushBoard({
    topic: state.topic,
    status: hadMessages ? 'Dihentikan' : 'Standby',
    progress: hadMessages ? Math.min(1, state.meeting.messages.length / 4) : 0,
    activeAgentId: null,
    modeLabel: MODE_LABELS.manual,
  });
  updateSessionControls();
  updateHud();
  updateOllamaStatus(
    'error',
    `${reason} Mode otomatis beralih ke Manual Rp 0: salin prompt, jalankan di AI chat pilihanmu, lalu tempel hasilnya di bawah.`,
  );
  playSound('error');
  toast('Ollama gagal dihubungi. Beralih ke Mode Manual Rp 0 sebagai cadangan.', 'warning', 'Fallback ke Manual');
  await returnAgentsToDesks();
}

function stopActiveSession(boardStatus = 'Dihentikan') {
  const s = runtime.session;
  if (!s) return;
  const mode = s.type === 'playback' ? 'manual' : s.type;
  cancelSession();
  if (runtime.scene) runtime.scene.setMeetingActive(false);
  pushBoard({
    topic: state.topic,
    status: boardStatus,
    activeAgentId: null,
    modeLabel: MODE_LABELS[state.settings.mode],
  });
  if (state.meeting.messages.length) saveHistoryEntry(mode, boardStatus);
  returnAgentsToDesks();
  toast('Sesi dihentikan. Agen kembali ke meja masing-masing.', 'info', 'Dihentikan');
}

async function returnAgentsToDesks() {
  const token = {};
  runtime.walkToken = token;
  agentIds().forEach((id) => setAgentRuntime(id, 'walking', ''));
  await runtime.scene.goAllTo('desk');
  if (runtime.walkToken !== token) return;
  runtime.walkToken = null;
  agentIds().forEach((id) => {
    runtime.statuses[id] = { status: 'idle', message: '' };
    if (runtime.scene) runtime.scene.setAgentStatus(id, 'idle', '');
  });
  renderTeamList(state.agents, runtime.statuses);
  renderFallbackTeam();
  updateHud();
  syncKanbanAgents();
}

async function resetOffice() {
  cancelSession();
  runtime.kanbanWorking.clear();
  if (runtime.scene) runtime.scene.setMeetingActive(false);
  pushBoard({
    topic: state.topic,
    status: 'Standby',
    progress: 0,
    activeAgentId: null,
    modeLabel: MODE_LABELS[state.settings.mode],
  });
  await returnAgentsToDesks();
  toast('Kantor direset. Semua agen kembali ke meja dan papan tulis siap untuk sesi baru.', 'info', 'Reset Kantor');
}

// ====================== KANBAN ↔ 3D ======================

function syncKanbanAgents() {
  if (runtime.session || runtime.walkToken) return;
  const progress = state.kanban.progress || [];
  agentIds().forEach((id) => {
    const task = progress.find((t) => t.agentId === id);
    if (task) {
      runtime.kanbanWorking.add(id);
      setAgentRuntime(id, 'working', `Mengerjakan: ${truncate(task.title, 70)}`);
    } else if (runtime.kanbanWorking.has(id)) {
      runtime.kanbanWorking.delete(id);
      setAgentRuntime(id, 'idle', '');
    }
  });
}

// ====================== TOPIK & PROMPT ======================

function ensureTopic({ allowDefault = false, silent = false } = {}) {
  const input = $('#input-topic');
  let topic = (input?.value || '').trim();
  if (topic.length < 3 && allowDefault) {
    topic = 'Implementasi kecerdasan artifisial generatif dalam pembelajaran';
    if (input) input.value = topic;
  }
  if (topic.length < 3) {
    if (!silent) {
      toast('Isi topik riset minimal 3 karakter terlebih dahulu.', 'warning', 'Topik belum diisi');
      input?.focus();
    }
    return null;
  }
  topic = topic.slice(0, 300);
  if (state.topic !== topic) {
    commit((s) => {
      s.topic = topic;
    }, { silent: true });
    pushBoard({ topic });
  }
  return topic;
}

function setPasteInfo(text) {
  const el = $('#paste-info');
  if (!el) return;
  el.textContent = text || '';
  el.classList.toggle('has-text', Boolean(text));
}

function summarizeParse(entries, fallback) {
  const counts = {};
  entries.forEach((e) => {
    counts[e.agentId] = (counts[e.agentId] || 0) + 1;
  });
  const names = agentIds()
    .filter((id) => counts[id])
    .map((id) => `${getAgent(id)?.name || id} ×${counts[id]}`);
  const words = entries.reduce((n, e) => n + e.text.split(/\s+/).filter(Boolean).length, 0);
  return (
    `${entries.length} giliran bicara • ${words} kata • ${names.join(', ')}` +
    (fallback ? ' • pembicara tidak terdeteksi: dialog dibagi bergiliran per paragraf' : '')
  );
}

let pastePreviewTimer = null;
function schedulePastePreview() {
  if (pastePreviewTimer) clearTimeout(pastePreviewTimer);
  pastePreviewTimer = setTimeout(() => {
    pastePreviewTimer = null;
    const raw = ($('#input-paste')?.value || '').trim();
    if (raw.length < 10) {
      setPasteInfo(raw ? 'Tempel teks hasil AI yang lebih lengkap untuk melihat pratinjau.' : '');
      return;
    }
    try {
      const { entries, fallback } = parseMeetingText(raw, state.agents);
      if (!entries.length) {
        setPasteInfo('Belum ada teks yang bisa diputar.');
        return;
      }
      setPasteInfo(`Pratinjau: ${summarizeParse(entries, fallback)}`);
    } catch {
      setPasteInfo('');
    }
  }, 260);
}

async function handleCopyJointPrompt() {
  const topic = ensureTopic();
  if (!topic) return;
  const ok = await copyText(buildJointPrompt(topic, state.agents));
  if (ok) {
    toast('Prompt rapat 4 agen disalin. Tempel ke AI chat gratis pilihanmu, lalu tempel balik hasilnya di kotak "Tempel Hasil AI".', 'success', 'Prompt disalin');
    playSound('success');
  } else {
    toast('Gagal menyalin otomatis. Periksa izin clipboard lalu coba lagi.', 'error');
  }
}

async function handleCopyAgentPrompt(agentId) {
  const agent = getAgent(agentId);
  if (!agent) return;
  const topic = ensureTopic();
  if (!topic) return;
  const ok = await copyText(buildAgentPrompt(topic, agent, state.agents));
  if (ok) {
    toast(`Prompt khusus ${agent.name} (${agent.role}) disalin.`, 'success', 'Prompt disalin');
    playSound('success');
  } else {
    toast('Gagal menyalin otomatis. Periksa izin clipboard lalu coba lagi.', 'error');
  }
}

// ====================== MODE MANUAL: PUTAR HASIL AI ======================

async function handlePlayPaste() {
  if (runtime.session) {
    toast('Masih ada sesi berjalan. Tunggu selesai atau klik "Reset Kantor".', 'warning');
    return;
  }
  const raw = ($('#input-paste')?.value || '').trim();
  if (raw.length < 10) {
    toast('Tempel hasil AI terlebih dahulu di kotak "Tempel Hasil AI".', 'warning', 'Belum ada hasil');
    $('#input-paste')?.focus();
    return;
  }
  const topic = ensureTopic();
  if (!topic) return;

  const { entries, fallback } = parseMeetingText(raw, state.agents);
  if (!entries.length) {
    toast('Tidak ada teks yang bisa diputar dari hasil tempelan.', 'warning');
    return;
  }
  const normalized = entries.map((e) => ({ agentId: validAgentId(e.agentId), text: String(e.text || '').trim() })).filter((e) => e.text);
  if (!normalized.length) {
    toast('Tidak ada teks yang bisa diputar dari hasil tempelan.', 'warning');
    return;
  }
  setPasteInfo(summarizeParse(normalized, fallback));

  const added = addFactsFromText(raw);
  if (added > 0) toast(`${added} item cek fakta diekstrak dari hasil tempelan.`, 'info', 'Cek Fakta');

  await runScriptedSession('playback', normalized);
}

// ====================== MODE DEMO ======================

async function handleDemo() {
  if (runtime.session) {
    toast('Masih ada sesi berjalan. Tunggu selesai atau klik "Reset Kantor".', 'warning');
    return;
  }
  const topic = ensureTopic({ allowDefault: true });
  if (!topic) return;
  const entries = buildDemoScript(topic).map((e) => ({ agentId: validAgentId(e.agentId), text: e.text }));
  toast('Demo otomatis dimulai: 4 agen berjalan ke meja rapat dan berdiskusi bergiliran.', 'info', 'Demo Otomatis');
  await runScriptedSession('demo', entries);
}

function handleDemoStop() {
  if (!runtime.session || runtime.session.type !== 'demo') return;
  stopActiveSession('Dihentikan');
}

// ====================== MODE OLLAMA LOKAL ======================

function updateOllamaStatus(stateKey, message) {
  const el = $('#ollama-status');
  if (!el) return;
  el.dataset.state = stateKey;
  const msgEl = el.querySelector('.ollama-status-text');
  if (msgEl) msgEl.textContent = message;
  else el.textContent = message;
}

function persistOllamaSettings() {
  const url = ($('#input-ollama-url')?.value || '').trim().slice(0, 200);
  const model = ($('#input-ollama-model')?.value || '').trim().slice(0, 80);
  commit((s) => {
    if (/^https?:\/\//i.test(url)) s.settings.ollama.baseUrl = url;
    if (model) s.settings.ollama.model = model;
  }, { silent: true });
}

async function handleCheckOllama() {
  persistOllamaSettings();
  const baseUrl = ($('#input-ollama-url')?.value || '').trim();
  const model = ($('#input-ollama-model')?.value || '').trim();
  if (!/^https?:\/\//i.test(baseUrl)) {
    updateOllamaStatus('error', 'Base URL harus diawali http:// atau https://. Contoh: http://localhost:11434');
    toast('Base URL Ollama tidak valid.', 'warning');
    return;
  }
  const btn = $('#btn-check-ollama');
  if (btn) btn.disabled = true;
  updateOllamaStatus('checking', `Mengecek koneksi ke ${baseUrl} …`);
  const result = await checkOllama(baseUrl);
  if (btn) btn.disabled = false;

  if (result.ok) {
    const modelMissing = Boolean(model) && result.models.length > 0 && !result.models.some((m) => m === model || m.split(':')[0] === model);
    if (modelMissing) {
      updateOllamaStatus('error', `${result.message} Model "${model}" belum terlihat di daftar — jalankan: ollama pull ${model}`);
      toast(`Terhubung, tetapi model "${model}" belum terpasang. Jalankan: ollama pull ${model}`, 'warning', 'Model belum ada');
      playSound('error');
    } else {
      const suffix = model ? ` Model aktif: ${model}.` : '';
      updateOllamaStatus('ok', `${result.message}${suffix}`);
      toast('Koneksi ke Ollama berhasil.', 'success', 'Terhubung');
      playSound('success');
    }
  } else {
    updateOllamaStatus('error', result.message);
    toast('Tidak dapat terhubung ke Ollama. Mode Manual Rp 0 tetap bisa dipakai tanpa koneksi.', 'error', 'Koneksi gagal');
    playSound('error');
  }
}

async function handleRunOllama() {
  if (runtime.session) {
    toast('Masih ada sesi berjalan. Tunggu selesai atau klik "Reset Kantor".', 'warning');
    return;
  }
  const topic = ensureTopic();
  if (!topic) return;
  const baseUrl = ($('#input-ollama-url')?.value || '').trim();
  const model = ($('#input-ollama-model')?.value || '').trim();
  if (!/^https?:\/\//i.test(baseUrl)) {
    updateOllamaStatus('error', 'Base URL harus diawali http:// atau https://. Contoh: http://localhost:11434');
    toast('Base URL Ollama tidak valid.', 'warning');
    $('#input-ollama-url')?.focus();
    return;
  }
  if (!model) {
    updateOllamaStatus('error', 'Nama model belum diisi. Contoh: llama3.2:1b');
    toast('Isi nama model Ollama terlebih dahulu.', 'warning');
    $('#input-ollama-model')?.focus();
    return;
  }
  commit((s) => {
    s.settings.ollama.baseUrl = baseUrl.slice(0, 200);
    s.settings.ollama.model = model.slice(0, 80);
  }, { silent: true });
  updateOllamaStatus('checking', `Menjalankan rapat live dengan model ${model} di ${baseUrl} …`);
  const result = await runOllamaSession(topic, baseUrl, model);
  if (result === 'done') {
    updateOllamaStatus('ok', `Rapat live selesai dengan model ${model}.`);
  }
}

function handleOllamaStop() {
  if (!runtime.session || runtime.session.type !== 'ollama') return;
  stopActiveSession('Dihentikan');
  updateOllamaStatus('idle', 'Rapat live dihentikan oleh pengguna. Klik "Jalankan Rapat Live" untuk mencoba lagi.');
}

// ====================== INTERUPSI & LOG ======================

function openInterruptModal() {
  const input = $('#input-interrupt');
  if (input) input.value = '';
  openModal('modal-interrupt');
  setTimeout(() => input?.focus(), 60);
}

function handleSendInterrupt() {
  const input = $('#input-interrupt');
  const text = (input?.value || '').trim();
  if (text.length < 2) {
    toast('Tulis catatan atau pertanyaan dulu.', 'warning');
    return;
  }
  const msg = { id: uid('msg'), agentId: 'user', text: text.slice(0, 2000), time: timeNow(), source: 'interrupt' };
  commit((s) => {
    s.meeting.messages.push(msg);
  }, { silent: true });
  // Bila log saat ini adalah lanjutan sesi yang sudah tersimpan di Riwayat,
  // ikutkan catatan user agar tidak hilang saat riwayat dimuat kembali.
  if (runtime.lastHistoryId && state.history.some((h) => h.id === runtime.lastHistoryId)) {
    commit((s) => {
      const target = s.history.find((h) => h.id === runtime.lastHistoryId);
      if (target) target.messages.push({ ...msg });
    });
    renderHistory(state.history);
  }
  renderMeetingLog(state.meeting.messages, state.agents);
  if (input) input.value = '';
  closeModal('modal-interrupt');
  playSound('message');
  toast('Catatan user ditambahkan ke log rapat.', 'success', 'Interupsi');
}

async function handleCopyLog() {
  const messages = state.meeting.messages;
  if (!messages.length) {
    toast('Belum ada log rapat untuk disalin.', 'warning');
    return;
  }
  const lines = messages.map((m) => {
    if (m.agentId === 'user') return `[Catatan User ${m.time}] ${m.text}`;
    const agent = getAgent(m.agentId);
    return `[${agent ? agent.name : m.agentId} ${m.time}] ${m.text}`;
  });
  const text = `# Log Rapat — ${state.topic || 'Tanpa topik'}\n\n${lines.join('\n\n')}`;
  const ok = await copyText(text);
  if (ok) {
    toast('Log rapat disalin ke clipboard.', 'success');
    playSound('success');
  } else {
    toast('Gagal menyalin log. Gunakan tombol "Unduh Laporan (.md)".', 'error');
  }
}

function handleDownloadReport() {
  const hasKanban = KANBAN_COLUMNS.some((c) => (state.kanban[c.id] || []).length > 0);
  if (!state.meeting.messages.length && !state.factcheck.length && !hasKanban) {
    toast('Belum ada isi rapat untuk dijadikan laporan.', 'warning');
    return;
  }
  const md = buildMeetingMarkdown(
    {
      topic: state.topic,
      createdAt: Date.now(),
      mode: runtime.lastSessionMode || state.settings.mode,
      meeting: state.meeting,
      kanban: state.kanban,
      factcheck: state.factcheck,
    },
    state.agents,
  );
  const filename = `laporan-rapat-${slugify(state.topic || 'rapat')}-${dateStamp()}.md`;
  if (downloadText(filename, md)) {
    toast(`Laporan diunduh sebagai ${filename}.`, 'success', 'Laporan siap');
    playSound('success');
  } else {
    toast('Gagal mengunduh laporan.', 'error');
  }
}

// ====================== KANBAN ======================

function populateAgentSelect() {
  const sel = $('#input-task-agent');
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = state.agents
    .map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)}</option>`)
    .join('');
  if (state.agents.some((a) => a.id === prev)) sel.value = prev;
}

function handleAddTask(event) {
  event.preventDefault();
  const titleInput = $('#input-task-title');
  const agentSel = $('#input-task-agent');
  const prioSel = $('#input-task-priority');
  const title = (titleInput?.value || '').trim();
  if (title.length < 2) {
    toast('Tulis judul tugas minimal 2 karakter.', 'warning');
    titleInput?.focus();
    return;
  }
  const agentId = state.agents.some((a) => a.id === agentSel?.value) ? agentSel.value : 'manager';
  const priority = PRIORITIES.some((p) => p.value === prioSel?.value) ? prioSel.value : 'sedang';
  const total = KANBAN_COLUMNS.reduce((n, c) => n + (state.kanban[c.id] || []).length, 0);
  if (total >= 150) {
    toast('Daftar tugas sudah penuh (maksimal 150 tugas).', 'warning');
    return;
  }
  commit((s) => {
    s.kanban.plan.unshift({
      id: uid('task'),
      title: title.slice(0, 140),
      agentId,
      priority,
      createdAt: Date.now(),
    });
  }, { silent: true });
  renderKanban(state.kanban, state.agents);
  updateHud();
  if (titleInput) {
    titleInput.value = '';
    titleInput.focus();
  }
  toast('Tugas ditambahkan ke kolom Rencana.', 'success', 'Tugas baru');
}

function handleKanbanClick(event) {
  const btn = event.target.closest?.('button[data-action]');
  if (!btn || btn.disabled) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const from = btn.dataset.col;
  if (!KANBAN_COLUMNS.some((c) => c.id === from)) return;
  const list = state.kanban[from] || [];
  if (!list.some((t) => t.id === id)) return;

  if (action === 'move-task') {
    const fromIdx = KANBAN_COLUMNS.findIndex((c) => c.id === from);
    const toIdx = fromIdx + Number(btn.dataset.dir);
    if (toIdx < 0 || toIdx >= KANBAN_COLUMNS.length) return;
    const to = KANBAN_COLUMNS[toIdx].id;
    commit((s) => {
      const src = s.kanban[from];
      const pos = src.findIndex((t) => t.id === id);
      if (pos < 0) return;
      const [task] = src.splice(pos, 1);
      s.kanban[to].push(task);
    }, { silent: true });
    renderKanban(state.kanban, state.agents);
    syncKanbanAgents();
    updateHud();
  } else if (action === 'delete-task') {
    commit((s) => {
      s.kanban[from] = s.kanban[from].filter((t) => t.id !== id);
    }, { silent: true });
    renderKanban(state.kanban, state.agents);
    syncKanbanAgents();
    updateHud();
    toast('Tugas dihapus.', 'info');
  }
}

// ====================== CEK FAKTA ======================

function addFactsFromText(text) {
  const candidates = extractFactChecks(text);
  if (!candidates.length) return 0;
  const seen = new Set(state.factcheck.map((f) => normalizeFactKey(f.text)));
  const fresh = [];
  candidates.forEach((cand) => {
    const clean = String(cand).trim().slice(0, 400);
    const key = normalizeFactKey(clean);
    if (clean.length < 4 || !key || seen.has(key)) return;
    if (state.factcheck.length + fresh.length >= 250) return;
    seen.add(key);
    fresh.push({ id: uid('fact'), text: clean, done: false, createdAt: Date.now() });
  });
  if (!fresh.length) return 0;
  commit((s) => {
    s.factcheck.push(...fresh);
  }, { silent: true });
  renderFactCheck(state.factcheck);
  updateHud();
  return fresh.length;
}

function handleExtractFacts() {
  const text = state.meeting.messages
    .filter((m) => m.agentId !== 'user')
    .map((m) => m.text)
    .join('\n');
  if (!text.trim()) {
    toast('Log rapat masih kosong. Jalankan rapat atau tempel hasil AI terlebih dahulu.', 'warning');
    return;
  }
  const added = addFactsFromText(text);
  if (added > 0) {
    toast(`${added} item cek fakta diekstrak dari log rapat.`, 'success', 'Cek Fakta');
    playSound('success');
  } else {
    toast('Tidak ditemukan item cek fakta baru di dalam log.', 'info');
  }
}

function handleAddFact(event) {
  event.preventDefault();
  const input = $('#input-fact');
  const text = (input?.value || '').trim();
  if (text.length < 3) {
    toast('Tulis item cek fakta minimal 3 karakter.', 'warning');
    input?.focus();
    return;
  }
  const key = normalizeFactKey(text);
  if (state.factcheck.some((f) => normalizeFactKey(f.text) === key)) {
    toast('Item tersebut sudah ada di daftar.', 'info');
    return;
  }
  if (state.factcheck.length >= 250) {
    toast('Daftar cek fakta sudah penuh (maksimal 250 item).', 'warning');
    return;
  }
  commit((s) => {
    s.factcheck.push({ id: uid('fact'), text: text.slice(0, 400), done: false, createdAt: Date.now() });
  }, { silent: true });
  renderFactCheck(state.factcheck);
  updateHud();
  if (input) input.value = '';
  toast('Item cek fakta ditambahkan.', 'success');
}

function handleFactToggle(event) {
  const input = event.target.closest?.('input[data-action="toggle-fact"]');
  if (!input) return;
  const id = input.dataset.id;
  const checked = Boolean(input.checked);
  commit((s) => {
    const fact = s.factcheck.find((f) => f.id === id);
    if (fact) fact.done = checked;
  }, { silent: true });
  renderFactCheck(state.factcheck);
  updateHud();
}

function handleFactDelete(event) {
  const btn = event.target.closest?.('button[data-action="delete-fact"]');
  if (!btn) return;
  const id = btn.dataset.id;
  commit((s) => {
    s.factcheck = s.factcheck.filter((f) => f.id !== id);
  }, { silent: true });
  renderFactCheck(state.factcheck);
  updateHud();
  toast('Item cek fakta dihapus.', 'info');
}

async function handleCopyFacts() {
  if (!state.factcheck.length) {
    toast('Belum ada checklist untuk disalin.', 'warning');
    return;
  }
  const lines = state.factcheck.map((f) => `- [${f.done ? 'x' : ' '}] ${f.text}`);
  const text = `Checklist Cek Fakta — ${state.topic || 'Tanpa topik'}\n\n${lines.join('\n')}`;
  const ok = await copyText(text);
  if (ok) {
    toast(`${state.factcheck.length} item checklist disalin ke clipboard.`, 'success');
    playSound('success');
  } else {
    toast('Gagal menyalin checklist.', 'error');
  }
}

// ====================== RIWAYAT & BACKUP ======================

async function loadHistoryItem(item) {
  if (runtime.session) {
    toast('Hentikan sesi yang sedang berjalan terlebih dahulu (klik "Reset Kantor").', 'warning');
    return;
  }
  runtime.kanbanWorking.clear();
  runtime.lastHistoryId = item.id;
  commit((s) => {
    s.topic = item.topic || s.topic;
    s.meeting.messages = item.messages.map((m) => ({ ...m }));
  }, { silent: true });
  setInput('#input-topic', state.topic);
  renderMeetingLog(state.meeting.messages, state.agents);
  setActiveTab('rapat');
  pushBoard({
    topic: state.topic,
    status: 'Riwayat Dimuat',
    progress: 1,
    activeAgentId: null,
    modeLabel: MODE_LABELS[state.settings.mode],
  });
  if (runtime.scene) runtime.scene.setMeetingActive(true);

  const token = {};
  runtime.walkToken = token;
  agentIds().forEach((id) => setAgentRuntime(id, 'walking', ''));
  await runtime.scene.goAllTo('meeting');
  if (runtime.walkToken !== token) return;
  runtime.walkToken = null;
  agentIds().forEach((id) => {
    const spoke = item.messages.some((m) => m.agentId === id);
    setAgentRuntime(id, spoke ? 'done' : 'idle', '');
  });
  updateHud();
  toast('Riwayat dimuat ke log rapat dan diputar ulang di kantor 3D.', 'success', 'Riwayat dimuat');
  playSound('open');
}

async function handleHistoryClick(event) {
  const btn = event.target.closest?.('button[data-action]');
  if (!btn) return;
  const id = btn.dataset.id;
  const item = state.history.find((h) => h.id === id);
  if (!item) return;

  if (btn.dataset.action === 'load-history') {
    await loadHistoryItem(item);
  } else if (btn.dataset.action === 'delete-history') {
    const ok = await confirmDialog({
      title: 'Hapus riwayat?',
      message: `Riwayat "${item.title}" akan dihapus permanen dari browser ini.`,
      confirmText: 'Hapus',
      cancelText: 'Batal',
      danger: true,
    });
    if (!ok) return;
    commit((s) => {
      s.history = s.history.filter((h) => h.id !== id);
    }, { silent: true });
    renderHistory(state.history);
    toast('Riwayat dihapus.', 'info');
  }
}

function handleExportBackup() {
  const filename = `danial-3d-office-backup-${dateStamp()}.json`;
  if (downloadText(filename, buildBackup(), 'application/json;charset=utf-8')) {
    toast(`Backup diunduh sebagai ${filename}.`, 'success', 'Backup dibuat');
    playSound('success');
  } else {
    toast('Gagal membuat berkas backup.', 'error');
  }
}

async function handleImportFile(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  if (file.size > 3 * 1024 * 1024) {
    toast('Ukuran berkas backup terlalu besar (maksimal 3 MB).', 'error');
    return;
  }
  try {
    const text = await file.text();
    cancelSession();
    const result = importBackup(text);
    if (!result.ok) {
      toast(result.message, 'error', 'Import gagal');
      playSound('error');
      return;
    }
    await applyLoadedState();
    toast(result.message, 'success', 'Backup dipulihkan');
    playSound('success');
  } catch (err) {
    console.error('Import backup gagal:', err);
    toast('Gagal membaca berkas backup.', 'error');
  }
}

async function handleResetAll() {
  const ok = await confirmDialog({
    title: 'Reset semua data?',
    message:
      'Seluruh topik, log rapat, tugas Kanban, checklist cek fakta, riwayat, dan pengaturan agen akan dihapus dari browser ini. Tindakan ini tidak dapat dibatalkan.',
    confirmText: 'Ya, hapus semua',
    cancelText: 'Batal',
    danger: true,
  });
  if (!ok) return;
  cancelSession();
  resetAllData();
  await applyLoadedState({ clearPaste: true });
  toast('Semua data berhasil direset ke kondisi awal.', 'success', 'Data direset');
  playSound('success');
}

// ====================== PANEL & PENGATURAN TAMPILAN ======================

function togglePanel(side) {
  const panel = document.getElementById(side === 'left' ? 'panel-left' : 'panel-right');
  const btn = document.getElementById(side === 'left' ? 'btn-toggle-left' : 'btn-toggle-right');
  if (!panel) return;
  const otherSide = side === 'left' ? 'right' : 'left';
  const other = document.getElementById(otherSide === 'left' ? 'panel-left' : 'panel-right');
  const otherBtn = document.getElementById(otherSide === 'left' ? 'btn-toggle-left' : 'btn-toggle-right');

  if (isMobileLayout()) {
    const willOpen = !panel.classList.contains('open');
    panel.classList.toggle('open', willOpen);
    btn?.classList.toggle('active', willOpen);
    btn?.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    if (willOpen) {
      other?.classList.remove('open');
      otherBtn?.classList.remove('active');
      otherBtn?.setAttribute('aria-expanded', 'false');
      if (side === 'right') revealActiveTab();
    }
  } else {
    const willClose = !panel.classList.contains('closed');
    panel.classList.toggle('closed', willClose);
    btn?.classList.toggle('active', !willClose);
    btn?.setAttribute('aria-expanded', willClose ? 'false' : 'true');
  }
  playSound('click');
}

function closePanel(side) {
  const panel = document.getElementById(side === 'left' ? 'panel-left' : 'panel-right');
  const btn = document.getElementById(side === 'left' ? 'btn-toggle-left' : 'btn-toggle-right');
  if (!panel) return;
  panel.classList.remove('open');
  if (!isMobileLayout()) panel.classList.add('closed');
  btn?.classList.remove('active');
  btn?.setAttribute('aria-expanded', 'false');
}

function syncPanelButtons() {
  if (isMobileLayout()) {
    ['panel-left', 'panel-right'].forEach((id) => document.getElementById(id)?.classList.remove('open', 'closed'));
    ['btn-toggle-left', 'btn-toggle-right'].forEach((id) => {
      const b = document.getElementById(id);
      b?.classList.remove('active');
      b?.setAttribute('aria-expanded', 'false');
    });
  } else {
    ['panel-left', 'panel-right'].forEach((id) => {
      const p = document.getElementById(id);
      if (!p) return;
      p.classList.remove('open', 'closed');
    });
    ['btn-toggle-left', 'btn-toggle-right'].forEach((id) => {
      const b = document.getElementById(id);
      b?.classList.add('active');
      b?.setAttribute('aria-expanded', 'true');
    });
  }
}

function updateTopToggles() {
  const perf = $('#btn-perf');
  if (perf) {
    const on = Boolean(state.settings.perfMode);
    perf.classList.toggle('active', on);
    perf.setAttribute('aria-pressed', on ? 'true' : 'false');
    const label = perf.querySelector('.toggle-label');
    if (label) label.textContent = on ? 'Perf Hemat: ON' : 'Perf Hemat';
  }
  const sound = $('#btn-sound');
  if (sound) {
    const on = Boolean(state.settings.sound);
    sound.classList.toggle('active', on);
    sound.setAttribute('aria-pressed', on ? 'true' : 'false');
    const label = sound.querySelector('.toggle-label');
    if (label) label.textContent = on ? 'Suara: ON' : 'Suara: OFF';
  }
}

function handlePerfToggle() {
  const next = !state.settings.perfMode;
  commit((s) => {
    s.settings.perfMode = next;
  }, { silent: true });
  if (runtime.scene) runtime.scene.setPerfMode(next);
  updateTopToggles();
  toast(
    next
      ? 'Mode Hemat Performa aktif: bayangan dimatikan, resolusi diturunkan, animasi dekorasi dikurangi.'
      : 'Mode Hemat Performa nonaktif: kualitas grafis kembali penuh.',
    'info',
    'Performa',
  );
}

function handleSoundToggle() {
  const next = !state.settings.sound;
  commit((s) => {
    s.settings.sound = next;
  }, { silent: true });
  setAudioEnabled(next);
  updateTopToggles();
  if (next) playSound('click');
  toast(next ? 'Efek suara diaktifkan.' : 'Efek suara dibisukan.', 'info', 'Suara');
}

function handleSpeedChange() {
  const sel = $('#select-speed');
  const val = Number(sel?.value);
  const speed = SPEED_OPTIONS.some((o) => o.value === val) ? val : 1;
  commit((s) => {
    s.settings.speed = speed;
  }, { silent: true });
  if (speed === 0 && runtime.session) runtime.session.skip = true;
  const label = SPEED_OPTIONS.find((o) => o.value === speed)?.label || '1x';
  toast(`Kecepatan pemutaran: ${label}.`, 'info', 'Kecepatan');
}

function populateStaticSelects() {
  const speed = $('#select-speed');
  if (speed) {
    speed.innerHTML = SPEED_OPTIONS.map((o) => `<option value="${o.value}">${escapeHtml(o.label)}</option>`).join('');
    speed.value = String(state.settings.speed);
  }
  const prio = $('#input-task-priority');
  if (prio) {
    prio.innerHTML = PRIORITIES.map((p) => `<option value="${escapeHtml(p.value)}">${escapeHtml(p.label)}</option>`).join('');
    prio.value = 'sedang';
  }
  populateAgentSelect();
}

function applyRuntimeSettings() {
  setAudioEnabled(Boolean(state.settings.sound));
  if (runtime.scene) runtime.scene.setPerfMode(Boolean(state.settings.perfMode));
  updateTopToggles();
  renderModeSwitch(state.settings.mode);
  setInput('#input-topic', state.topic);
  setInput('#input-ollama-url', state.settings.ollama.baseUrl);
  setInput('#input-ollama-model', state.settings.ollama.model);
  const speed = $('#select-speed');
  if (speed) speed.value = String(state.settings.speed);
  renderAgentChips(state.agents);
  populateAgentSelect();
}

// ====================== MODAL PENGATURAN AGEN ======================

function updateAgentPromptPreview() {
  const preview = $('#agent-prompt-preview');
  if (!preview) return;
  const draft = readAgentForm(runtime.selectedAgentId);
  const topicInput = $('#input-topic');
  const topic = (topicInput?.value || state.topic || '').trim() || '(topik belum diisi)';
  const others = state.agents.map((a) => (a.id === draft.id ? draft : a));
  preview.textContent = buildAgentPrompt(topic, draft, others);
}

function readAgentForm(id) {
  const base = getAgent(id) || { ...(AGENT_DEFAULTS.find((a) => a.id === id) || AGENT_DEFAULTS[0]) };
  const name = ($('#set-agent-name')?.value || '').trim();
  const role = ($('#set-agent-role')?.value || '').trim();
  const focus = ($('#set-agent-focus')?.value || '').trim();
  const instruction = ($('#set-agent-instruction')?.value || '').trim();
  const colorRaw = ($('#set-agent-color')?.value || '').trim();
  const color = /^#[0-9a-f]{6}$/i.test(colorRaw) ? colorRaw.toLowerCase() : base.color;
  return { ...base, name, role, focus, instruction, color };
}

function fillAgentEditor(id) {
  const agent = getAgent(id);
  if (!agent) return;
  runtime.selectedAgentId = id;
  renderAgentPicker(state.agents, id);

  const info = $('#agent-status-info');
  if (info) {
    const st = runtime.statuses[id] || { status: 'idle', message: '' };
    const label = STATUS_LABELS[st.status] || 'Siaga';
    info.textContent = `Status saat ini: ${label}${st.message ? ` — ${st.message}` : ''}`;
  }
  setInput('#set-agent-name', agent.name);
  setInput('#set-agent-role', agent.role);
  setInput('#set-agent-focus', agent.focus);
  setInput('#set-agent-instruction', agent.instruction);
  setInput('#set-agent-color', agent.color);
  const colorValue = $('#set-agent-color-value');
  if (colorValue) colorValue.textContent = agent.color.toUpperCase();
  updateAgentPromptPreview();
}

function openAgentModal(id) {
  if (!getAgent(id)) return;
  fillAgentEditor(id);
  openModal('modal-agents');
  playSound('open');
}

function refreshAgentViews(id, { keepEditorOpen = false } = {}) {
  const saved = getAgent(id);
  if (!saved) return;
  if (runtime.scene) runtime.scene.refreshAgent(sceneCfg(saved));
  renderAgentChips(state.agents);
  populateAgentSelect();
  renderTeamList(state.agents, runtime.statuses);
  renderKanban(state.kanban, state.agents);
  renderMeetingLog(state.meeting.messages, state.agents);
  renderFallbackTeam();
  if (keepEditorOpen) fillAgentEditor(id);
  else if ($('#modal-agents')?.classList.contains('modal--open')) fillAgentEditor(runtime.selectedAgentId);
  pushBoard({ topic: state.topic });
}

function handleSaveAgent() {
  const id = runtime.selectedAgentId;
  const current = getAgent(id);
  if (!current) return;
  const draft = readAgentForm(id);
  const errors = [];
  if (draft.name.length < 2 || draft.name.length > 24) errors.push('Nama agen harus 2–24 karakter.');
  if (draft.role.length < 2 || draft.role.length > 44) errors.push('Fokus peran harus 2–44 karakter.');
  if (draft.focus.length < 2 || draft.focus.length > 220) errors.push('Deskripsi fokus harus 2–220 karakter.');
  if (draft.instruction.length < 2 || draft.instruction.length > 800) errors.push('Instruksi khusus harus 2–800 karakter.');
  if (!/^#[0-9a-f]{6}$/i.test(draft.color)) errors.push('Warna aksen harus berformat hex 6 digit, misalnya #f59e0b.');
  if (errors.length) {
    toast(errors[0], 'warning', 'Periksa isian');
    return;
  }
  commit((s) => {
    const target = s.agents.find((a) => a.id === id);
    if (!target) return;
    target.name = draft.name;
    target.role = draft.role;
    target.focus = draft.focus;
    target.instruction = draft.instruction;
    target.color = draft.color;
  }, { silent: true });
  refreshAgentViews(id);
  closeModal('modal-agents');
  playSound('success');
  toast(`${draft.name} diperbarui. Nama, warna 3D, dan prompt langsung memakai pengaturan baru.`, 'success', 'Agen disimpan');
}

async function handleResetAgent() {
  const id = runtime.selectedAgentId;
  const def = AGENT_DEFAULTS.find((a) => a.id === id);
  const current = getAgent(id);
  if (!def || !current) return;
  const ok = await confirmDialog({
    title: 'Reset agen ke bawaan?',
    message: `Nama, peran, fokus, instruksi, dan warna ${current.name} akan dikembalikan ke pengaturan awal.`,
    confirmText: 'Reset Agen',
    cancelText: 'Batal',
    danger: true,
  });
  if (!ok) return;
  commit((s) => {
    const target = s.agents.find((a) => a.id === id);
    if (!target) return;
    target.name = def.name;
    target.role = def.role;
    target.focus = def.focus;
    target.instruction = def.instruction;
    target.color = def.color;
  }, { silent: true });
  refreshAgentViews(id, { keepEditorOpen: true });
  playSound('success');
  toast(`${def.name} dikembalikan ke pengaturan bawaan.`, 'success', 'Agen direset');
}

function handleAgentClick(id) {
  if (runtime.scene) runtime.scene.focusAgent(id);
  openAgentModal(id);
}

// ====================== INISIALISASI ADEGAN 3D ======================

function setupFallback(message) {
  if (runtime.scene && !runtime.scene.stub) {
    try {
      runtime.scene.dispose();
    } catch {
      // abaikan
    }
  }
  runtime.scene = createSceneStub();
  runtime.sceneReady = false;
  document.body.classList.add('no-3d');
  const fb = $('#webgl-fallback');
  if (fb) fb.classList.remove('hidden');
  const msgEl = $('#fallback-message');
  if (msgEl) msgEl.textContent = message;
  $$('.cam-btn').forEach((b) => {
    b.disabled = true;
  });
  renderFallbackTeam();
  const loading = $('#loading-overlay');
  if (loading) loading.classList.add('hidden');
}

async function initScene() {
  const container = $('#viewport');
  const labelsLayer = $('#labels');
  const loading = $('#loading-overlay');

  let mod;
  try {
    const timeout = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Waktu memuat modul 3D habis (CDN tidak merespons).')), 15000);
    });
    mod = await Promise.race([import('./scene3d.js'), timeout]);
  } catch (err) {
    console.warn('Modul 3D gagal dimuat:', err);
    setupFallback(
      'Modul 3D (Three.js) gagal dimuat dari CDN. Periksa koneksi internet lalu muat ulang halaman. Semua fitur riset, Kanban, Cek Fakta, dan Riwayat tetap berfungsi.',
    );
    toast('Kantor 3D tidak dapat dimuat. Aplikasi berjalan dalam mode 2D.', 'warning', 'Mode 2D');
    return;
  }

  try {
    runtime.scene = mod.initScene3D({
      container,
      labelsLayer,
      onAgentClick: (id) => handleAgentClick(id),
    });
    runtime.sceneReady = true;
    document.body.classList.remove('no-3d');
    const fb = $('#webgl-fallback');
    if (fb) fb.classList.add('hidden');

    state.agents.forEach((a) => runtime.scene.refreshAgent(sceneCfg(a)));
    agentIds().forEach((id) => {
      const st = runtime.statuses[id] || { status: 'idle', message: '' };
      runtime.scene.setAgentStatus(id, st.status, st.message);
    });
    runtime.scene.setPerfMode(Boolean(state.settings.perfMode));
    pushBoard({
      topic: state.topic,
      status: 'Standby',
      progress: 0,
      activeAgentId: null,
      modeLabel: MODE_LABELS[state.settings.mode],
    });
    syncKanbanAgents();
  } catch (err) {
    console.error('Gagal inisialisasi adegan 3D:', err);
    runtime.scene = null;
    setupFallback(
      err?.message ||
        'WebGL tidak didukung atau diblokir di browser ini. Aktifkan akselerasi grafis atau gunakan browser modern. Semua fitur riset tetap berfungsi dalam mode 2D.',
    );
    toast('Kantor 3D tidak tersedia. Aplikasi berjalan dalam mode 2D.', 'warning', 'Mode 2D');
  } finally {
    if (loading) loading.classList.add('hidden');
  }
}

// ====================== MUAT ULANG STATE KE SELURUH UI ======================

async function applyLoadedState({ clearPaste = false } = {}) {
  cancelSession();
  runtime.walkToken = null;
  runtime.kanbanWorking.clear();
  runtime.lastSessionMode = state.settings.mode;
  runtime.lastHistoryId = null;
  if (runtime.scene) runtime.scene.setMeetingActive(false);

  populateStaticSelects();
  applyRuntimeSettings();

  if (clearPaste) {
    setInput('#input-paste', '');
    setPasteInfo('');
  }

  agentIds().forEach((id) => {
    runtime.statuses[id] = { status: 'idle', message: '' };
    if (runtime.scene) runtime.scene.setAgentStatus(id, 'idle', '');
  });
  state.agents.forEach((a) => {
    if (runtime.scene) runtime.scene.refreshAgent(sceneCfg(a));
  });

  renderTeamList(state.agents, runtime.statuses);
  renderMeetingLog(state.meeting.messages, state.agents);
  renderKanban(state.kanban, state.agents);
  renderFactCheck(state.factcheck);
  renderHistory(state.history);
  renderFallbackTeam();
  pushBoard({
    topic: state.topic,
    status: 'Standby',
    progress: 0,
    activeAgentId: null,
    modeLabel: MODE_LABELS[state.settings.mode],
  });
  updateSessionControls();
  updateHud();

  if (runtime.sceneReady) {
    await returnAgentsToDesks();
  } else {
    syncKanbanAgents();
  }
}

// ====================== EVENT BINDING ======================

function handleTopicInput() {
  const input = $('#input-topic');
  if (!input) return;
  const value = input.value.slice(0, 300);
  commit((s) => {
    s.topic = value;
  }, { silent: true });
  pushBoard({ topic: value.trim() });
  if ($('#modal-agents')?.classList.contains('modal--open')) updateAgentPromptPreview();
}

function handleModeSwitch(mode) {
  if (!['manual', 'demo', 'ollama'].includes(mode)) return;
  commit((s) => {
    s.settings.mode = mode;
  }, { silent: true });
  renderModeSwitch(mode);
  if (!runtime.session) pushBoard({ modeLabel: MODE_LABELS[mode] || 'Manual Rp 0' });
}

function handleAgentFieldInput() {
  const colorRaw = ($('#set-agent-color')?.value || '').trim();
  const colorValue = $('#set-agent-color-value');
  if (colorValue && /^#[0-9a-f]{6}$/i.test(colorRaw)) colorValue.textContent = colorRaw.toUpperCase();
  updateAgentPromptPreview();
}

function bindEvents() {
  // Panel & topbar
  $('#btn-toggle-left')?.addEventListener('click', () => togglePanel('left'));
  $('#btn-toggle-right')?.addEventListener('click', () => togglePanel('right'));
  $('#btn-close-left')?.addEventListener('click', () => closePanel('left'));
  $('#btn-close-right')?.addEventListener('click', () => closePanel('right'));
  $('#btn-perf')?.addEventListener('click', handlePerfToggle);
  $('#btn-sound')?.addEventListener('click', handleSoundToggle);
  $('#btn-open-agents')?.addEventListener('click', () => openAgentModal(runtime.selectedAgentId || 'manager'));

  // Kamera
  $$('.cam-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.preset || 'iso';
      if (runtime.scene) runtime.scene.setCameraPreset(preset);
      $$('.cam-btn').forEach((b) => b.classList.toggle('active', b === btn));
      playSound('click');
    });
  });

  // Tab & tim
  $('#tab-bar')?.addEventListener('click', (event) => {
    const tab = event.target.closest?.('.tab[data-tab]');
    if (!tab) return;
    setActiveTab(tab.dataset.tab);
    playSound('click');
  });
  $('#team-list')?.addEventListener('click', (event) => {
    const card = event.target.closest?.('[data-team-agent]');
    if (!card) return;
    handleAgentClick(card.dataset.teamAgent);
  });

  // Rapat: topik, mode, prompt, tempelan
  $('#input-topic')?.addEventListener('input', handleTopicInput);
  $('#mode-switch')?.addEventListener('click', (event) => {
    const btn = event.target.closest?.('.seg-btn[data-mode]');
    if (!btn) return;
    handleModeSwitch(btn.dataset.mode);
  });
  $('#btn-copy-joint')?.addEventListener('click', handleCopyJointPrompt);
  $('#agent-chips')?.addEventListener('click', (event) => {
    const btn = event.target.closest?.('[data-copy-agent]');
    if (!btn) return;
    handleCopyAgentPrompt(btn.dataset.copyAgent);
  });
  $('#input-paste')?.addEventListener('input', schedulePastePreview);
  $('#select-speed')?.addEventListener('change', handleSpeedChange);
  $('#btn-play')?.addEventListener('click', handlePlayPaste);
  $('#btn-pause')?.addEventListener('click', togglePause);
  $('#btn-reset-office')?.addEventListener('click', () => {
    resetOffice();
  });

  // Mode demo
  $('#btn-demo')?.addEventListener('click', handleDemo);
  $('#btn-demo-stop')?.addEventListener('click', handleDemoStop);

  // Mode Ollama
  $('#input-ollama-url')?.addEventListener('change', persistOllamaSettings);
  $('#input-ollama-model')?.addEventListener('change', persistOllamaSettings);
  $('#btn-check-ollama')?.addEventListener('click', handleCheckOllama);
  $('#btn-run-ollama')?.addEventListener('click', handleRunOllama);
  $('#btn-ollama-stop')?.addEventListener('click', handleOllamaStop);

  // Log rapat
  $('#btn-interrupt')?.addEventListener('click', openInterruptModal);
  $('#btn-send-interrupt')?.addEventListener('click', handleSendInterrupt);
  $('#input-interrupt')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      handleSendInterrupt();
    }
  });
  $('#btn-copy-log')?.addEventListener('click', handleCopyLog);
  $('#btn-download-report')?.addEventListener('click', handleDownloadReport);

  // Kanban
  $('#task-form')?.addEventListener('submit', handleAddTask);
  $('#kanban-board')?.addEventListener('click', handleKanbanClick);

  // Cek Fakta
  $('#btn-extract-facts')?.addEventListener('click', handleExtractFacts);
  $('#fact-form')?.addEventListener('submit', handleAddFact);
  $('#fact-list')?.addEventListener('change', handleFactToggle);
  $('#fact-list')?.addEventListener('click', handleFactDelete);
  $('#btn-copy-facts')?.addEventListener('click', handleCopyFacts);

  // Riwayat & backup
  $('#btn-export-backup')?.addEventListener('click', handleExportBackup);
  $('#btn-import-backup')?.addEventListener('click', () => $('#input-import-backup')?.click());
  $('#input-import-backup')?.addEventListener('change', handleImportFile);
  $('#btn-reset-all')?.addEventListener('click', handleResetAll);
  $('#history-list')?.addEventListener('click', handleHistoryClick);

  // Modal agen
  $('#agent-picker')?.addEventListener('click', (event) => {
    const btn = event.target.closest?.('[data-agent-id]');
    if (!btn) return;
    fillAgentEditor(btn.dataset.agentId);
  });
  ['#set-agent-name', '#set-agent-role', '#set-agent-focus', '#set-agent-instruction', '#set-agent-color'].forEach((sel) => {
    $(sel)?.addEventListener('input', handleAgentFieldInput);
  });
  $('#btn-save-agent')?.addEventListener('click', handleSaveAgent);
  $('#btn-reset-agent')?.addEventListener('click', handleResetAgent);

  // Efek suara klik untuk semua tombol
  document.addEventListener('click', (event) => {
    const btn = event.target.closest?.('button');
    if (btn && !btn.disabled) playSound('click');
  });

  // Simpan paksa saat halaman ditutup
  window.addEventListener('beforeunload', flushSave);
  window.addEventListener('pagehide', flushSave);

  // Transisi breakpoint desktop ↔ mobile
  const onBreakpointChange = () => {
    ['panel-left', 'panel-right'].forEach((id) => document.getElementById(id)?.classList.remove('open', 'closed'));
    syncPanelButtons();
  };
  if (typeof mobileQuery.addEventListener === 'function') mobileQuery.addEventListener('change', onBreakpointChange);
  else if (typeof mobileQuery.addListener === 'function') mobileQuery.addListener(onBreakpointChange);
}

// ====================== BOOT ======================

function renderAll() {
  renderTeamList(state.agents, runtime.statuses);
  renderMeetingLog(state.meeting.messages, state.agents);
  renderKanban(state.kanban, state.agents);
  renderFactCheck(state.factcheck);
  renderHistory(state.history);
  renderAgentChips(state.agents);
  populateAgentSelect();
  setActiveTab('rapat');
  updateHud();
  renderFallbackTeam();
}

function init() {
  initStore();
  initAudio(Boolean(state.settings.sound));
  initToasts($('#toasts'));
  initModalSystem();

  AGENT_DEFAULTS.forEach((a) => {
    runtime.statuses[a.id] = { status: 'idle', message: '' };
  });
  runtime.lastSessionMode = state.settings.mode;

  populateStaticSelects();
  applyRuntimeSettings();
  bindEvents();
  renderAll();
  syncPanelButtons();
  updateSessionControls();
  setPasteInfo('');
  updateOllamaStatus('idle', 'Belum dicek. Pastikan Ollama berjalan, lalu klik "Cek Koneksi".');

  // Tampilkan kembali pratinjau tempelan bila ada
  const pasteEl = $('#input-paste');
  if (pasteEl && pasteEl.value.trim()) schedulePastePreview();

  initScene();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
