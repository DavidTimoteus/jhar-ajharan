// Inti murni mode Belajar: tipe soal, shuffle harian deterministik, interval review.
// Tanpa impor apa pun supaya bisa diuji langsung oleh node --test.

export interface BelajarQuestion {
  id: string;
  topic: string;
  stem: string;
  options: string[]; // selalu 5 opsi A-E
  key: number; // indeks 0-4
  explain: string;
  source: string;
}

/** Hash string -> uint32 (FNV-1a). Stabil antar perangkat & sesi. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** PRNG kecil deterministik dari benih uint32. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: readonly T[], seedText: string): T[] {
  const rand = mulberry32(hashSeed(seedText));
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Tanggal lokal YYYY-MM-DD (benih harian mengikuti hari pengguna). */
export function localDateKey(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export interface DailyQuestion {
  q: BelajarQuestion;
  options: string[]; // opsi sesudah diacak posisinya hari ini
  key: number; // indeks kunci pada susunan hari ini
}

function shuffleOptions(q: BelajarQuestion, seedText: string): DailyQuestion {
  const order = seededShuffle(
    q.options.map((_, i) => i),
    seedText,
  );
  return {
    q,
    options: order.map((i) => q.options[i]),
    key: order.indexOf(q.key),
  };
}

/**
 * Pilih soal pre & post hari ini dari bank pelajaran.
 * Benih = tanggal + id pelajaran; pre dan post tidak tumpang tindih,
 * posisi opsi ikut teracak dan berubah tiap hari.
 */
export function pickDaily(
  bank: readonly BelajarQuestion[],
  lessonId: string,
  dateKey: string,
  perPhase = 5,
): { pre: DailyQuestion[]; post: DailyQuestion[] } {
  const shuffled = seededShuffle(bank, `${dateKey}|${lessonId}|bank`);
  const take = Math.min(perPhase, Math.floor(shuffled.length / 2) || shuffled.length);
  const preQs = shuffled.slice(0, take);
  const postQs = shuffled.slice(take, take * 2);
  return {
    pre: preQs.map((q) => shuffleOptions(q, `${dateKey}|${lessonId}|pre|${q.id}`)),
    post: postQs.map((q) => shuffleOptions(q, `${dateKey}|${lessonId}|post|${q.id}`)),
  };
}

/** Interval review berjarak: ada salah -> besok, benar semua -> 3 hari, sempurna pre+post -> 7 hari. */
export function reviewDelayDays(preCorrect: number, postCorrect: number, total: number): number {
  if (postCorrect < total) return 1;
  if (preCorrect >= total) return 7;
  return 3;
}
