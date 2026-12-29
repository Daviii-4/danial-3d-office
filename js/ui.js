// ============================================================
// DANIAL 3D AI Office — Lapisan UI (HUD, panel, toast, modal)
// ============================================================
import {
  STATUS_LABELS,
  KANBAN_COLUMNS,
  PRIORITIES,
  MODE_LABELS,
} from './config.js';

// ====================== UTILITAS ======================

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(ts) {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts || Date.now()));
  } catch {
    return new Date(ts || Date.now()).toLocaleString();
  }
}

export async function copyText(text) {
  const value = String(text ?? '');
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // lanjut ke fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function downloadText(filename, text, mime = 'text/markdown;charset=utf-8') {
  try {
    const blob = new Blob([String(text ?? '')], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch (err) {
    console.error('Gagal mengunduh:', err);
    return false;
  }
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function initialOf(name) {
  const s = String(name ?? '').trim();
  return s ? s.charAt(0).toUpperCase() : '?';
}

// ====================== TOAST ======================

let toastRoot = null;
const TOAST_ICONS = { success: '✓', error: '✕', warning: '!', info: 'i' };
const TOAST_TITLES = { success: 'Berhasil', error: 'Gagal', warning: 'Perhatian', info: 'Info' };

export function initToasts(container) {
  toastRoot = container;
}

export function toast(message, type = 'info', title = '') {
  if (!toastRoot) return;
  const kind = ['success', 'error', 'warning', 'info'].includes(type) ? type : 'info';
  const node = document.createElement('div');
  node.className = `toast toast--${kind}`;
  node.setAttribute('role', 'status');

  const icon = document.createElement('span');
  icon.className = 'toast-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = TOAST_ICONS[kind];

  const body = document.createElement('div');
  body.className = 'toast-body';
  const heading = document.createElement('p');
  heading.className = 'toast-title';
  heading.textContent = title || TOAST_TITLES[kind];
  const text = document.createElement('p');
  text.className = 'toast-message';
  text.textContent = String(message ?? '');
  body.append(heading, text);

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast-close';
  close.setAttribute('aria-label', 'Tutup notifikasi');
  close.textContent = '×';

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    node.classList.add('leaving');
    setTimeout(() => node.remove(), 230);
  };
  close.addEventListener('click', dismiss);

  node.append(icon, body, close);
  toastRoot.appendChild(node);
  while (toastRoot.children.length > 5) toastRoot.firstElementChild.remove();
  setTimeout(dismiss, kind === 'error' ? 5600 : 4000);
}

// ====================== MODAL ======================

export function initModalSystem() {
  document.addEventListener('click', (event) => {
    const closer = event.target.closest?.('[data-modal-close]');
    if (closer) {
      const modal = closer.closest('.modal');
      if (modal && modal.id) closeModal(modal.id);
      return;
    }
    if (event.target.classList?.contains('modal') && event.target.id) {
      closeModal(event.target.id);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = [...document.querySelectorAll('.modal.modal--open')].pop();
    if (open && open.id) closeModal(open.id);
  });
}

export function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add('modal--open');
  modal.setAttribute('aria-hidden', 'false');
}

export function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.remove('modal--open');
  modal.setAttribute('aria-hidden', 'true');
}

export function confirmDialog({
  title = 'Konfirmasi',
  message = '',
  confirmText = 'Ya, lanjutkan',
  cancelText = 'Batal',
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root') || document.body;
    const overlay = document.createElement('div');
    overlay.className = 'modal modal--open confirm-modal';

    const card = document.createElement('div');
    card.className = 'modal-card modal-card--sm';
    card.setAttribute('role', 'alertdialog');
    card.setAttribute('aria-modal', 'true');

    const head = document.createElement('div');
    head.className = 'modal-head';
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    head.appendChild(titleEl);

    const body = document.createElement('div');
    body.className = 'modal-body';
    const msg = document.createElement('p');
    msg.className = 'modal-message';
    msg.textContent = message;
    body.appendChild(msg);

    const foot = document.createElement('div');
    foot.className = 'modal-foot';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-ghost';
    cancelBtn.textContent = cancelText;
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
    okBtn.textContent = confirmText;
    foot.append(cancelBtn, okBtn);

    card.append(head, body, foot);
    overlay.appendChild(card);
    root.appendChild(overlay);

    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
      resolve(value);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      } else if (event.key === 'Tab') {
        event.preventDefault();
        (document.activeElement === okBtn ? cancelBtn : okBtn).focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) finish(false);
    });
    cancelBtn.addEventListener('click', () => finish(false));
    okBtn.addEventListener('click', () => finish(true));
    okBtn.focus();
  });
}

// ====================== HUD & TAB ======================

export function renderHud({ activeAgents, totalAgents, modeKey, modeLabel, tasksDone, factDone, factTotal }) {
  setText('hud-active-agents', `${activeAgents}/${totalAgents}`);
  const badge = document.getElementById('mode-badge');
  if (badge) {
    badge.textContent = modeLabel;
    badge.dataset.mode = modeKey;
  }
  setText('hud-tasks-done', String(tasksDone));
  setText('hud-fact', `${factDone}/${factTotal}`);
}

export function revealActiveTab() {
  const bar = document.getElementById('tab-bar');
  const activeTab = bar?.querySelector('.tab.active');
  if (!bar || !activeTab) return;
  requestAnimationFrame(() => {
    const barRect = bar.getBoundingClientRect();
    const tabRect = activeTab.getBoundingClientRect();
    if (!barRect.width || !tabRect.width) return;
    if (tabRect.left < barRect.left) bar.scrollLeft += tabRect.left - barRect.left - 6;
    else if (tabRect.right > barRect.right) bar.scrollLeft += tabRect.right - barRect.right + 6;
  });
}

export function setActiveTab(key) {
  document.querySelectorAll('#tab-bar .tab').forEach((btn) => {
    const active = btn.dataset.tab === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('.tab-pane').forEach((pane) => {
    pane.classList.toggle('hidden', pane.dataset.pane !== key);
  });
  const body = document.getElementById('panel-body');
  if (body) body.scrollTop = 0;
  revealActiveTab();
}

export function renderModeSwitch(mode) {
  document.querySelectorAll('#mode-switch .seg-btn').forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  ['manual', 'demo', 'ollama'].forEach((m) => {
    const pane = document.getElementById(`mode-pane-${m}`);
    if (pane) pane.classList.toggle('hidden', m !== mode);
  });
}

// ====================== PANEL KIRI: TIM ======================

export function renderTeamList(agents, statusMap) {
  const root = document.getElementById('team-list');
  if (!root) return;
  root.innerHTML = agents
    .map((a) => {
      const st = statusMap[a.id] || { status: 'idle', message: '' };
      const status = STATUS_LABELS[st.status] ? st.status : 'idle';
      return (
        `<button type="button" class="team-card" data-team-agent="${escapeHtml(a.id)}" style="--agent-color:${escapeHtml(a.color)}">` +
        `<span class="team-avatar" aria-hidden="true">${escapeHtml(initialOf(a.name))}</span>` +
        `<span class="team-main">` +
        `<span class="team-name">${escapeHtml(a.name)}</span>` +
        `<span class="team-role">${escapeHtml(a.role)}</span>` +
        `</span>` +
        `<span class="team-status" data-status="${status}">${escapeHtml(STATUS_LABELS[status])}</span>` +
        `</button>`
      );
    })
    .join('');
}

// ====================== LOG RAPAT ======================

export function renderMeetingLog(messages, agents) {
  const root = document.getElementById('meeting-log');
  if (!root) return;
  if (!messages.length) {
    root.innerHTML =
      '<div class="empty-state"><div class="empty-icon" aria-hidden="true">◇</div>' +
      '<p>Belum ada dialog. Salin prompt lalu tempel hasil AI, jalankan Demo Otomatis, atau sambungkan Ollama Lokal.</p></div>';
    return;
  }
  const byId = Object.fromEntries(agents.map((a) => [a.id, a]));
  root.innerHTML = messages
    .map((msg) => {
      const isUser = msg.agentId === 'user';
      const agent = byId[msg.agentId];
      const name = isUser ? 'Catatan User' : agent ? agent.name : msg.agentId;
      const role = isUser ? 'Interupsi' : agent ? agent.role : 'Agen';
      const color = isUser ? '#fbbf24' : agent ? agent.color : '#64748b';
      return (
        `<article class="log-msg ${isUser ? 'log-msg--user' : ''}" style="--agent-color:${escapeHtml(color)}">` +
        `<div class="log-avatar" aria-hidden="true">${escapeHtml(initialOf(name))}</div>` +
        `<div class="log-content">` +
        `<header class="log-meta">` +
        `<span class="log-name">${escapeHtml(name)}</span>` +
        `<span class="log-role">${escapeHtml(role)}</span>` +
        `<time class="log-time">${escapeHtml(msg.time || '')}</time>` +
        `</header>` +
        `<div class="log-text">${escapeHtml(msg.text)}</div>` +
        `</div>` +
        `</article>`
      );
    })
    .join('');
  root.scrollTop = root.scrollHeight;
}

// ====================== KANBAN ======================

const PRIORITY_LABELS = Object.fromEntries(PRIORITIES.map((p) => [p.value, p.label]));

export function renderKanban(kanban, agents) {
  const root = document.getElementById('kanban-board');
  if (!root) return;
  const byId = Object.fromEntries(agents.map((a) => [a.id, a]));
  let total = 0;
  const html = KANBAN_COLUMNS.map((col, colIndex) => {
    const tasks = kanban[col.id] || [];
    total += tasks.length;
    const cards = tasks.length
      ? tasks
          .map((task) => {
            const agent = byId[task.agentId] || { name: task.agentId, color: '#64748b' };
            const colLabel = col.label;
            return (
              `<article class="task-card" data-priority="${escapeHtml(task.priority)}" style="--agent-color:${escapeHtml(agent.color)}">` +
              `<div class="task-top">` +
              `<span class="prio prio--${escapeHtml(task.priority)}">${escapeHtml(PRIORITY_LABELS[task.priority] || 'Sedang')}</span>` +
              `<span class="task-agent"><span class="task-dot" aria-hidden="true"></span>${escapeHtml(agent.name)}</span>` +
              `</div>` +
              `<p class="task-title">${escapeHtml(task.title)}</p>` +
              `<div class="task-actions">` +
              `<button type="button" class="icon-btn" data-action="move-task" data-dir="-1" data-id="${escapeHtml(task.id)}" data-col="${escapeHtml(col.id)}" aria-label="Pindah ${escapeHtml(colLabel)} ke kiri" title="Pindah ke kolom sebelumnya" ${colIndex === 0 ? 'disabled' : ''}>←</button>` +
              `<button type="button" class="icon-btn" data-action="move-task" data-dir="1" data-id="${escapeHtml(task.id)}" data-col="${escapeHtml(col.id)}" aria-label="Pindah ${escapeHtml(colLabel)} ke kanan" title="Pindah ke kolom berikutnya" ${colIndex === KANBAN_COLUMNS.length - 1 ? 'disabled' : ''}>→</button>` +
              `<button type="button" class="icon-btn icon-btn--danger" data-action="delete-task" data-id="${escapeHtml(task.id)}" data-col="${escapeHtml(col.id)}" aria-label="Hapus tugas" title="Hapus tugas">×</button>` +
              `</div>` +
              `</article>`
            );
          })
          .join('')
      : '<p class="kanban-empty">Belum ada tugas.</p>';
    return (
      `<section class="kanban-col" data-col="${escapeHtml(col.id)}">` +
      `<header class="kanban-col-head"><h4>${escapeHtml(col.label)}</h4><span class="count">${tasks.length}</span></header>` +
      `<div class="kanban-items">${cards}</div>` +
      `</section>`
    );
  }).join('');
  root.innerHTML = html;
  setText('tab-count-kanban', String(total));
}

// ====================== CEK FAKTA ======================

export function renderFactCheck(facts) {
  const root = document.getElementById('fact-list');
  const done = facts.filter((f) => f.done).length;
  const total = facts.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const bar = document.getElementById('fact-progress-bar');
  if (bar) bar.style.width = `${pct}%`;
  setText('fact-progress-label', `${done}/${total} diverifikasi${total ? ` (${pct}%)` : ''}`);
  setText('tab-count-fact', String(total));
  if (!root) return;
  if (!total) {
    root.innerHTML =
      '<div class="empty-state"><div class="empty-icon" aria-hidden="true">◇</div>' +
      '<p>Belum ada item. Tempel hasil AI yang memuat penanda [perlu cari rujukan asli] atau bagian "Daftar Cek ke Jurnal Asli", lalu klik Ekstrak dari Log.</p></div>';
    return;
  }
  root.innerHTML = facts
    .map(
      (f) =>
        `<div class="fact-item ${f.done ? 'is-done' : ''}">` +
        `<label class="fact-check">` +
        `<input type="checkbox" data-action="toggle-fact" data-id="${escapeHtml(f.id)}" ${f.done ? 'checked' : ''} />` +
        `<span class="fact-text">${escapeHtml(f.text)}</span>` +
        `</label>` +
        `<button type="button" class="icon-btn icon-btn--danger" data-action="delete-fact" data-id="${escapeHtml(f.id)}" aria-label="Hapus item" title="Hapus item">×</button>` +
        `</div>`,
    )
    .join('');
}

// ====================== RIWAYAT ======================

export function renderHistory(history) {
  const root = document.getElementById('history-list');
  if (!root) return;
  setText('tab-count-history', String(history.length));
  if (!history.length) {
    root.innerHTML =
      '<div class="empty-state"><div class="empty-icon" aria-hidden="true">◇</div>' +
      '<p>Belum ada riwayat sesi. Sesi rapat yang selesai (Manual, Demo, atau Ollama) tersimpan otomatis di browser ini.</p></div>';
    return;
  }
  root.innerHTML = history
    .map((item) => {
      const meta = [formatDate(item.createdAt), MODE_LABELS[item.mode] || item.mode, `${item.messages.length} pesan`];
      return (
        `<article class="history-item">` +
        `<div class="history-main">` +
        `<h4>${escapeHtml(item.title)}</h4>` +
        `<p>${escapeHtml(meta.join(' • '))}</p>` +
        `</div>` +
        `<div class="history-actions">` +
        `<button type="button" class="btn btn-small btn-ghost" data-action="load-history" data-id="${escapeHtml(item.id)}">Muat</button>` +
        `<button type="button" class="btn btn-small btn-ghost danger" data-action="delete-history" data-id="${escapeHtml(item.id)}">Hapus</button>` +
        `</div>` +
        `</article>`
      );
    })
    .join('');
}

// ====================== PEMILIH AGEN ======================

export function renderAgentPicker(agents, selectedId) {
  const root = document.getElementById('agent-picker');
  if (!root) return;
  root.innerHTML = agents
    .map(
      (a) =>
        `<button type="button" class="agent-pick ${a.id === selectedId ? 'active' : ''}" data-agent-id="${escapeHtml(a.id)}" style="--agent-color:${escapeHtml(a.color)}">` +
        `<span class="agent-pick-dot" aria-hidden="true"></span>${escapeHtml(a.name)}` +
        `</button>`,
    )
    .join('');
}

export function renderAgentChips(agents) {
  const root = document.getElementById('agent-chips');
  if (!root) return;
  root.innerHTML = agents
    .map(
      (a) =>
        `<button type="button" class="chip-btn" data-copy-agent="${escapeHtml(a.id)}" style="--agent-color:${escapeHtml(a.color)}" title="Salin prompt khusus ${escapeHtml(a.name)}">` +
        `<span class="chip-dot" aria-hidden="true"></span>Salin Prompt ${escapeHtml(a.name)}` +
        `</button>`,
    )
    .join('');
}
