import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPreSkipped,
  markPreOutcome,
  preScoreText,
  reviewDelayDays,
} from '../src/lib/belajar-core.ts';

describe('skip pre-test mode Belajar', () => {
  it('delay review skip: post sempurna 3 hari, tidak dihukum 1 dan tidak dapat bonus 7', () => {
    assert.equal(reviewDelayDays(null, 5, 5), 3);
  });

  it('delay review skip: post ada salah tetap besok (murni dari post)', () => {
    assert.equal(reviewDelayDays(null, 4, 5), 1);
    assert.equal(reviewDelayDays(null, 0, 5), 1);
  });

  it('delay review tanpa skip tidak berubah', () => {
    assert.equal(reviewDelayDays(5, 5, 5), 7);
    assert.equal(reviewDelayDays(2, 5, 5), 3);
    assert.equal(reviewDelayDays(5, 3, 5), 1);
  });

  it('penandaan progres: dilewati -> preScore null + preSkipped true, bukan 0', () => {
    assert.deepEqual(markPreOutcome(0, 5, true), { preScore: null, preSkipped: true });
    // Jawaban parsial sebelum skip tidak ikut tercatat sebagai skor.
    assert.deepEqual(markPreOutcome(3, 5, true), { preScore: null, preSkipped: true });
  });

  it('penandaan progres: dikerjakan -> persen 0-100 + preSkipped false (0 asli tetap 0)', () => {
    assert.deepEqual(markPreOutcome(3, 5, false), { preScore: 60, preSkipped: false });
    assert.deepEqual(markPreOutcome(0, 5, false), { preScore: 0, preSkipped: false });
    assert.deepEqual(markPreOutcome(5, 5, false), { preScore: 100, preSkipped: false });
  });

  it('data lama IndexedDB tanpa preSkipped terbaca tidak dilewati', () => {
    assert.equal(isPreSkipped({ preScore: 0 }), false);
    assert.equal(isPreSkipped({ preScore: 80 }), false);
    assert.equal(isPreSkipped({}), false);
    assert.equal(isPreSkipped(undefined), false);
    assert.equal(isPreSkipped(null), false);
  });

  it('data baru yang dilewati terdeteksi dari flag maupun preScore null', () => {
    assert.equal(isPreSkipped({ preScore: null, preSkipped: true }), true);
    assert.equal(isPreSkipped({ preScore: null }), true);
    assert.equal(isPreSkipped({ preScore: 60, preSkipped: false }), false);
  });

  it('teks skor pre di daftar/jalur tidak menampilkan angka menyesatkan', () => {
    assert.equal(preScoreText({ preScore: null, preSkipped: true }), 'dilewati');
    assert.equal(preScoreText({ preScore: 0 }), '0');
    assert.equal(preScoreText({ preScore: 80 }), '80');
    assert.equal(preScoreText(undefined), '—');
  });
});
