#!/usr/bin/env node
// Validator mode Belajar: skema katalog + mata pelajaran JSON di public/belajar/.
// Aturan: bank >= 20 soal/pelajaran, 5 opsi, kunci 0-4 tersebar kasar merata,
// source wajib ada, id unik, tanpa HTML/LaTeX mentah, hitungan katalog cocok.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'public', 'belajar');
const errors = [];
const err = (m) => errors.push(m);
const HTML_RE = /<\/?(p|br|div|span|b|i|strong|em|ul|ol|li|table)\b|&nbsp;|&amp;|\\frac|\\sqrt|\$\$/i;

function checkText(where, value) {
  if (typeof value !== 'string' || !value.trim()) err(`${where}: teks kosong`);
  else if (HTML_RE.test(value)) err(`${where}: mengandung HTML/LaTeX mentah`);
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
      if (!Array.isArray(lesson.blocks) || lesson.blocks.length < 3 || lesson.blocks.length > 6) {
        err(`${where}: blocks harus 3-6 (ada ${lesson.blocks?.length ?? 0})`);
      }
      (lesson.blocks ?? []).forEach((b, i) => {
        checkText(`${where} block[${i}].heading`, b.heading);
        checkText(`${where} block[${i}].body`, b.body);
        if (b.example !== undefined) checkText(`${where} block[${i}].example`, b.example);
      });
      for (const v of lesson.videoSources ?? []) {
        checkText(`${where} video.title`, v.title);
        checkText(`${where} video.channel`, v.channel);
        checkText(`${where} video.concepts`, v.concepts);
        if (!/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{6,}$/.test(v.url ?? '')) {
          err(`${where}: URL video tidak kanonis (${v.url})`);
        }
        if (!(v.durationSec > 0)) err(`${where}: durationSec video tidak valid`);
      }
      if (!Array.isArray(lesson.microChecks) || lesson.microChecks.length < 1) {
        err(`${where}: microChecks minimal 1`);
      }
      (lesson.microChecks ?? []).forEach((m, i) => {
        if (!Array.isArray(m.options) || m.options.length < 2) err(`${where} micro[${i}]: opsi < 2`);
        if (!(m.answerIndex >= 0 && m.answerIndex < (m.options?.length ?? 0))) {
          err(`${where} micro[${i}]: answerIndex di luar opsi`);
        }
        if (!(m.afterBlock >= 0 && m.afterBlock < (lesson.blocks?.length ?? 0))) {
          err(`${where} micro[${i}]: afterBlock di luar blocks`);
        }
        checkText(`${where} micro[${i}].feedback`, m.feedback);
      });

      const bankArr = lesson.bank ?? [];
      if (lesson.bankRefs) {
        // Bank dirujuk dari paket soal yang sudah terverifikasi; cek rujukannya nyata.
        const packFile = join(root, 'public', 'packs', `${lesson.bankRefs.packId}.json`);
        if (!existsSync(packFile)) {
          err(`${where}: paket rujukan ${lesson.bankRefs.packId} tidak ada`);
        } else {
          const pack = JSON.parse(readFileSync(packFile, 'utf8'));
          const ids = new Set(pack.questions.map((q) => q.id));
          const missing = lesson.bankRefs.qIds.filter((id) => !ids.has(id));
          if (missing.length) err(`${where}: qIds tidak ditemukan di paket: ${missing.join(',')}`);
          if (new Set(lesson.bankRefs.qIds).size !== lesson.bankRefs.qIds.length) {
            err(`${where}: qIds duplikat`);
          }
        }
        bank += lesson.bankRefs.qIds.length;
        if (lesson.bankRefs.qIds.length < 10) {
          err(`${where}: bank rujukan ${lesson.bankRefs.qIds.length} soal (< 10 untuk pre+post)`);
        }
        continue;
      }
      bank += bankArr.length;
      if (bankArr.length < 20) err(`${where}: bank ${bankArr.length} soal (< 20)`);
      const keyDist = [0, 0, 0, 0, 0];
      for (const q of bankArr) {
        const qw = `${where}/${q.id}`;
        if (questionIds.has(q.id)) err(`${qw}: id soal duplikat`);
        questionIds.add(q.id);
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
      const ideal = bankArr.length / 5;
      keyDist.forEach((n, i) => {
        if (Math.abs(n - ideal) > 2) {
          err(`${where}: kunci posisi ${i} muncul ${n}x (ideal ~${ideal.toFixed(1)}, distribusi ${keyDist.join('/')})`);
        }
      });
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
