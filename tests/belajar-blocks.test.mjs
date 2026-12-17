import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  acakUrut,
  bayesPosterior,
  biasVariance,
  blockType,
  gabungBank,
  gradientSteps,
  normalPdf,
  precisionRecall,
  sampleMeanSe,
  sliderModelData,
  SLIDER_MODELS,
} from '../src/lib/belajar-blocks-core.ts';

const soal = (id) => ({
  id,
  topic: 't',
  stem: 's',
  options: ['a', 'b', 'c', 'd', 'e'],
  key: 0,
  explain: 'e',
  source: 'sumber uji',
});

describe('blok bertipe: jenis & gabung bank', () => {
  it('blok lama tanpa type diperlakukan teks, type asing tidak crash', () => {
    assert.equal(blockType({ heading: 'h', body: 'b' }), 'teks');
    assert.equal(blockType({ type: 'contoh' }), 'contoh');
    assert.equal(blockType({ type: 'visual' }), 'visual');
    assert.equal(blockType({ type: 'latihan' }), 'latihan');
    assert.equal(blockType({ type: 'asing' }), 'teks');
    assert.equal(blockType(null), 'teks');
  });

  it('gabungBank menggabung bank[] + bankRefs dedup by id', () => {
    const merged = gabungBank([soal('a'), soal('b')], [soal('b'), soal('c'), soal('c')]);
    assert.deepEqual(
      merged.map((q) => q.id),
      ['a', 'b', 'c'],
    );
  });
});

describe('latihan urut: acak deterministik dari prompt', () => {
  const items = ['Kumpulkan data', 'Bersihkan data', 'Latih model', 'Evaluasi', 'Deploy'];

  it('deterministik untuk prompt yang sama, beda untuk prompt lain', () => {
    const a = acakUrut(items, 'Urutkan pipeline ML');
    const b = acakUrut(items, 'Urutkan pipeline ML');
    assert.deepEqual(a, b);
    const c = acakUrut(items, 'Prompt yang sama sekali berbeda');
    assert.notDeepEqual(
      a.map((x) => x.urutan),
      c.map((x) => x.urutan),
    );
  });

  it('permutasi utuh dan tidak pernah sama dengan urutan benar', () => {
    for (const prompt of ['a', 'b', 'c', 'Urutkan langkah A/B test', 'x'.repeat(40)]) {
      const chips = acakUrut(items, prompt);
      assert.deepEqual(
        chips.map((x) => x.urutan).sort((m, n) => m - n),
        [0, 1, 2, 3, 4],
      );
      assert.notDeepEqual(
        chips.map((x) => x.urutan),
        [0, 1, 2, 3, 4],
      );
      for (const chip of chips) assert.equal(chip.label, items[chip.urutan]);
    }
  });
});

describe('model slider visual', () => {
  it('semua model wajib menghasilkan grafik + bacaan', () => {
    const params = {
      'normal-sd': { min: 0.5, max: 3, initial: 1 },
      'normal-mean': { min: -2, max: 2, initial: 0 },
      'binomial-p': { min: 0.05, max: 0.95, initial: 0.5 },
      'gradient-lr': { min: 0.01, max: 1.2, initial: 0.1 },
      threshold: { min: 0, max: 1, initial: 0.5 },
      'bayes-prior': { min: 0.01, max: 0.5, initial: 0.01 },
      'sample-mean': { min: 1, max: 100, initial: 10 },
      regularisasi: { min: 0, max: 10, initial: 1 },
    };
    for (const model of SLIDER_MODELS) {
      const { chart, readout } = sliderModelData(model, params[model].initial, params[model]);
      assert.ok(readout.length >= 2, `${model}: readout`);
      if (chart.kind === 'curve') {
        assert.ok(chart.series.length >= 1 && chart.series[0].points.length > 10, model);
        assert.ok(chart.xMax > chart.xMin && chart.yMax > 0, model);
      } else {
        assert.ok(chart.bars.length >= 2, model);
      }
    }
  });

  it('normal-sd: σ besar menurunkan puncak, luas tetap ~1', () => {
    assert.ok(normalPdf(0, 0, 2) < normalPdf(0, 0, 1));
    const { chart } = sliderModelData('normal-sd', 1, { min: 0.5, max: 3 });
    const pts = chart.series[0].points;
    const dx = pts[1].x - pts[0].x;
    const area = pts.reduce((sum, p) => sum + p.y * dx, 0);
    assert.ok(Math.abs(area - 1) < 0.02, `luas ${area}`);
  });

  it('normal-mean: puncak kurva mengikuti μ', () => {
    const { chart } = sliderModelData('normal-mean', 1.5, { min: -2, max: 2 });
    const peak = chart.series[0].points.reduce((a, b) => (b.y > a.y ? b : a));
    assert.ok(Math.abs(peak.x - 1.5) < 0.1);
  });

  it('binomial-p: n=20, total peluang 1, rata-rata np', () => {
    const { chart, readout } = sliderModelData('binomial-p', 0.3, { min: 0, max: 1 });
    assert.equal(chart.bars.length, 21);
    const total = chart.bars.reduce((s, b) => s + b.value, 0);
    assert.ok(Math.abs(total - 1) < 1e-9);
    assert.ok(readout[0].includes('6,0'), readout[0]);
  });

  it('gradient-lr: lr kecil konvergen, lr > 1 divergen', () => {
    const ok = gradientSteps(0.1);
    assert.ok(Math.abs(ok[ok.length - 1]) < 0.5);
    const bad = gradientSteps(1.2);
    assert.ok(Math.abs(bad[bad.length - 1]) > 4);
    assert.ok(sliderModelData('gradient-lr', 1.2).readout.join(' ').includes('divergen'));
  });

  it('threshold: threshold naik menaikkan precision, menurunkan recall', () => {
    const low = precisionRecall(0.2);
    const high = precisionRecall(0.8);
    assert.ok(high.precision >= low.precision);
    assert.ok(high.recall < low.recall);
    assert.equal(precisionRecall(0).recall, 1);
  });

  it('bayes-prior: posterior tes positif di atas prior, rumus benar', () => {
    // prior 1%, sens 90%, spes 95% -> 0,009 / (0,009 + 0,0495) ≈ 15,4%
    assert.ok(Math.abs(bayesPosterior(0.01) - 0.009 / 0.0585) < 1e-9);
    assert.ok(bayesPosterior(0.01) > 0.01);
    assert.ok(bayesPosterior(0.5) > 0.9);
  });

  it('sample-mean: SE menyusut sebanding 1/√n', () => {
    assert.ok(Math.abs(sampleMeanSe(100) - 1) < 1e-9);
    assert.ok(Math.abs(sampleMeanSe(25) / sampleMeanSe(100) - 2) < 1e-9);
  });

  it('regularisasi: bias naik, varians turun, total berbentuk U', () => {
    const small = biasVariance(0.05);
    const mid = biasVariance(0.8);
    const big = biasVariance(10);
    assert.ok(big.bias2 > small.bias2);
    assert.ok(big.variance < small.variance);
    assert.ok(mid.total < small.total && mid.total < big.total);
  });
});
