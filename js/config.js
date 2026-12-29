// ============================================================
// DANIAL 3D AI Office — Konfigurasi default
// ============================================================

export const APP_NAME = 'DANIAL 3D AI OFFICE';
export const STORAGE_KEY = 'danial3d.office.v1';
export const MAX_HISTORY = 30;

export const AGENT_DEFAULTS = [
  {
    id: 'manager',
    name: 'Manager',
    role: 'Manajer Riset',
    color: '#f59e0b',
    focus: 'Memimpin rapat, membagi sub-pertanyaan, dan merangkum keputusan tim.',
    instruction:
      'Buka rapat dengan merumuskan ulang topik, pecah menjadi 3-4 sub-pertanyaan kunci, bagi tugas ke tiap agen, lalu tutup dengan sintesis keputusan dan langkah lanjut. Gunakan bahasa akademik yang ringkas dan terstruktur.',
    skin: '#f0c08a',
    hair: '#1f2937',
    hairStyle: 'short',
    accessory: 'tie',
    desk: { x: -6.2, z: -2.6, yaw: Math.PI / 2 },
    meeting: { x: 0, z: 3.5, yaw: Math.PI },
  },
  {
    id: 'researcher',
    name: 'Researcher',
    role: 'Peneliti Literatur',
    color: '#38bdf8',
    focus: 'Mengumpulkan konsep, teori inti, dan kata kunci literatur.',
    instruction:
      'Uraikan konsep dan teori inti terkait topik, sebutkan kata kunci pencarian literatur yang relevan (Bahasa Indonesia dan Inggris), serta tandai setiap klaim yang butuh bukti dengan [perlu cari rujukan asli].',
    skin: '#e9b58a',
    hair: '#2b1a12',
    hairStyle: 'ponytail',
    accessory: 'headset',
    desk: { x: -6.2, z: 3.9, yaw: Math.PI / 2 },
    meeting: { x: -3.0, z: 0.4, yaw: Math.PI / 2 },
  },
  {
    id: 'analyst',
    name: 'Analyst',
    role: 'Analis Kritis',
    color: '#a855f7',
    focus: 'Mengkritisi argumen, mencari keterbatasan, dan research gap.',
    instruction:
      'Kritisi argumen tim: identifikasi asumsi tersembunyi, keterbatasan metodologis, dan research gap. Ajukan minimal dua sudut pandang alternatif dan tandai klaim yang belum terbukti dengan [perlu cari rujukan asli].',
    skin: '#d9a066',
    hair: '#0f172a',
    hairStyle: 'short',
    accessory: 'glasses',
    desk: { x: 6.2, z: -2.6, yaw: -Math.PI / 2 },
    meeting: { x: 3.0, z: 0.4, yaw: -Math.PI / 2 },
  },
  {
    id: 'factchecker',
    name: 'Fact Checker',
    role: 'Pemeriksa Fakta & Rujukan',
    color: '#10b981',
    focus: 'Menandai klaim umum dan menyusun daftar cek ke jurnal primer.',
    instruction:
      'Tandai klaim umum yang rawan keliru, lalu susun bagian "Daftar Cek ke Jurnal Asli" berisi minimal 3 butir konkret yang harus diverifikasi ke artikel atau jurnal primer. Jangan pernah mengarang judul jurnal, penulis, tahun, atau DOI.',
    skin: '#f2c79b',
    hair: '#3b2a1a',
    hairStyle: 'bun',
    accessory: 'badge',
    desk: { x: 6.2, z: 3.9, yaw: -Math.PI / 2 },
    meeting: { x: 0, z: -2.7, yaw: 0 },
  },
];

export const AGENT_CANONICAL_TAG = {
  manager: 'Manager',
  researcher: 'Researcher',
  analyst: 'Analyst',
  factchecker: 'Fact Checker',
};

export const AGENT_ALIASES = {
  manager: ['manager', 'manajer', 'ketua', 'koordinator', 'lead', 'pemimpin'],
  researcher: ['researcher', 'peneliti', 'riset', 'literatur', 'peneliti literatur'],
  analyst: ['analyst', 'analis', 'penganalisis', 'analis kritis'],
  factchecker: ['fact checker', 'fact-checker', 'factchecker', 'pemeriksa fakta', 'cek fakta', 'verifikator'],
};

export const STATUS_LABELS = {
  idle: 'Siaga',
  walking: 'Berjalan',
  working: 'Bekerja',
  speaking: 'Berbicara',
  done: 'Selesai',
};

export const STATUS_COLORS = {
  idle: '#64748b',
  walking: '#38bdf8',
  done: '#10b981',
};

export const CAMERA_PRESETS = {
  iso: { label: 'Isometrik', pos: [17.2, 14.2, 19.4], target: [0, 1.1, -0.4] },
  meeting: { label: 'Meja Rapat', pos: [0.2, 7.4, 10.8], target: [0, 1.0, 0.3] },
  board: { label: 'Papan Tulis', pos: [0.3, 4.4, 1.8], target: [0.3, 2.95, -8.2] },
  reset: { label: 'Reset', pos: [17.2, 14.2, 19.4], target: [0, 1.1, -0.4] },
};

export const SPEED_OPTIONS = [
  { value: 0.5, label: '0.5x' },
  { value: 1, label: '1x' },
  { value: 2, label: '2x' },
  { value: 0, label: 'Instan' },
];

export const MODE_LABELS = {
  manual: 'Manual Rp 0',
  demo: 'Demo Otomatis',
  ollama: 'Ollama Lokal',
};

export const KANBAN_COLUMNS = [
  { id: 'plan', label: 'Rencana' },
  { id: 'progress', label: 'Berjalan' },
  { id: 'done', label: 'Selesai' },
];

export const PRIORITIES = [
  { value: 'tinggi', label: 'Tinggi' },
  { value: 'sedang', label: 'Sedang' },
  { value: 'rendah', label: 'Rendah' },
];

export const DEFAULT_SETTINGS = {
  perfMode: false,
  sound: false,
  mode: 'manual',
  speed: 1,
  ollama: {
    baseUrl: 'http://localhost:11434',
    model: 'llama3.2:1b',
  },
};

export const FACT_MARKER = '[perlu cari rujukan asli]';
export const FACT_SECTION_TITLE = 'Daftar Cek ke Jurnal Asli';

const PROMPT_RULES = [
  'Gunakan Bahasa Indonesia yang rapi, ringkas, dan akademik.',
  `Setiap klaim yang membutuhkan bukti WAJIB ditandai persis dengan ${FACT_MARKER}.`,
  'DILARANG mengarang judul jurnal, nama penulis, tahun terbit, DOI, atau angka statistik. Jika tidak yakin, tulis bahwa data wajib diverifikasi ke sumber primer.',
  'Jangan mengklaim telah membaca artikel atau data yang tidak diberikan.',
];

function agentLine(agent) {
  return `- ${agent.name} (${agent.role}) — Fokus: ${agent.focus} Instruksi khusus: ${agent.instruction}`;
}

export function buildJointPrompt(topic, agents) {
  const byId = Object.fromEntries(agents.map((a) => [a.id, a]));
  const lines = [
    'Kamu adalah tim riset akademik virtual beranggotakan 4 agen: Manager, Researcher, Analyst, dan Fact Checker.',
    '',
    `Topik riset: "${topic}"`,
    '',
    'Aturan wajib:',
    ...PROMPT_RULES.map((r, i) => `${i + 1}. ${r}`),
    '',
    'Peran dan instruksi tiap agen:',
    ...['manager', 'researcher', 'analyst', 'factchecker'].map((id) => (byId[id] ? agentLine(byId[id]) : '')),
    '',
    'Format keluaran WAJIB:',
    '- Tulis rapat sebagai dialog berurutan dalam satu jawaban.',
    '- Setiap bagian diawali penanda pembicara PERSIS seperti ini: "Manager:", "Researcher:", "Analyst:", "Fact Checker:".',
    '- Researcher membahas konsep, teori inti, dan kata kunci literatur.',
    '- Analyst mengkritisi argumen, keterbatasan, dan research gap.',
    `- Fact Checker menandai klaim rawan keliru lalu mengakhiri dengan sub-bagian berjudul persis "${FACT_SECTION_TITLE}:" berisi daftar bernomor (minimal 3 butir) yang wajib dicek ke jurnal primer.`,
    '- Urutan pembicara: Manager, Researcher, Analyst, Fact Checker.',
  ];
  return lines.join('\n');
}

export function buildAgentPrompt(topic, agent, agents) {
  const tag = AGENT_CANONICAL_TAG[agent.id] || agent.name;
  const lines = [
    `Kamu adalah ${agent.name}, ${agent.role} dalam tim riset akademik virtual.`,
    '',
    `Topik riset: "${topic}"`,
    `Fokus peranmu: ${agent.focus}`,
    `Instruksi khusus: ${agent.instruction}`,
    '',
    'Aturan wajib:',
    ...PROMPT_RULES.map((r, i) => `${i + 1}. ${r}`),
    '',
    'Format keluaran WAJIB:',
    `- Awali jawabanmu dengan penanda pembicara persis: "${tag}:" lalu lanjutkan dengan paragraf/sub-bagian milikmu.`,
    '- Jangan menulis bagian milik agen lain.',
  ];
  if (agent.id === 'factchecker') {
    lines.push(
      `- Wajib mengakhiri jawaban dengan sub-bagian berjudul persis "${FACT_SECTION_TITLE}:" berisi daftar bernomor (minimal 3 butir) hal yang harus diverifikasi ke jurnal primer.`,
    );
  }
  if (agent.id === 'manager') {
    lines.push('- Susun sub-pertanyaan kunci dan pembagian tugas untuk Researcher, Analyst, dan Fact Checker.');
  }
  if (agents && agents.length) {
    lines.push('', 'Anggota tim lain (untuk konteks kolaborasi):');
    agents
      .filter((a) => a.id !== agent.id)
      .forEach((a) => lines.push(`- ${a.name} (${a.role}): ${a.focus}`));
  }
  return lines.join('\n');
}

export function buildOllamaMessages(topic, agent, agents, transcript) {
  const tag = AGENT_CANONICAL_TAG[agent.id] || agent.name;
  const system = [
    `Kamu adalah ${agent.name}, ${agent.role} dalam rapat riset akademik virtual di DANIAL 3D AI Office.`,
    `Fokus: ${agent.focus}`,
    `Instruksi khusus: ${agent.instruction}`,
    ...PROMPT_RULES,
    `Awali jawaban dengan "${tag}:" dan jawab maksimal 160 kata.`,
    agent.id === 'factchecker'
      ? `Akhiri dengan "${FACT_SECTION_TITLE}:" berisi daftar bernomor.`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
  const user = [
    `Topik riset: "${topic}"`,
    transcript
      ? `Transkrip rapat sejauh ini:\n${transcript}\n\nLanjutkan rapat dari peranmu (${agent.name}). Berikan kontribusi baru, jangan mengulang pembicara lain.`
      : `Buka rapat dari peranmu (${agent.name}).`,
  ].join('\n\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: user.slice(0, 7000) },
  ];
}

export function buildDemoScript(topic) {
  const t = topic || 'Implementasi kecerdasan artifisial generatif dalam pembelajaran';
  return [
    {
      agentId: 'manager',
      text:
        `Rapat riset dibuka. Topik utama kita: "${t}". ` +
        'Saya membagi diskusi menjadi tiga sub-pertanyaan: (1) konsep dan teori inti apa yang relevan, ' +
        '(2) bukti empiris apa yang tersedia saat ini, dan (3) keterbatasan metodologis serta celah riset apa yang belum tergarap. ' +
        'Researcher, mulai dari peta konsep dan kata kunci literatur. ' +
        `Semua klaim dampak yang kita sebut nanti wajib ditandai ${FACT_MARKER}.`,
    },
    {
      agentId: 'researcher',
      text:
        `Terima kasih, Manager. Untuk topik "${t}", ada tiga konsep inti yang perlu dipetakan: pertama, konsep dasar dan definisi operasional; ` +
        'kedua, teori belajar atau kerangka analisis yang biasa dipakai; ketiga, indikator hasil yang diukur dalam studi-studi sebelumnya. ' +
        'Kata kunci pencarian yang saya rekomendasikan: topik tersebut dalam Bahasa Indonesia, padanan istilah dalam Bahasa Inggris, ditambah "systematic review" dan "meta-analysis". ' +
        `Saya menandai klaim tentang dampak positif yang signifikan terhadap hasil belajar sebagai ${FACT_MARKER}, karena angka dan konteks sampelnya wajib dicek ke artikel primer.`,
    },
    {
      agentId: 'analyst',
      text:
        'Saya mengkritisi dua hal dari pemetaan tadi. Pertama, banyak studi hanya mengukur dampak jangka pendek sehingga klaim "peningkatan signifikan" rawan overgeneralisasi. ' +
        'Kedua, ada risiko bias publikasi: studi dengan hasil positif lebih mudah diterbitkan. ' +
        `Research gap yang saya catat: minimnya evaluasi jangka panjang dan perbandingan lintas konteks. Klaim besaran efek tetap ${FACT_MARKER} sampai ada data primer.`,
    },
    {
      agentId: 'factchecker',
      text:
        'Baik, saya rangkum klaim yang belum boleh dikutip sebagai fakta: klaim peningkatan hasil belajar yang signifikan, klaim besaran efek, dan klaim generalisasi lintas konteks. ' +
        'Ketiganya masih berupa indikasi awal dan wajib diverifikasi.\n' +
        `${FACT_SECTION_TITLE}:\n` +
        `1. Cari minimal satu meta-analisis atau systematic review terbaru terkait "${t}" dan catat rentang tahun serta database pencariannya.\n` +
        '2. Verifikasi angka peningkatan hasil belajar langsung dari artikel primer, bukan dari ringkasan sekunder.\n' +
        '3. Cek konteks sampel, metode, dan keterbatasan studi sebelum mengutip klaim generalisasi.\n' +
        '4. Pastikan setiap rujukan yang dipakai memiliki DOI atau tautan jurnal resmi yang bisa diakses.',
    },
  ];
}
