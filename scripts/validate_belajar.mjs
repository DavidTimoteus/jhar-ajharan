#!/usr/bin/env node
// Validator mode Belajar: skema katalog + mata pelajaran JSON di public/belajar/.
//
// Blok materi bertipe (kontrak skema, lihat NOTES.md):
//   teks    {type?:'teks', heading, body<=700, example?}   (tanpa type = teks lama)
//   contoh  {type:'contoh', heading, intro?, steps:[{label,body,code?}], coba?}
//   visual  {type:'visual', heading, caption?, visual:{kind: flow|compare|bars|slider, ...}}
//   latihan {type:'latihan', kind: prediksi|rumpang|benarsalah|urut, prompt, feedback, ...}
//
// Aturan per pelajaran JSON: minimal 1 visual, minimal 2 contoh,
// latihan+microChecks >= 3, bank[]+bankRefs gabungan (dedup by id) >= 10 soal,
// source wajib per soal bank, id unik, tanpa HTML/LaTeX mentah di teks prosa,
// hitungan katalog index.json cocok (lessonCount/bankCount; bankCount =
// jumlah soal gabungan dedup per pelajaran). Pelajaran kisi disintesis di
// src/lib/belajar.ts dan dikecualikan dari minimal visual/contoh di sini.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'public', 'belajar');
const errors = [];
const err = (m) => errors.push(m);
const HTML_RE = /<\/?(p|br|div|span|b|i|strong|em|ul|ol|li|table)\b|&nbsp;|&amp;|\\frac|\\sqrt|\$\$/i;

const VISUAL_KINDS = ['flow', 'compare', 'bars', 'slider'];
const SLIDER_MODELS = [
  'normal-sd',
  'normal-mean',
  'binomial-p',
  'gradient-lr',
  'threshold',
  'bayes-prior',
  'sample-mean',
  'regularisasi',
];
const LATIHAN_KINDS = ['prediksi', 'rumpang', 'benarsalah', 'urut'];
const TEKS_BODY_MAX = 700;

function checkText(where, value) {
  if (typeof value !== 'string' || !value.trim()) err(`${where}: teks kosong`);
  else if (HTML_RE.test(value)) err(`${where}: mengandung HTML/LaTeX mentah`);
}

function checkOptionalText(where, value) {
  // String kosong pada field opsional (mis. unit: "") diperlakukan tidak ada.
  if (value !== undefined && value !== '') checkText(where, value);
}

/** Kode ditampilkan apa adanya: cukup string tidak kosong, tanpa cek HTML. */
function checkCode(where, value) {
  if (value !== undefined && (typeof value !== 'string' || !value.trim())) {
    err(`${where}: code harus string tidak kosong`);
  }
}

function checkChoice(where, holder) {
  if (!Array.isArray(holder.options) || holder.options.length < 2) {
    err(`${where}: options minimal 2`);
  } else {
    holder.options.forEach((o, i) => checkText(`${where}.options[${i}]`, o));
  }
  if (
    !Number.isInteger(holder.answerIndex) ||
    holder.answerIndex < 0 ||
    holder.answerIndex >= (holder.options?.length ?? 0)
  ) {
    err(`${where}: answerIndex di luar options`);
  }
}

function checkVisual(where, visual) {
  if (!visual || typeof visual !== 'object') {
    err(`${where}: visual wajib berupa objek`);
    return;
  }
  if (!VISUAL_KINDS.includes(visual.kind)) {
    err(`${where}: visual.kind tidak dikenal (${visual.kind})`);
    return;
  }
  if (visual.kind === 'flow') {
    if (!Array.isArray(visual.steps) || visual.steps.length < 1) {
      err(`${where}: flow.steps minimal 1`);
    }
    (visual.steps ?? []).forEach((s, i) => {
      checkText(`${where}.steps[${i}].label`, s?.label);
      checkOptionalText(`${where}.steps[${i}].desc`, s?.desc);
    });
  } else if (visual.kind === 'compare') {
    for (const side of ['left', 'right']) {
      checkText(`${where}.${side}.title`, visual[side]?.title);
      if (!Array.isArray(visual[side]?.points) || visual[side].points.length < 1) {
        err(`${where}.${side}.points minimal 1`);
      }
      (visual[side]?.points ?? []).forEach((p, i) =>
        checkText(`${where}.${side}.points[${i}]`, p),
      );
    }
  } else if (visual.kind === 'bars') {
    if (!Array.isArray(visual.data) || visual.data.length < 1) {
      err(`${where}: bars.data minimal 1`);
    }
    (visual.data ?? []).forEach((d, i) => {
      checkText(`${where}.data[${i}].label`, d?.label);
      if (typeof d?.value !== 'number' || !Number.isFinite(d.value)) {
        err(`${where}.data[${i}].value harus angka`);
      }
    });
    checkOptionalText(`${where}.unit`, visual.unit);
  } else if (visual.kind === 'slider') {
    if (!SLIDER_MODELS.includes(visual.model)) {
      err(`${where}: slider model tidak dikenal (${visual.model})`);
    }
    const param = visual.param ?? {};
    checkText(`${where}.param.label`, param.label);
    for (const f of ['min', 'max', 'step', 'initial']) {
      if (typeof param[f] !== 'number' || !Number.isFinite(param[f])) {
        err(`${where}.param.${f} harus angka`);
      }
    }
    if (Number.isFinite(param.min) && Number.isFinite(param.max) && !(param.min < param.max)) {
      err(`${where}.param: min harus < max`);
    }
    if (Number.isFinite(param.step) && !(param.step > 0)) {
      err(`${where}.param.step harus > 0`);
    }
    if (
      Number.isFinite(param.initial) &&
      Number.isFinite(param.min) &&
      Number.isFinite(param.max) &&
      (param.initial < param.min || param.initial > param.max)
    ) {
      err(`${where}.param.initial di luar [min, max]`);
    }
    checkOptionalText(`${where}.param.unit`, param.unit);
    checkOptionalText(`${where}.note`, visual.note);
  }
}

/** Validasi satu blok; mengembalikan jenis efektifnya ('teks' bila tanpa type). */
function checkBlock(where, block) {
  const type = block?.type ?? 'teks';
  if (type === 'teks') {
    checkText(`${where}.heading`, block.heading);
    checkText(`${where}.body`, block.body);
    if (typeof block.body === 'string' && block.body.length > TEKS_BODY_MAX) {
      err(`${where}.body ${block.body.length} karakter (> ${TEKS_BODY_MAX}, ringkas daging)`);
    }
    checkOptionalText(`${where}.example`, block.example);
  } else if (type === 'contoh') {
    checkText(`${where}.heading`, block.heading);
    checkOptionalText(`${where}.intro`, block.intro);
    if (!Array.isArray(block.steps) || block.steps.length < 1) {
      err(`${where}: contoh.steps minimal 1`);
    }
    (block.steps ?? []).forEach((s, i) => {
      checkText(`${where}.steps[${i}].label`, s?.label);
      checkText(`${where}.steps[${i}].body`, s?.body);
      checkCode(`${where}.steps[${i}].code`, s?.code);
    });
    if (block.coba !== undefined) {
      checkText(`${where}.coba.prompt`, block.coba?.prompt);
      checkText(`${where}.coba.feedback`, block.coba?.feedback);
      checkChoice(`${where}.coba`, block.coba ?? {});
    }
  } else if (type === 'visual') {
    checkText(`${where}.heading`, block.heading);
    checkOptionalText(`${where}.caption`, block.caption);
    checkVisual(`${where}.visual`, block.visual);
  } else if (type === 'latihan') {
    if (!LATIHAN_KINDS.includes(block.kind)) {
      err(`${where}: latihan.kind tidak dikenal (${block.kind})`);
    }
    checkText(`${where}.prompt`, block.prompt);
    checkText(`${where}.feedback`, block.feedback);
    checkCode(`${where}.code`, block.code);
    if (block.kind === 'urut') {
      if (!Array.isArray(block.items) || block.items.length < 3) {
        err(`${where}: latihan urut items minimal 3`);
      } else {
        block.items.forEach((item, i) => checkText(`${where}.items[${i}]`, item));
        if (new Set(block.items).size !== block.items.length) {
          err(`${where}: latihan urut items duplikat`);
        }
      }
    } else if (LATIHAN_KINDS.includes(block.kind)) {
      checkChoice(where, block);
    }
  } else {
    err(`${where}: type blok tidak dikenal (${block.type})`);
  }
  return type;
}

const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
if (!Array.isArray(index.subjects) || index.subjects.length === 0) {
  err('index.json: subjects kosong');
}

const subjectIds = new Set();
let totalLessons = 0;
let totalBank = 0;

for (const meta of index.subjects ?? []) {
  if (subjectIds.has(meta.id)) err(`katalog: id mata pelajaran duplikat ${meta.id}`);
  subjectIds.add(meta.id);
  for (const f of ['title', 'subtitle', 'desc', 'icon', 'color', 'kind', 'group']) {
    if (!meta[f]) err(`katalog ${meta.id}: field ${f} kosong`);
  }
  if (meta.kind !== 'json') continue; // kisi disintesis dari submateri, divalidasi verify-packs

  const file = join(dir, meta.file ?? `${meta.id}.json`);
  if (!existsSync(file)) {
    err(`${meta.id}: berkas ${meta.file} tidak ada`);
    continue;
  }
  const subject = JSON.parse(readFileSync(file, 'utf8'));
  if (subject.id !== meta.id) err(`${meta.id}: id di berkas (${subject.id}) tidak cocok katalog`);

  const lessonIds = new Set();
  const questionIds = new Set();
  let lessons = 0;
  let bank = 0;
  for (const unit of subject.units ?? []) {
    if (!unit.id || !unit.title) err(`${meta.id}: unit tanpa id/title`);
    for (const lesson of unit.lessons ?? []) {
      lessons += 1;
      const where = `${meta.id}/${lesson.id}`;
      if (lessonIds.has(lesson.id)) err(`${where}: id pelajaran duplikat`);
      lessonIds.add(lesson.id);
      checkText(`${where} title`, lesson.title);
      checkText(`${where} goal`, lesson.goal);

      const blocks = lesson.blocks ?? [];
      if (!Array.isArray(lesson.blocks) || blocks.length < 1) {
        err(`${where}: blocks kosong`);
      }
      const counts = { teks: 0, contoh: 0, visual: 0, latihan: 0 };
      blocks.forEach((b, i) => {
        const type = checkBlock(`${where} block[${i}]`, b ?? {});
        if (type in counts) counts[type] += 1;
      });
      if (counts.visual < 1) err(`${where}: minimal 1 blok visual (ada ${counts.visual})`);
      if (counts.contoh < 2) err(`${where}: minimal 2 blok contoh (ada ${counts.contoh})`);

      for (const v of lesson.videoSources ?? []) {
        checkText(`${where} video.title`, v.title);
        checkText(`${where} video.channel`, v.channel);
        checkText(`${where} video.concepts`, v.concepts);
        if (!/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{6,}$/.test(v.url ?? '')) {
          err(`${where}: URL video tidak kanonis (${v.url})`);
        }
        if (!(v.durationSec > 0)) err(`${where}: durationSec video tidak valid`);
      }

      const microChecks = lesson.microChecks ?? [];
      if (counts.latihan + microChecks.length < 3) {
        err(
          `${where}: latihan+microChecks minimal 3 (latihan ${counts.latihan} + micro ${microChecks.length})`,
        );
      }
      microChecks.forEach((m, i) => {
        checkText(`${where} micro[${i}].prompt`, m.prompt);
        checkChoice(`${where} micro[${i}]`, m);
        if (!(m.afterBlock >= 0 && m.afterBlock < blocks.length)) {
          err(`${where} micro[${i}]: afterBlock di luar blocks`);
        }
        checkText(`${where} micro[${i}].feedback`, m.feedback);
      });

      // Bank: bank[] bawaan DAN bankRefs boleh bersamaan; digabung dedup by id.
      const bankArr = lesson.bank ?? [];
      const lessonBankIds = new Set();
      const keyDist = [0, 0, 0, 0, 0];
      for (const q of bankArr) {
        const qw = `${where}/${q.id}`;
        if (questionIds.has(q.id)) err(`${qw}: id soal duplikat`);
        questionIds.add(q.id);
        lessonBankIds.add(q.id);
        checkText(`${qw} topic`, q.topic);
        checkText(`${qw} stem`, q.stem);
        checkText(`${qw} explain`, q.explain);
        checkText(`${qw} source`, q.source);
        if (!Array.isArray(q.options) || q.options.length !== 5) {
          err(`${qw}: opsi harus tepat 5`);
        } else {
          q.options.forEach((o, i) => checkText(`${qw} opsi[${i}]`, o));
          if (new Set(q.options).size !== 5) err(`${qw}: opsi duplikat`);
        }
        if (!(q.key >= 0 && q.key <= 4)) err(`${qw}: key di luar 0-4`);
        else keyDist[q.key] += 1;
      }
      if (bankArr.length >= 20) {
        const ideal = bankArr.length / 5;
        keyDist.forEach((n, i) => {
          if (Math.abs(n - ideal) > 2) {
            err(`${where}: kunci posisi ${i} muncul ${n}x (ideal ~${ideal.toFixed(1)}, distribusi ${keyDist.join('/')})`);
          }
        });
      }

      if (lesson.bankRefs) {
        // Bank dirujuk dari paket soal yang sudah terverifikasi; cek rujukannya nyata.
        const packFile = join(root, 'public', 'packs', `${lesson.bankRefs.packId}.json`);
        if (!existsSync(packFile)) {
          err(`${where}: paket rujukan ${lesson.bankRefs.packId} tidak ada`);
        } else {
          const pack = JSON.parse(readFileSync(packFile, 'utf8'));
          const ids = new Set(pack.questions.map((q) => q.id));
          const missing = (lesson.bankRefs.qIds ?? []).filter((id) => !ids.has(id));
          if (missing.length) err(`${where}: qIds tidak ditemukan di paket: ${missing.join(',')}`);
          if (new Set(lesson.bankRefs.qIds).size !== (lesson.bankRefs.qIds?.length ?? 0)) {
            err(`${where}: qIds duplikat`);
          }
        }
        for (const qid of lesson.bankRefs.qIds ?? []) lessonBankIds.add(qid);
      }

      bank += lessonBankIds.size;
      if (lessonBankIds.size < 10) {
        err(
          `${where}: bank gabungan ${lessonBankIds.size} soal (< 10 untuk pre+post; bank[] ${bankArr.length} + bankRefs ${lesson.bankRefs?.qIds?.length ?? 0})`,
        );
      }
    }
  }
  if (lessons !== meta.lessonCount) {
    err(`${meta.id}: lessonCount katalog ${meta.lessonCount} != isi ${lessons}`);
  }
  if (bank !== meta.bankCount) {
    err(`${meta.id}: bankCount katalog ${meta.bankCount} != isi ${bank}`);
  }
  totalLessons += lessons;
  totalBank += bank;
}

if (errors.length) {
  console.error(`❌ Validator Belajar: ${errors.length} masalah`);
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}
console.log(
  `✅ Mode Belajar valid: ${index.subjects.length} mata pelajaran, ${totalLessons} pelajaran JSON, ${totalBank} soal bank bersumber.`,
);
