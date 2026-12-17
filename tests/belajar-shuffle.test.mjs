import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pickDaily, reviewDelayDays, seededShuffle } from '../src/lib/belajar-core.ts';

const bank = Array.from({ length: 20 }, (_, i) => ({
  id: `q-${String(i + 1).padStart(2, '0')}`,
  topic: `konsep-${i % 4}`,
  stem: `Soal ${i + 1}`,
  options: ['a', 'b', 'c', 'd', 'e'].map((c) => `${c}${i + 1}`),
  key: i % 5,
  explain: 'pembahasan',
  source: 'sumber uji',
}));

describe('shuffle harian mode Belajar', () => {
  it('deterministik pada tanggal yang sama', () => {
    const a = pickDaily(bank, 'pelajaran-x', '2026-12-17');
    const b = pickDaily(bank, 'pelajaran-x', '2026-12-17');
    assert.deepEqual(
      a.pre.map((d) => [d.q.id, d.key]),
      b.pre.map((d) => [d.q.id, d.key]),
    );
  });

  it('tanggal berbeda menghasilkan susunan soal/opsi berbeda', () => {
    const a = pickDaily(bank, 'pelajaran-x', '2026-12-17');
    const b = pickDaily(bank, 'pelajaran-x', '2026-12-18');
    const sig = (d) => [...d.pre, ...d.post].map((x) => `${x.q.id}:${x.key}`).join('|');
    assert.notEqual(sig(a), sig(b));
  });

  it('pre dan post tidak tumpang tindih, masing-masing 5 soal', () => {
    const { pre, post } = pickDaily(bank, 'pelajaran-x', '2026-12-17');
    assert.equal(pre.length, 5);
    assert.equal(post.length, 5);
    const ids = new Set([...pre, ...post].map((d) => d.q.id));
    assert.equal(ids.size, 10);
  });

  it('kunci hasil acak opsi tetap menunjuk jawaban benar', () => {
    const { pre, post } = pickDaily(bank, 'pelajaran-x', '2026-12-19');
    for (const d of [...pre, ...post]) {
      assert.equal(d.options[d.key], d.q.options[d.q.key]);
      assert.deepEqual([...d.options].sort(), [...d.q.options].sort());
    }
  });

  it('seededShuffle tidak mengubah array asal', () => {
    const src = [1, 2, 3, 4, 5];
    seededShuffle(src, 'benih');
    assert.deepEqual(src, [1, 2, 3, 4, 5]);
  });

  it('interval review 1/3/7 hari', () => {
    assert.equal(reviewDelayDays(5, 3, 5), 1);
    assert.equal(reviewDelayDays(2, 5, 5), 3);
    assert.equal(reviewDelayDays(5, 5, 5), 7);
  });
});
