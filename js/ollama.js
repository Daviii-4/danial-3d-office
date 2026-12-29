// ============================================================
// DANIAL 3D AI Office — Konektor opsional Ollama lokal
// ============================================================

const DEFAULT_TIMEOUT = 6000;
const CHAT_TIMEOUT = 120000;

function normalizeBase(baseUrl) {
  return String(baseUrl ?? '').trim().replace(/\/+$/, '');
}

function isSecurePageWithHttp(base) {
  try {
    return window.location.protocol === 'https:' && /^http:\/\//i.test(base);
  } catch {
    return false;
  }
}

function describeConnectionError(err, base) {
  if (err?.name === 'AbortError') {
    return `Koneksi ke ${base} habis waktu. Pastikan server Ollama berjalan dan merespons.`;
  }
  const parts = [
    `Tidak dapat terhubung ke ${base}. Pastikan Ollama sudah berjalan (perintah: ollama serve) dan model sudah diunduh.`,
    'Jika Ollama berjalan tetapi tetap gagal, izinkan origin aplikasi ini dengan variabel lingkungan OLLAMA_ORIGINS (misalnya OLLAMA_ORIGINS="*" untuk uji lokal), lalu jalankan ulang Ollama.',
  ];
  if (isSecurePageWithHttp(base)) {
    parts.push(
      'Halaman ini dibuka lewat HTTPS sedangkan Ollama memakai HTTP lokal; browser dapat memblokir permintaan campuran (mixed content). Jalankan aplikasi secara lokal lewat http://localhost atau gunakan reverse proxy HTTPS.',
    );
  }
  return parts.join(' ');
}

export async function checkOllama(baseUrl, { timeout = DEFAULT_TIMEOUT } = {}) {
  const base = normalizeBase(baseUrl);
  if (!/^https?:\/\//i.test(base)) {
    return { ok: false, models: [], message: 'Base URL harus diawali http:// atau https://.' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${base}/api/tags`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        ok: false,
        models: [],
        message: `Server Ollama merespons dengan status ${res.status}. Pastikan layanan berjalan normal.`,
      };
    }
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    const models = Array.isArray(data?.models)
      ? data.models
          .map((m) => (typeof m === 'string' ? m : m?.name || m?.model || ''))
          .filter(Boolean)
      : [];
    return {
      ok: true,
      models,
      message: models.length
        ? `Terhubung ke Ollama. ${models.length} model tersedia: ${models.slice(0, 4).join(', ')}${models.length > 4 ? ', …' : ''}`
        : 'Terhubung ke Ollama, tetapi belum ada model terpasang. Jalankan misalnya: ollama pull llama3.2:1b',
    };
  } catch (err) {
    return { ok: false, models: [], message: describeConnectionError(err, base) };
  } finally {
    clearTimeout(timer);
  }
}

export async function chatOllama({ baseUrl, model, messages, signal, timeout = CHAT_TIMEOUT }) {
  const base = normalizeBase(baseUrl);
  const modelName = String(model ?? '').trim();
  if (!/^https?:\/\//i.test(base)) {
    throw new Error('Base URL Ollama tidak valid (harus diawali http:// atau https://).');
  }
  if (!modelName) {
    throw new Error('Nama model Ollama belum diisi.');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        model: modelName,
        messages,
        stream: false,
        options: { temperature: 0.4 },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      let detail = '';
      try {
        const errData = await res.json();
        detail = errData?.error || '';
      } catch {
        detail = '';
      }
      if (res.status === 404 && /model/i.test(detail)) {
        throw new Error(`Model "${modelName}" belum tersedia di Ollama. Jalankan: ollama pull ${modelName}`);
      }
      throw new Error(`Ollama menolak permintaan (status ${res.status})${detail ? `: ${detail}` : '.'}`);
    }

    let data = null;
    try {
      data = await res.json();
    } catch {
      throw new Error('Respons Ollama bukan JSON yang valid.');
    }
    const content = String(data?.message?.content ?? data?.response ?? '').trim();
    if (!content) throw new Error('Model Ollama mengembalikan jawaban kosong.');
    return content;
  } catch (err) {
    if (signal?.aborted) {
      const cancelled = new Error('Dibatalkan oleh pengguna.');
      cancelled.cancelled = true;
      throw cancelled;
    }
    if (timedOut || err?.name === 'AbortError') {
      throw new Error(`Ollama tidak merespons dalam ${Math.round(timeout / 1000)} detik. Coba model lebih kecil atau naikkan waktu tunggu.`);
    }
    if (err instanceof TypeError) {
      throw new Error(describeConnectionError(err, base));
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}
