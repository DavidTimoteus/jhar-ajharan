// Mode Belajar: mata pelajaran -> unit -> pelajaran kecil.
// Satu pelajaran: pre-test (tanpa pembahasan) -> materi -> post-test -> hasil,
// dengan soal yang dirombak tiap hari secara deterministik (benih tanggal lokal
// + id pelajaran) dan jadwal review berjarak 1/3/7 hari.
//
// Sumber konten:
// - Mata pelajaran JSON di public/belajar/<id>.json (katalog: public/belajar/index.json)
// - "Kisi CPNS" & "Kisi BUMN" disintesis dari SUBMATERI_LIST + submateri-index.json;
//   bank soalnya dirujuk dari paket yang sudah ada (tidak diduplikasi).
import { get, put } from './db';
import { loadPack } from './packs';
import { getActiveSessionId } from './session';
import { loadSubmateriIndex, SUBMATERI_LIST, type DiagramId, type SubmateriMeta } from './submateri';
import type { BelajarQuestion } from './belajar-core';
import { gabungBank, type BelajarBlock } from './belajar-blocks-core';

export type {
  BelajarBlock,
  BelajarBlockType,
  BelajarCoba,
  BelajarContohBlock,
  BelajarContohStep,
  BelajarLatihanBlock,
  BelajarLatihanKind,
  BelajarSliderModel,
  BelajarSliderParam,
  BelajarTeksBlock,
  BelajarVisual,
  BelajarVisualBlock,
} from './belajar-blocks-core';
export { blockType } from './belajar-blocks-core';

export {
  hashSeed,
  isPreSkipped,
  localDateKey,
  markPreOutcome,
  mulberry32,
  pickDaily,
  preScoreText,
  reviewDelayDays,
  seededShuffle,
  type BelajarQuestion,
  type DailyQuestion,
} from './belajar-core';

// Blok materi bertipe (teks/contoh/visual/latihan) didefinisikan di
// belajar-blocks-core.ts; blok lama tanpa type diperlakukan 'teks'.

export interface BelajarMicroCheck {
  afterBlock: number;
  prompt: string;
  options: string[];
  answerIndex: number;
  feedback: string;
}


export interface BelajarVideoSource {
  title: string;
  channel: string;
  url: string; // https://www.youtube.com/watch?v=<id>
  durationSec: number;
  concepts: string; // konsep yang dipelajari dari video ini
}

export interface BelajarLesson {
  id: string;
  title: string;
  goal: string;
  blocks: BelajarBlock[];
  microChecks: BelajarMicroCheck[];
  bank: BelajarQuestion[];
  videoSources?: BelajarVideoSource[]; // video yang dipelajari untuk menyusun materi
  bankRefs?: { packId: string; qIds: string[] }; // bank dirujuk dari paket soal yang sudah ada
  diagramId?: DiagramId; // khusus pelajaran kisi
  kisiRef?: { family: 'cpns' | 'bumn'; submateriId: string };
}

export interface BelajarUnit {
  id: string;
  title: string;
  lessons: BelajarLesson[];
}

export interface BelajarSubject {
  id: string;
  title: string;
  subtitle: string;
  desc: string;
  icon: string;
  color: string;
  version: number;
  kind: 'json' | 'kisi-cpns' | 'kisi-bumn';
  units: BelajarUnit[];
}

export interface BelajarSubjectMeta {
  id: string;
  group: string; // pengelompokan di halaman Belajar, mis. "Tes CAT" / "Data Science" / "Umum"
  title: string;
  subtitle: string;
  desc: string;
  icon: string;
  color: string;
  kind: BelajarSubject['kind'];
  file?: string;
  lessonCount: number;
  bankCount: number;
}

export interface BelajarIndex {
  version: number;
  subjects: BelajarSubjectMeta[];
}

// ---------- Progres & jadwal review ----------

export interface LessonProgress {
  lessonId: string;
  subjectId: string;
  attempts: number;
  // 0-100 attempt terakhir; null bila pre-test dilewati (lihat preSkipped).
  // Data lama selalu angka dan tanpa preSkipped -> terbaca tidak dilewati.
  preScore: number | null;
  preSkipped?: boolean; // true bila pre-test attempt terakhir dilewati
  postScore: number; // 0-100, attempt terakhir
  bestPostScore: number;
  weakTopics: string[];
  lastAt: number;
  nextReviewAt: number; // epoch ms
  completed: boolean;
}

export type BelajarProgress = Record<string, LessonProgress>;

const progressKey = () => `belajar-progress:${getActiveSessionId()}`;

export async function loadBelajarProgress(): Promise<BelajarProgress> {
  try {
    return (await get<BelajarProgress>('kv', progressKey())) ?? {};
  } catch {
    return {};
  }
}

export async function saveLessonProgress(p: LessonProgress): Promise<BelajarProgress> {
  const all = await loadBelajarProgress();
  all[p.lessonId] = p;
  await put('kv', progressKey(), all);
  return all;
}

export function dueLessons(progress: BelajarProgress, now = Date.now()): LessonProgress[] {
  return Object.values(progress)
    .filter((p) => p.completed && p.nextReviewAt <= now)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

// ---------- Pemuatan katalog & mata pelajaran ----------

const localUrl = (f: string) => new URL(`belajar/${f}`, document.baseURI).toString();

let indexCache: BelajarIndex | null = null;
const subjectCache = new Map<string, BelajarSubject>();

export async function loadBelajarIndex(): Promise<BelajarIndex> {
  if (indexCache) return indexCache;
  const res = await fetch(localUrl('index.json'));
  if (!res.ok) throw new Error('Gagal memuat katalog Belajar.');
  indexCache = (await res.json()) as BelajarIndex;
  return indexCache;
}

function kisiLesson(meta: SubmateriMeta): BelajarLesson {
  return {
    id: `kisi-${meta.id}`,
    title: meta.title,
    goal: meta.goal,
    diagramId: meta.diagramId,
    kisiRef: { family: meta.family, submateriId: meta.id },
    blocks: [
      { type: 'teks', heading: 'Analogi sederhana', body: meta.analogy },
      { type: 'teks', heading: 'Aturan inti', body: meta.coreRule },
      {
        type: 'contoh',
        heading: 'Langkah cepat',
        steps: meta.fastSteps.map((s, i) => ({ label: `Langkah ${i + 1}`, body: s })),
      },
      { type: 'teks', heading: 'Alarm jebakan', body: meta.commonTrap },
      {
        type: 'latihan',
        kind: 'prediksi',
        prompt: meta.microCheck.prompt,
        options: meta.microCheck.options,
        answerIndex: meta.microCheck.answerIndex,
        feedback: meta.microCheck.feedback,
      },
    ],
    // microCheck kisi sudah jadi blok latihan di atas; jangan dirender dua kali.
    microChecks: [],
    bank: [], // diisi malas dari paket terpetakan saat pelajaran dibuka
  };
}

function kisiSubject(family: 'cpns' | 'bumn'): BelajarSubject {
  const items = SUBMATERI_LIST.filter((s) => s.family === family);
  const groups = new Map<string, SubmateriMeta[]>();
  for (const item of items) {
    const list = groups.get(item.group) ?? [];
    list.push(item);
    groups.set(item.group, list);
  }
  return {
    id: family === 'cpns' ? 'kisi-cpns' : 'kisi-bumn',
    title: family === 'cpns' ? 'Kisi CPNS' : 'Kisi BUMN',
    subtitle:
      family === 'cpns'
        ? '21 submateri SKD: TWK, TIU, TKP'
        : 'Submateri RBB BUMN: TKD, AKHLAK, Bahasa Inggris, Agility',
    desc: 'Materi kisi-kisi lama yang kini jadi pelajaran utuh: pre-test, materi, post-test, dan review terjadwal. Bank soalnya soal terpetakan dari paket yang sudah ada.',
    icon: family === 'cpns' ? '✦' : '◈',
    color: family === 'cpns' ? '#1f9d63' : '#2d7ff9',
    version: 1,
    kind: family === 'cpns' ? 'kisi-cpns' : 'kisi-bumn',
    units: [...groups.entries()].map(([group, list]) => ({
      id: `kisi-${family}-${group.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title: group,
      lessons: list.map(kisiLesson),
    })),
  };
}

export async function loadBelajarSubject(meta: BelajarSubjectMeta): Promise<BelajarSubject> {
  const hit = subjectCache.get(meta.id);
  if (hit) return hit;
  let subject: BelajarSubject;
  if (meta.kind === 'kisi-cpns' || meta.kind === 'kisi-bumn') {
    subject = kisiSubject(meta.kind === 'kisi-cpns' ? 'cpns' : 'bumn');
  } else {
    const res = await fetch(localUrl(meta.file ?? `${meta.id}.json`));
    if (!res.ok) throw new Error(`Gagal memuat mata pelajaran ${meta.title}.`);
    const raw = (await res.json()) as Omit<BelajarSubject, 'kind'>;
    subject = { ...raw, kind: 'json' };
    // Normalisasi di batas data: pelajaran ber-bankRefs tidak punya field bank
    // di JSON (bank-nya dirujuk dari paket). Tanpa ini lesson.bank undefined
    // dan LessonFlow crash -> seluruh aplikasi blank.
    subject.units ??= [];
    for (const unit of subject.units) {
      unit.lessons ??= [];
      for (const lesson of unit.lessons) {
        lesson.bank ??= [];
        lesson.blocks ??= [];
        lesson.microChecks ??= [];
      }
    }
  }
  subjectCache.set(meta.id, subject);
  return subject;
}

// Pelajaran yang bank-nya sudah digabung penuh (bank[] + semua rujukan),
// supaya pemanggilan ulang tidak mengambil paket lagi. WeakSet: entri ikut
// hilang bersama objek pelajarannya.
const bankMerged = new WeakSet<BelajarLesson>();

/**
 * Isi bank pelajaran dari semua sumbernya sekaligus: bank[] bawaan JSON
 * DIGABUNG dengan bankRefs (dan rujukan kisi bila ada), dedup by id.
 * Pelajaran boleh punya bank[] dan bankRefs bersamaan.
 */
export async function loadKisiBank(lesson: BelajarLesson): Promise<BelajarQuestion[]> {
  lesson.bank ??= [];
  if (bankMerged.has(lesson)) return lesson.bank;
  const refs: { packId: string; qIds: string[] }[] = [];
  if (lesson.bankRefs) refs.push(lesson.bankRefs);
  if (lesson.kisiRef) {
    try {
      const index = await loadSubmateriIndex();
      refs.push(...(index.submateris[lesson.kisiRef.submateriId]?.packs ?? []));
    } catch {
      /* indeks kisi tidak termuat — rujukan lain tetap dicoba, coba lagi nanti */
      return lesson.bank;
    }
  }
  if (refs.length === 0) {
    bankMerged.add(lesson);
    return lesson.bank;
  }
  let merged = lesson.bank;
  let complete = true;
  for (const ref of refs) {
    try {
      const pack = await loadPack(ref.packId);
      const byId = new Map(pack.questions.map((q) => [q.id, q]));
      const incoming: BelajarQuestion[] = [];
      for (const qid of ref.qIds) {
        const q = byId.get(qid);
        if (!q || q.options.length !== 5) continue;
        const key =
          q.key ?? (q.weights ? q.weights.indexOf(Math.max(...q.weights)) : -1);
        if (key < 0) continue;
        incoming.push({
          id: q.id,
          topic: q.topic,
          stem: q.stem,
          options: q.options,
          key,
          explain: q.explain,
          source: q.source ?? pack.source,
        });
      }
      merged = gabungBank(merged, incoming);
    } catch {
      /* paket tidak termuat (offline/cache) — lewati; jangan tandai selesai
         supaya pembukaan berikutnya mencoba lagi (dedup mencegah ganda) */
      complete = false;
    }
  }
  lesson.bank = merged;
  if (complete) bankMerged.add(lesson);
  return lesson.bank;
}

export function subjectLessons(subject: BelajarSubject): BelajarLesson[] {
  return subject.units.flatMap((u) => u.lessons);
}
