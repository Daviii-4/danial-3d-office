// ============================================================
// DANIAL 3D AI Office — Generator tekstur prosedural (CanvasTexture)
// ============================================================
import * as THREE from 'three';
import { STATUS_LABELS } from './config.js';

const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function toTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function hexToRgb(hex) {
  const clean = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#64748b';
  return {
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function fitText(ctx, text, maxWidth) {
  let s = String(text ?? '');
  if (ctx.measureText(s).width <= maxWidth) return s;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) {
    s = s.slice(0, -1);
  }
  return `${s}…`;
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = '';
  let index = 0;
  for (; index < words.length; index += 1) {
    const candidate = current ? `${current} ${words[index]}` : words[index];
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[index];
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  if (index < words.length && lines.length) {
    lines[lines.length - 1] = fitText(ctx, `${lines[lines.length - 1]} …`, maxWidth);
  }
  return lines;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ====================== LANTAI ======================

export function createFloorTexture() {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(20261229);

  ctx.fillStyle = '#16233a';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const tile = size / tiles;
  for (let ty = 0; ty < tiles; ty += 1) {
    for (let tx = 0; tx < tiles; tx += 1) {
      const shade = 0.82 + rand() * 0.34;
      const r = Math.round(26 * shade);
      const g = Math.round(40 * shade);
      const b = Math.round(66 * shade);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(tx * tile, ty * tile, tile, tile);

      // Serat kayu/slate halus
      for (let i = 0; i < 9; i += 1) {
        const y = ty * tile + 8 + rand() * (tile - 16);
        const x0 = tx * tile + 6 + rand() * 20;
        const w = tile * (0.35 + rand() * 0.5);
        ctx.strokeStyle = rand() > 0.5 ? 'rgba(140, 170, 215, 0.07)' : 'rgba(4, 8, 16, 0.16)';
        ctx.lineWidth = 1 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.bezierCurveTo(x0 + w * 0.3, y + (rand() - 0.5) * 5, x0 + w * 0.6, y + (rand() - 0.5) * 5, x0 + w, y);
        ctx.stroke();
      }
      // Kilau tipis sudut atas kiri
      const grad = ctx.createLinearGradient(tx * tile, ty * tile, tx * tile + tile, ty * tile + tile);
      grad.addColorStop(0, 'rgba(180, 205, 245, 0.07)');
      grad.addColorStop(0.5, 'rgba(180, 205, 245, 0)');
      grad.addColorStop(1, 'rgba(2, 6, 14, 0.16)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx * tile, ty * tile, tile, tile);
    }
  }

  // Nat grid
  ctx.strokeStyle = 'rgba(5, 9, 18, 0.85)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i += 1) {
    const p = Math.round(i * tile) + 0.5;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120, 150, 200, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= tiles; i += 1) {
    const p = Math.round(i * tile) - 1.5 + 0.5;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const texture = toTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(7.5, 5.4);
  return texture;
}

// ====================== KARPET AREA RAPAT ======================

export function createRugTexture() {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  const bg = ctx.createRadialGradient(c, c, 20, c, c, c);
  bg.addColorStop(0, '#132a45');
  bg.addColorStop(0.65, '#0d1c32');
  bg.addColorStop(1, '#0a1424');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.lineWidth = 3;
  [60, 96, 132, 168, 204, 236].forEach((radius, i) => {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(245, 158, 11, 0.22)';
    ctx.beginPath();
    ctx.arc(c, c, radius, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Segmen aksen
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const inner = 170;
    const outer = 204;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(245, 158, 11, 0.5)' : 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(angle) * inner, c + Math.sin(angle) * inner);
    ctx.lineTo(c + Math.cos(angle) * outer, c + Math.sin(angle) * outer);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(226, 236, 250, 0.72)';
  ctx.font = `800 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DANIAL', c, c - 12);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
  ctx.fillText('3D AI OFFICE', c, c + 28);

  const texture = toTexture(canvas);
  return texture;
}

// ====================== PEMANDANGAN KOTA MALAM (JENDELA) ======================

export function createSkylineTexture() {
  const width = 1024;
  const height = 640;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(7701);

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#050d1f');
  sky.addColorStop(0.55, '#0d2447');
  sky.addColorStop(0.82, '#1d4273');
  sky.addColorStop(1, '#35639b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Bintang
  for (let i = 0; i < 130; i += 1) {
    const x = rand() * width;
    const y = rand() * height * 0.55;
    const r = rand() * 1.4 + 0.3;
    ctx.fillStyle = `rgba(220, 235, 255, ${0.25 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bulan
  const moonX = width * 0.78;
  const moonY = height * 0.2;
  const glow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 120);
  glow.addColorStop(0, 'rgba(210, 228, 255, 0.55)');
  glow.addColorStop(0.35, 'rgba(150, 190, 255, 0.16)');
  glow.addColorStop(1, 'rgba(150, 190, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8f1ff';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160, 190, 235, 0.35)';
  ctx.beginPath();
  ctx.arc(moonX - 9, moonY - 6, 6, 0, Math.PI * 2);
  ctx.arc(moonX + 10, moonY + 7, 4, 0, Math.PI * 2);
  ctx.fill();

  const drawLayer = (baseY, minH, maxH, color, windowChance, litColor) => {
    let x = -20;
    while (x < width + 20) {
      const w = 34 + rand() * 62;
      const h = minH + rand() * (maxH - minH);
      const y = baseY - h;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h + 4);
      // Atap variasi
      if (rand() > 0.72) ctx.fillRect(x + w * 0.3, y - 10, w * 0.4, 10);
      if (rand() > 0.85) ctx.fillRect(x + w * 0.46, y - 26, 3, 26);

      const cols = Math.max(1, Math.floor((w - 8) / 10));
      const rows = Math.max(1, Math.floor((h - 10) / 13));
      for (let r = 0; r < rows; r += 1) {
        for (let cIdx = 0; cIdx < cols; cIdx += 1) {
          if (rand() < windowChance) {
            ctx.fillStyle = rand() > 0.3 ? litColor : 'rgba(255, 214, 140, 0.75)';
            ctx.fillRect(x + 6 + cIdx * 10, y + 8 + r * 13, 5, 7);
          }
        }
      }
      x += w + 3 + rand() * 8;
    }
  };

  drawLayer(height, 120, 270, '#0c1c36', 0.18, 'rgba(150, 205, 255, 0.85)');
  drawLayer(height, 70, 190, '#091428', 0.24, 'rgba(180, 220, 255, 0.9)');
  drawLayer(height, 30, 120, '#060f1e', 0.3, 'rgba(255, 196, 120, 0.9)');

  // Kabut bawah
  const haze = ctx.createLinearGradient(0, height * 0.72, 0, height);
  haze.addColorStop(0, 'rgba(20, 45, 85, 0)');
  haze.addColorStop(1, 'rgba(12, 26, 50, 0.85)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, height * 0.72, width, height * 0.28);

  return toTexture(canvas);
}

// ====================== PAPAN TULIS DINAMIS ======================

export function createBoardSurface() {
  const width = 1024;
  const height = 576;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const texture = toTexture(canvas);

  const state = {
    topic: '',
    status: 'Standby',
    progress: 0,
    activeAgentId: null,
    modeLabel: 'Manual Rp 0',
    agents: [],
  };

  const statusColors = {
    Standby: '#94a3b8',
    Rapat: '#f59e0b',
    Demo: '#38bdf8',
    'Ollama Live': '#a855f7',
    Selesai: '#10b981',
    Dihentikan: '#f87171',
    'Riwayat Dimuat': '#60a5fa',
    Berjalan: '#f59e0b',
  };

  function draw() {
    const w = width;
    const h = height;

    // Latar
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0b1a30');
    bg.addColorStop(1, '#0f2744');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Grid halus
    ctx.strokeStyle = 'rgba(120, 165, 220, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Bingkai dalam
    roundRectPath(ctx, 10, 10, w - 20, h - 20, 16);
    ctx.strokeStyle = 'rgba(148, 180, 225, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f59e0b';
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText('DANIAL 3D AI OFFICE', 38, 56);
    ctx.fillStyle = 'rgba(160, 185, 220, 0.78)';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('PAPAN TULIS RISET LANGSUNG', 40, 78);

    const stColor = statusColors[state.status] || '#94a3b8';
    const pillText = String(state.status || 'Standby');
    ctx.font = `800 17px ${FONT}`;
    const pillW = Math.max(150, ctx.measureText(pillText).width + 58);
    const pillX = w - 38 - pillW;
    roundRectPath(ctx, pillX, 32, pillW, 42, 21);
    ctx.fillStyle = rgba(stColor, 0.16);
    ctx.fill();
    ctx.strokeStyle = rgba(stColor, 0.7);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = stColor;
    ctx.beginPath();
    ctx.arc(pillX + 22, 53, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f1f5fb';
    ctx.fillText(fitText(ctx, pillText, pillW - 50), pillX + 38, 59);

    ctx.strokeStyle = 'rgba(148, 180, 225, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(38, 98);
    ctx.lineTo(w - 38, 98);
    ctx.stroke();

    // Topik
    ctx.fillStyle = 'rgba(148, 175, 215, 0.8)';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('TOPIK RISET', 40, 128);
    const topic = state.topic && state.topic.trim() ? state.topic.trim() : 'Belum ada topik riset — tulis di panel kanan';
    ctx.fillStyle = state.topic && state.topic.trim() ? '#ffffff' : 'rgba(160, 185, 220, 0.55)';
    ctx.font = `800 34px ${FONT}`;
    const topicLines = wrapLines(ctx, topic, w - 80, 2);
    topicLines.forEach((line, i) => {
      ctx.fillText(line, 38, 172 + i * 44);
    });

    // Pembicara aktif
    const active = state.agents.find((a) => a.id === state.activeAgentId);
    const speakerY = 172 + 44 * Math.max(1, topicLines.length) + 8;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = 'rgba(148, 175, 215, 0.85)';
    ctx.fillText('Pembicara aktif:', 40, speakerY);
    if (active) {
      ctx.fillStyle = active.color || '#38bdf8';
      ctx.beginPath();
      ctx.arc(196, speakerY - 6, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(fitText(ctx, `${active.name}`, 320), 214, speakerY);
    } else {
      ctx.fillStyle = state.status === 'Selesai' ? '#34d399' : 'rgba(160, 185, 220, 0.6)';
      ctx.fillText(state.status === 'Selesai' ? 'Rapat selesai — semua agen selesai' : '—', 196, speakerY);
    }

    // Chip agen
    const agents = state.agents.length ? state.agents : [];
    if (agents.length) {
      const gap = 14;
      const chipW = (w - 76 - gap * (agents.length - 1)) / agents.length;
      const chipY = 356;
      agents.forEach((a, i) => {
        const x = 38 + i * (chipW + gap);
        const isActive = a.id === state.activeAgentId;
        roundRectPath(ctx, x, chipY, chipW, 44, 12);
        ctx.fillStyle = isActive ? rgba(a.color, 0.28) : 'rgba(148, 175, 215, 0.08)';
        ctx.fill();
        ctx.strokeStyle = isActive ? a.color : 'rgba(148, 175, 215, 0.2)';
        ctx.lineWidth = isActive ? 2.5 : 1.5;
        ctx.stroke();
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(x + 20, chipY + 22, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isActive ? '#ffffff' : 'rgba(220, 232, 248, 0.88)';
        ctx.font = `700 16px ${FONT}`;
        ctx.fillText(fitText(ctx, a.name, chipW - 46), x + 36, chipY + 28);
      });
    }

    // Progres
    const pct = Math.round(Math.max(0, Math.min(1, Number(state.progress) || 0)) * 100);
    const barY = 470;
    ctx.fillStyle = 'rgba(148, 175, 215, 0.8)';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('PROGRES RAPAT', 40, barY - 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(`${pct}%`, w - 38, barY - 6);
    ctx.textAlign = 'left';

    roundRectPath(ctx, 38, barY, w - 76, 22, 11);
    ctx.fillStyle = 'rgba(148, 175, 215, 0.16)';
    ctx.fill();
    if (pct > 0) {
      const fillW = Math.max(22, ((w - 76) * pct) / 100);
      roundRectPath(ctx, 38, barY, Math.min(fillW, w - 76), 22, 11);
      const barGrad = ctx.createLinearGradient(38, 0, w - 38, 0);
      barGrad.addColorStop(0, '#f59e0b');
      barGrad.addColorStop(0.55, '#38bdf8');
      barGrad.addColorStop(1, '#34d399');
      ctx.fillStyle = barGrad;
      ctx.fill();
    }

    // Footer
    ctx.fillStyle = 'rgba(150, 175, 212, 0.7)';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(
      fitText(ctx, `Klik agen di kantor 3D untuk detail peran • Mode: ${state.modeLabel}`, w - 80),
      40,
      h - 30,
    );
  }

  draw();

  return {
    canvas,
    texture,
    update(patch = {}) {
      Object.assign(state, patch);
      draw();
      texture.needsUpdate = true;
    },
    getState() {
      return { ...state };
    },
  };
}

// ====================== LAYAR MONITOR AGEN ======================

export function createMonitorSurface(config) {
  const width = 512;
  const height = 320;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const texture = toTexture(canvas);

  const state = {
    name: config?.name || 'Agen',
    role: config?.role || '',
    color: config?.color || '#38bdf8',
    status: 'idle',
    message: '',
    time: 0,
  };

  const statusColors = {
    idle: '#94a3b8',
    walking: '#38bdf8',
    working: '#fbbf24',
    speaking: '#fbbf24',
    done: '#34d399',
  };

  function draw() {
    const w = width;
    const h = height;
    const accent = state.color;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#081426');
    bg.addColorStop(1, '#0d2138');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Strip aksen atas
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 6);
    ctx.fillStyle = rgba(accent, 0.14);
    ctx.fillRect(0, 6, w, 2);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = 'rgba(148, 175, 215, 0.75)';
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('DANIAL 3D AI OFFICE • WORKSTATION', 22, 34);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 28px ${FONT}`;
    ctx.fillText(fitText(ctx, state.name, 330), 22, 76);

    ctx.fillStyle = accent;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(fitText(ctx, state.role, 330), 22, 100);

    const stColor = statusColors[state.status] || '#94a3b8';
    const stLabel = STATUS_LABELS[state.status] || 'Siaga';
    ctx.font = `700 12px ${FONT}`;
    const pillW = Math.max(96, ctx.measureText(stLabel).width + 40);
    roundRectPath(ctx, w - 22 - pillW, 52, pillW, 30, 15);
    ctx.fillStyle = rgba(stColor, 0.16);
    ctx.fill();
    ctx.strokeStyle = rgba(stColor, 0.65);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = stColor;
    ctx.beginPath();
    ctx.arc(w - 22 - pillW + 16, 67, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8f0fb';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText(stLabel, w - 22 - pillW + 28, 71);

    // Pesan aktivitas
    ctx.fillStyle = 'rgba(214, 226, 244, 0.92)';
    ctx.font = `500 15px ${FONT}`;
    const msg =
      state.message ||
      (state.status === 'working'
        ? 'Sedang mengerjakan tugas…'
        : state.status === 'done'
          ? 'Tugas selesai.'
          : 'Siap menerima tugas.');
    const msgLines = wrapLines(ctx, msg, w - 44, 2);
    msgLines.forEach((line, i) => {
      ctx.fillText(line, 22, 138 + i * 22);
    });

    // Panel visual bawah
    const panelY = 208;
    roundRectPath(ctx, 22, panelY, w - 44, 88, 12);
    ctx.fillStyle = 'rgba(148, 175, 215, 0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 175, 215, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const active = state.status === 'working' || state.status === 'speaking';
    const t = Number(state.time) || 0;
    if (active) {
      // Baris "kode" beranimasi
      const widths = [120, 78, 150, 96, 134, 64];
      widths.forEach((bw, i) => {
        const phase = (t * 1.7 + i * 0.9) % 3;
        const ww = Math.max(24, bw * (0.55 + 0.45 * Math.abs(Math.sin(phase + i))));
        ctx.fillStyle = i % 3 === 0 ? rgba(accent, 0.85) : `rgba(148, 190, 240, ${0.28 + (i % 3) * 0.12})`;
        roundRectPath(ctx, 40, panelY + 15 + i * 10.5, ww, 5, 2.5);
        ctx.fill();
      });
      // Visualizer bar di kanan
      for (let i = 0; i < 9; i += 1) {
        const barH = 10 + Math.abs(Math.sin(t * 3.2 + i * 0.8)) * 44;
        ctx.fillStyle = i % 2 === 0 ? accent : rgba('#38bdf8', 0.75);
        roundRectPath(ctx, 300 + i * 19, panelY + 76 - barH, 11, barH, 4);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(160, 185, 220, 0.65)';
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(
        state.status === 'done' ? 'Pekerjaan tuntas — menunggu rapat berikutnya.' : 'Siaga — belum ada aktivitas.',
        42,
        panelY + 50,
      );
    }

    ctx.fillStyle = 'rgba(130, 155, 192, 0.6)';
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(`STATUS: ${stLabel.toUpperCase()}`, 22, h - 12);

    texture.needsUpdate = true;
  }

  draw();

  return {
    canvas,
    texture,
    update(patch = {}) {
      Object.assign(state, patch);
      draw();
    },
    getState() {
      return { ...state };
    },
  };
}
