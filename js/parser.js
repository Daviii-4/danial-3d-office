// ============================================================
// DANIAL 3D AI Office — Parser dialog AI + ekstraktor cek fakta
// ============================================================
import {
  AGENT_ALIASES,
  AGENT_CANONICAL_TAG,
  AGENT_DEFAULTS,
  FACT_MARKER,
  FACT_SECTION_TITLE,
} from './config.js';

const AGENT_ORDER = AGENT_DEFAULTS.map((a) => a.id);

function normalizeKey(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function buildAliasMap(agents) {
  const map = new Map();
  const list = Array.isArray(agents) && agents.length ? agents : AGENT_DEFAULTS;
  list.forEach((agent) => {
    const id = agent.id;
    if (!AGENT_ORDER.includes(id)) return;
    const candidates = [
      agent.name,
      agent.role,
      AGENT_CANONICAL_TAG[id],
      ...(AGENT_ALIASES[id] || []),
    ];
    candidates.forEach((cand) => {
      const key = normalizeKey(cand);
      if (key && !map.has(key)) map.set(key, id);
    });
  });
  return map;
}

function cleanCandidate(raw) {
  return String(raw ?? '')
    .replace(/[*_`~]/g, '')
    .replace(/^[\s[\]()]+|[\s[\]()]+$/g, '')
    .trim();
}

function stripEmphasis(text) {
  let s = String(text ?? '').trim();
  s = s.replace(/^(\*\*|__)\s*/, '');
  s = s.replace(/\s*(\*\*|__)$/, '');
  s = s.replace(/^\*+|\*+$/g, '').trim();
  return s;
}

function matchSpeakerLine(line, aliasMap) {
  let work = String(line ?? '').trim();
  if (!work) return null;

  // Buang prefix heading markdown (### Manager: ...)
  let hadHeading = false;
  const headingMatch = work.match(/^#{1,6}\s*(.+)$/);
  if (headingMatch) {
    hadHeading = true;
    work = headingMatch[1].trim();
  }
  // Buang blockquote
  work = work.replace(/^>\s?/, '');

  // Pola 1: "Nama: teks" / "**Nama:** teks" / "[Nama]: teks"
  const colonMatch = work.match(/^(\*\*|__)?\s*\[?([^:\]{}]{1,40}?)\]?\s*(?:\*\*|__)?\s*[:：]\s*(?:\*\*|__)?\s*(.*)$/);
  if (colonMatch) {
    const key = normalizeKey(cleanCandidate(colonMatch[2]));
    if (key && aliasMap.has(key)) {
      return { agentId: aliasMap.get(key), rest: stripEmphasis(colonMatch[3] || '') };
    }
  }

  // Pola 2: "[Nama] teks" atau "[Nama]" tanpa titik dua
  const bracketMatch = work.match(/^\[([^\]]{1,40})\]\s*(?:[:\-–]\s*)?(?:\*\*|__)?\s*(.*)$/);
  if (bracketMatch) {
    const key = normalizeKey(cleanCandidate(bracketMatch[1]));
    if (key && aliasMap.has(key)) {
      return { agentId: aliasMap.get(key), rest: stripEmphasis(bracketMatch[2] || '') };
    }
  }

  // Pola 3: heading "### Manager" tanpa titik dua
  if (hadHeading) {
    const key = normalizeKey(cleanCandidate(work));
    if (key && aliasMap.has(key)) {
      return { agentId: aliasMap.get(key), rest: '' };
    }
  }

  // Pola 4: "**Nama**" berdiri sendiri
  const boldOnly = work.match(/^(\*\*|__)([^*_]{1,40})\1\s*(.*)$/);
  if (boldOnly) {
    const key = normalizeKey(cleanCandidate(boldOnly[2]));
    if (key && aliasMap.has(key)) {
      const rest = stripEmphasis(boldOnly[3] || '').replace(/^[:\-–]\s*/, '');
      return { agentId: aliasMap.get(key), rest };
    }
  }

  return null;
}

function isSeparatorLine(line) {
  return /^\s*(?:[-*_]\s*){3,}$/.test(line);
}

export function parseMeetingText(raw, agents) {
  const text = String(raw ?? '').replace(/\r\n?/g, '\n');
  const trimmed = text.trim();
  if (!trimmed) return { entries: [], fallback: false };

  const aliasMap = buildAliasMap(agents);
  const lines = trimmed.split('\n');
  const entries = [];
  const preamble = [];
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (isSeparatorLine(line)) continue;

    const speaker = line ? matchSpeakerLine(line, aliasMap) : null;
    if (speaker) {
      current = { agentId: speaker.agentId, lines: [] };
      if (speaker.rest) current.lines.push(speaker.rest);
      entries.push(current);
      continue;
    }
    if (current) {
      if (!line) {
        if (current.lines.length && current.lines[current.lines.length - 1] !== '') current.lines.push('');
      } else {
        current.lines.push(line);
      }
    } else if (line) {
      preamble.push(line);
    }
  }

  let result = entries
    .map((e) => ({
      agentId: e.agentId,
      text: e.lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    }))
    .filter((e) => e.text.length > 0);

  const preambleText = preamble.join('\n').trim();
  if (preambleText) {
    if (result.length && result[0].agentId === 'manager') {
      result[0].text = `${preambleText}\n\n${result[0].text}`;
    } else if (result.length) {
      result.unshift({ agentId: 'manager', text: preambleText });
    }
  }

  if (result.length) {
    return { entries: result, fallback: false };
  }

  // Fallback: tidak ada penanda pembicara → pecah per paragraf, giliran 4 agen
  const blocks = trimmed
    .split(/\n\s*\n/)
    .map((b) => b.replace(/\n+/g, ' ').trim())
    .filter(Boolean);
  if (!blocks.length) return { entries: [], fallback: false };
  const fallbackEntries = blocks.map((block, i) => ({
    agentId: AGENT_ORDER[i % AGENT_ORDER.length],
    text: block,
  }));
  return { entries: fallbackEntries, fallback: true };
}

export function stripLeadingSpeaker(text, agents) {
  const clean = String(text ?? '').replace(/\r\n?/g, '\n').trim();
  if (!clean) return '';
  const aliasMap = buildAliasMap(agents);
  const lines = clean.split('\n');
  const first = matchSpeakerLine(lines[0], aliasMap);
  if (!first) return clean;
  const restLines = [];
  if (first.rest) restLines.push(first.rest);
  restLines.push(...lines.slice(1));
  const out = restLines.join('\n').trim();
  return out || clean;
}

// ====================== CEK FAKTA ======================

function cleanFactText(value) {
  let s = String(value ?? '');
  s = s.replace(/\[perlu cari rujukan asli\]/gi, ' ');
  s = s.replace(/^[\s>]*#{1,6}\s*/, '');
  s = s.replace(/^[\s>]*(?:[-*•]|\d+[.)])\s+/, '');
  s = s.replace(/^[\s>]*(?:\*\*|__)(.*?)(?:\*\*|__)\s*[:.]?\s*/g, '$1 ');
  s = s.replace(/\*\*|__|`/g, '');
  s = s.replace(/^[\s>"'“”]+|[\s"'“”]+$/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/^[:\-–]\s*/, '');
  if (s.length > 320) s = `${s.slice(0, 317)}…`;
  return s;
}

function normalizeFactKey(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function extractFactChecks(rawText) {
  const text = String(rawText ?? '').replace(/\r\n?/g, '\n');
  if (!text.trim()) return [];

  const found = [];
  const seen = new Set();
  const pushItem = (candidate) => {
    const cleaned = cleanFactText(candidate);
    const key = normalizeFactKey(cleaned);
    if (cleaned.length < 8 || !key || seen.has(key)) return;
    seen.add(key);
    found.push(cleaned);
  };

  const titleKey = normalizeFactKey(FACT_SECTION_TITLE);
  const lines = text.split('\n');
  let inSection = false;
  let sectionCount = 0;
  let lastSectionIndex = -1;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    // Deteksi judul bagian "Daftar Cek ke Jurnal Asli"
    const headingClean = cleanFactText(trimmed).replace(/[:.]+$/g, '').trim();
    if (headingClean && normalizeFactKey(headingClean) === titleKey) {
      inSection = true;
      sectionCount = 0;
      lastSectionIndex = -1;
      continue;
    }

    // Baris dengan penanda eksplisit (label pembicara di depan dibuang agar
    // item dari tempelan mentah dan dari log tanpa label punya kunci dedupe sama)
    if (/\[perlu cari rujukan asli\]/i.test(trimmed)) {
      const withoutSpeaker = trimmed.replace(
        /^(?:\*\*|__)?\s*\[?[A-Za-z][A-Za-z .]{0,28}\]?\s*(?:\*\*|__)?\s*[:：]\s+/,
        '',
      );
      pushItem(withoutSpeaker);
    }

    if (inSection) {
      if (!trimmed) continue;

      // Akhir bagian bila bertemu heading markdown lain atau baris pembicara
      const isMdHeading = /^#{1,6}\s+/.test(trimmed);
      const speakerLike = /^(\*\*|__)?\s*\[?[A-Za-z][A-Za-z ]{1,30}\]?\s*(?:\*\*|__)?\s*[:：]/.test(trimmed);
      if (isMdHeading || isSeparatorLine(trimmed)) {
        inSection = false;
        continue;
      }
      if (speakerLike && !/^\d+[.)]\s/.test(trimmed)) {
        const cand = trimmed
          .replace(/^(\*\*|__)?\s*\[?/, '')
          .split(/[:：]/)[0]
          .replace(/[*_\]]/g, '')
          .trim();
        const key = normalizeKey(cand);
        const knownAlias = AGENT_ALIASES && Object.values(AGENT_ALIASES).flat().some((a) => normalizeKey(a) === key);
        if (knownAlias || AGENT_ORDER.some((id) => normalizeKey(AGENT_CANONICAL_TAG[id]) === key)) {
          inSection = false;
          continue;
        }
      }

      const isList = /^(?:[-*•]|\d+[.)])\s+/.test(trimmed) || /^\[[ xX]\]\s+/.test(trimmed);
      if (isList) {
        const itemText = cleanFactText(trimmed);
        const key = normalizeFactKey(itemText);
        if (itemText.length >= 6 && key && sectionCount < 40) {
          sectionCount += 1;
          if (!seen.has(key)) {
            seen.add(key);
            found.push(itemText);
            lastSectionIndex = found.length - 1;
          } else {
            lastSectionIndex = found.findIndex((f) => normalizeFactKey(f) === key);
          }
        }
      } else if (sectionCount > 0 && lastSectionIndex >= 0) {
        // Lanjutan baris butir sebelumnya
        const cont = cleanFactText(trimmed);
        if (cont && found[lastSectionIndex].length < 300) {
          found[lastSectionIndex] = `${found[lastSectionIndex]} ${cont}`.slice(0, 320);
        }
      } else if (trimmed.length > 12) {
        const itemText = cleanFactText(trimmed);
        const key = normalizeFactKey(itemText);
        if (itemText.length >= 8 && key) {
          sectionCount += 1;
          if (!seen.has(key)) {
            seen.add(key);
            found.push(itemText);
            lastSectionIndex = found.length - 1;
          }
        }
      }
    }
  }

  return found;
}

export const parserInternals = { normalizeKey, buildAliasMap, matchSpeakerLine };
