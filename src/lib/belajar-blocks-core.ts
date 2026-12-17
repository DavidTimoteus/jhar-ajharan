// Inti murni blok bertipe mode Belajar: skema blok, acak deterministik
// latihan "urut", gabung bank, dan hitungan model slider visual.
// Tanpa impor browser supaya bisa diuji langsung oleh node --test
// (ekstensi .ts pada impor disengaja: node ESM membutuhkannya).
import { seededShuffle, type BelajarQuestion } from './belajar-core.ts';

// ---------- Skema blok (kontrak konten, jangan diubah sepihak) ----------

/** Blok konsep. Blok lama tanpa `type` diperlakukan sebagai 'teks'. */
export interface BelajarTeksBlock {
  type?: 'teks';
  heading: string;
  body: string; // markdown-lite (**tebal**, ==sorot==); kalimat pertama analogi awam
  example?: string; // warisan skema lama, tetap dirender bila ada
}

export interface BelajarContohStep {
  label: string;
  body: string;
  code?: string; // ditampilkan monospace apa adanya
}

export interface BelajarCoba {
  prompt: string;
  options: string[];
  answerIndex: number;
  feedback: string;
}

/** Worked example: langkah dibuka bertahap, lalu `coba` (fading). */
export interface BelajarContohBlock {
  type: 'contoh';
  heading: string;
  intro?: string;
  steps: BelajarContohStep[];
  coba?: BelajarCoba;
}

export interface BelajarFlowVisual {
  kind: 'flow';
  steps: { label: string; desc?: string }[];
}

export interface BelajarCompareVisual {
  kind: 'compare';
  left: { title: string; points: string[] };
  right: { title: string; points: string[] };
}

export interface BelajarBarsVisual {
  kind: 'bars';
  data: { label: string; value: number }[];
  unit?: string;
}

export const SLIDER_MODELS = [
  'normal-sd',
  'normal-mean',
  'binomial-p',
  'gradient-lr',
  'threshold',
  'bayes-prior',
  'sample-mean',
  'regularisasi',
] as const;
export type BelajarSliderModel = (typeof SLIDER_MODELS)[number];

export interface BelajarSliderParam {
  label: string;
  min: number;
  max: number;
  step: number;
  initial: number;
  unit?: string;
}

export interface BelajarSliderVisual {
  kind: 'slider';
  model: BelajarSliderModel;
  param: BelajarSliderParam;
  note?: string;
}

export type BelajarVisual =
  | BelajarFlowVisual
  | BelajarCompareVisual
  | BelajarBarsVisual
  | BelajarSliderVisual;

export const VISUAL_KINDS = ['flow', 'compare', 'bars', 'slider'] as const;

export interface BelajarVisualBlock {
  type: 'visual';
  heading: string;
  caption?: string;
  visual: BelajarVisual;
}

export const LATIHAN_KINDS = ['prediksi', 'rumpang', 'benarsalah', 'urut'] as const;
export type BelajarLatihanKind = (typeof LATIHAN_KINDS)[number];

export interface BelajarLatihanBlock {
  type: 'latihan';
  kind: BelajarLatihanKind;
  prompt: string;
  feedback: string;
  code?: string;
  options?: string[]; // prediksi | rumpang | benarsalah
  answerIndex?: number; // prediksi | rumpang | benarsalah
  items?: string[]; // urut: urutan BENAR, UI mengacak deterministik dari prompt
}

export type BelajarBlock =
  | BelajarTeksBlock
  | BelajarContohBlock
  | BelajarVisualBlock
  | BelajarLatihanBlock;

export type BelajarBlockType = 'teks' | 'contoh' | 'visual' | 'latihan';

/** Jenis blok efektif; blok lama tanpa type = 'teks', type asing = 'teks' (tidak crash). */
export function blockType(block: { type?: string } | null | undefined): BelajarBlockType {
  const t = block?.type;
  return t === 'contoh' || t === 'visual' || t === 'latihan' ? t : 'teks';
}

// ---------- Gabung bank (bank[] + bankRefs, dedup by id) ----------

/** Gabungkan soal masuk ke bank yang ada; id yang sudah ada tidak diduplikasi. */
export function gabungBank(
  existing: readonly BelajarQuestion[],
  incoming: readonly BelajarQuestion[],
): BelajarQuestion[] {
  const seen = new Set(existing.map((q) => q.id));
  const out = [...existing];
  for (const q of incoming) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    out.push(q);
  }
  return out;
}

// ---------- Latihan urut: acak deterministik dari prompt ----------

export interface UrutChip {
  label: string;
  /** Posisi benar item ini (0 = pertama). */
  urutan: number;
}

/**
 * Acak item latihan urut secara deterministik dari prompt (stabil antar
 * render/perangkat). Hasil tidak pernah sama persis dengan urutan benar
 * bila item > 1, supaya latihan tidak terasa sudah terjawab.
 */
export function acakUrut(items: readonly string[], prompt: string): UrutChip[] {
  const chips = items.map((label, urutan) => ({ label, urutan }));
  const shuffled = seededShuffle(chips, `urut|${prompt}|${items.join('|')}`);
  if (shuffled.length > 1 && shuffled.every((c, i) => c.urutan === i)) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  return shuffled;
}

// ---------- Model slider visual ----------

export interface SliderPoint {
  x: number;
  y: number;
}

export interface SliderSeries {
  label: string;
  points: SliderPoint[];
  dashed?: boolean;
}

export type SliderChart =
  | {
      kind: 'curve';
      series: SliderSeries[];
      markers: { x: number; y: number; label?: string }[];
      xMin: number;
      xMax: number;
      yMax: number;
      xLabel: string;
    }
  | {
      kind: 'bars';
      bars: { label: string; value: number }[];
      yMax: number;
      /** Tampilkan label sumbu-x tiap N batang (1 = semua). */
      labelEvery: number;
    };

export interface SliderModelResult {
  chart: SliderChart;
  /** Bacaan hasil sebagai teks, mis. "P(X = 10) ≈ 17,6%". */
  readout: string[];
}

const fmt = (n: number, digits = 2): string =>
  n.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = (n: number, digits = 1): string => `${fmt(n * 100, digits)}%`;

export function normalPdf(x: number, mean: number, sd: number): number {
  const z = (x - mean) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

function curvePoints(
  f: (x: number) => number,
  xMin: number,
  xMax: number,
  n = 81,
): SliderPoint[] {
  return Array.from({ length: n }, (_, i) => {
    const x = xMin + ((xMax - xMin) * i) / (n - 1);
    return { x, y: f(x) };
  });
}

function binomialPmf(n: number, k: number, p: number): number {
  // Koefisien binomial via perkalian bertahap (stabil untuk n kecil).
  let coef = 1;
  for (let i = 1; i <= k; i++) coef = (coef * (n - k + i)) / i;
  return coef * p ** k * (1 - p) ** (n - k);
}

/** Skor tetap untuk model threshold: [skor, labelPositif]. */
export const THRESHOLD_SCORES: readonly (readonly [number, boolean])[] = [
  [0.97, true], [0.93, true], [0.89, true], [0.85, true], [0.81, true],
  [0.76, true], [0.72, true], [0.68, true], [0.61, true], [0.57, true],
  [0.52, true], [0.44, true], [0.38, true], [0.31, true], [0.24, true],
  [0.88, false], [0.79, false], [0.71, false], [0.66, false], [0.59, false],
  [0.54, false], [0.49, false], [0.45, false], [0.41, false], [0.36, false],
  [0.33, false], [0.28, false], [0.22, false], [0.17, false], [0.12, false],
  [0.08, false], [0.05, false], [0.03, false],
];

export function precisionRecall(threshold: number): {
  precision: number;
  recall: number;
  tp: number;
  fp: number;
  fn: number;
} {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (const [score, positif] of THRESHOLD_SCORES) {
    const prediksiPositif = score >= threshold;
    if (prediksiPositif && positif) tp += 1;
    else if (prediksiPositif && !positif) fp += 1;
    else if (!prediksiPositif && positif) fn += 1;
  }
  return {
    precision: tp + fp === 0 ? 1 : tp / (tp + fp),
    recall: tp + fn === 0 ? 1 : tp / (tp + fn),
    tp,
    fp,
    fn,
  };
}

export const BAYES_SENSITIVITAS = 0.9;
export const BAYES_SPESIFISITAS = 0.95;

export function bayesPosterior(prior: number): number {
  const benar = BAYES_SENSITIVITAS * prior;
  const salah = (1 - BAYES_SPESIFISITAS) * (1 - prior);
  return benar + salah === 0 ? 0 : benar / (benar + salah);
}

/** Langkah gradient descent pada f(x) = x² mulai x0 = 4. */
export function gradientSteps(lr: number, steps = 10, x0 = 4): number[] {
  const xs = [x0];
  for (let i = 0; i < steps; i++) xs.push(xs[i] - lr * 2 * xs[i]);
  return xs;
}

/** Simpangan baku populasi tetap untuk model sample-mean. */
export const SAMPLE_POP_SD = 10;
export const sampleMeanSe = (n: number): number => SAMPLE_POP_SD / Math.sqrt(Math.max(1, n));

/** Bias², varians, dan total sederhana terhadap lambda regularisasi. */
export function biasVariance(lambda: number): { bias2: number; variance: number; total: number } {
  const l = Math.max(0, lambda);
  const bias2 = 0.9 * (l / (l + 1.5)) ** 2;
  const variance = 0.85 / (1 + 2.2 * l);
  return { bias2, variance, total: bias2 + variance + 0.1 };
}

/**
 * Hitung grafik + bacaan hasil untuk satu model slider pada nilai parameter
 * tertentu. `param` (bila ada) dipakai menentukan domain sumbu agar kurva
 * tidak bergeser skala saat slider digeser.
 */
export function sliderModelData(
  model: BelajarSliderModel,
  value: number,
  param?: Pick<BelajarSliderParam, 'min' | 'max'>,
): SliderModelResult {
  switch (model) {
    case 'normal-sd': {
      const sd = Math.max(0.05, value);
      const half = Math.max(4, 2 * (param?.max ?? sd));
      const peakAtMinSd = normalPdf(0, 0, Math.max(0.05, param?.min ?? sd));
      return {
        chart: {
          kind: 'curve',
          series: [{ label: 'Kepadatan', points: curvePoints((x) => normalPdf(x, 0, sd), -half, half) }],
          markers: [
            { x: -sd, y: normalPdf(-sd, 0, sd), label: '−1σ' },
            { x: sd, y: normalPdf(sd, 0, sd), label: '+1σ' },
          ],
          xMin: -half,
          xMax: half,
          yMax: peakAtMinSd * 1.12,
          xLabel: 'x (rata-rata 0)',
        },
        readout: [
          `σ = ${fmt(sd)} · puncak kurva ${fmt(normalPdf(0, 0, sd), 3)}`,
          `P(−σ < X < +σ) ≈ 68,3% · P(−2σ < X < +2σ) ≈ 95,4%`,
          sd <= 1
            ? 'σ kecil: data rapat di sekitar rata-rata, kurva tinggi dan sempit.'
            : 'σ besar: data menyebar jauh, kurva rendah dan lebar — luas total tetap 1.',
        ],
      };
    }
    case 'normal-mean': {
      const mean = value;
      const xMin = (param?.min ?? mean) - 3;
      const xMax = (param?.max ?? mean) + 3;
      return {
        chart: {
          kind: 'curve',
          series: [{ label: 'Kepadatan', points: curvePoints((x) => normalPdf(x, mean, 1), xMin, xMax) }],
          markers: [{ x: mean, y: normalPdf(mean, mean, 1), label: 'μ' }],
          xMin,
          xMax,
          yMax: normalPdf(0, 0, 1) * 1.12,
          xLabel: 'x (σ = 1)',
        },
        readout: [
          `μ = ${fmt(mean)} · median = modus = μ`,
          `P(X < μ) = 50% · P(μ − 1 < X < μ + 1) ≈ 68,3%`,
          'Menggeser μ memindah seluruh kurva; bentuk dan lebarnya tidak berubah.',
        ],
      };
    }
    case 'binomial-p': {
      const p = Math.min(1, Math.max(0, value));
      const n = 20;
      const bars = Array.from({ length: n + 1 }, (_, k) => ({
        label: String(k),
        value: binomialPmf(n, k, p),
      }));
      const mode = bars.reduce((best, b, k) => (b.value > bars[best].value ? k : best), 0);
      return {
        chart: { kind: 'bars', bars, yMax: Math.max(...bars.map((b) => b.value), 0.01) * 1.15, labelEvery: 2 },
        readout: [
          `n = 20 · p = ${fmt(p)} · rata-rata np = ${fmt(n * p, 1)} sukses`,
          `Paling mungkin X = ${mode} · P(X = ${mode}) ≈ ${pct(bars[mode].value)}`,
          `Simpangan baku √(np(1−p)) ≈ ${fmt(Math.sqrt(n * p * (1 - p)))}`,
        ],
      };
    }
    case 'gradient-lr': {
      const lr = Math.max(0, value);
      const xs = gradientSteps(lr);
      const last = xs[xs.length - 1];
      const status =
        lr >= 1
          ? 'Terlalu besar: langkah melompat melewati lembah dan membesar — divergen!'
          : lr > 0.5
            ? 'Berosilasi kiri-kanan lembah, tapi tetap makin dekat.'
            : lr === 0
              ? 'Learning rate 0: tidak bergerak sama sekali.'
              : 'Turun mulus menuju titik terendah.';
      return {
        chart: {
          kind: 'curve',
          series: [{ label: 'f(x) = x²', points: curvePoints((x) => x * x, -5, 5) }],
          markers: xs.map((x, i) => ({
            x: Math.max(-5, Math.min(5, x)),
            y: Math.min(25, x * x),
            label: i === 0 ? 'mulai' : undefined,
          })),
          xMin: -5,
          xMax: 5,
          yMax: 25,
          xLabel: 'x (titik = langkah gradient descent)',
        },
        readout: [
          `learning rate = ${fmt(lr, 3)} · mulai x = 4, sesudah 10 langkah x ≈ ${fmt(last, 3)}`,
          `f(x) terakhir ≈ ${fmt(last * last, 4)} (target 0 di x = 0)`,
          status,
        ],
      };
    }
    case 'threshold': {
      const t = Math.min(1, Math.max(0, value));
      const { precision, recall, tp, fp, fn } = precisionRecall(t);
      const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
      return {
        chart: {
          kind: 'bars',
          bars: [
            { label: 'Precision', value: precision },
            { label: 'Recall', value: recall },
            { label: 'F1', value: f1 },
          ],
          yMax: 1,
          labelEvery: 1,
        },
        readout: [
          `threshold = ${fmt(t)} · TP ${tp} · FP ${fp} · FN ${fn} (dari ${THRESHOLD_SCORES.length} contoh tetap)`,
          `Precision ${pct(precision)} · Recall ${pct(recall)} · F1 ${pct(f1)}`,
          'Threshold naik: precision cenderung naik, recall turun — tukar-menukar, bukan gratis.',
        ],
      };
    }
    case 'bayes-prior': {
      const prior = Math.min(1, Math.max(0, value));
      const posterior = bayesPosterior(prior);
      return {
        chart: {
          kind: 'bars',
          bars: [
            { label: 'Prior', value: prior },
            { label: 'Posterior', value: posterior },
          ],
          yMax: 1,
          labelEvery: 1,
        },
        readout: [
          `P(sakit) awal (prior) = ${pct(prior)}`,
          `Tes positif → P(sakit | positif) ≈ ${pct(posterior)}`,
          `Sensitivitas ${pct(BAYES_SENSITIVITAS, 0)}, spesifisitas ${pct(BAYES_SPESIFISITAS, 0)} — prior kecil membuat positif palsu tetap banyak.`,
        ],
      };
    }
    case 'sample-mean': {
      const n = Math.max(1, Math.round(value));
      const se = sampleMeanSe(n);
      const half = 3 * sampleMeanSe(param?.min ?? 1);
      return {
        chart: {
          kind: 'curve',
          series: [{ label: 'Sebaran rata-rata sampel', points: curvePoints((x) => normalPdf(x, 0, se), -half, half) }],
          markers: [
            { x: -1.96 * se, y: normalPdf(-1.96 * se, 0, se), label: '−1,96·SE' },
            { x: 1.96 * se, y: normalPdf(1.96 * se, 0, se), label: '+1,96·SE' },
          ],
          xMin: -half,
          xMax: half,
          yMax: normalPdf(0, 0, se) * 1.12,
          xLabel: 'selisih rata-rata sampel dari rata-rata populasi',
        },
        readout: [
          `n = ${n} · SE = σ/√n = ${SAMPLE_POP_SD}/√${n} ≈ ${fmt(se)}`,
          `Interval 95% kira-kira ±${fmt(1.96 * se)} dari rata-rata populasi`,
          'n naik 4× lipat, lebar sebaran hanya menyusut 2× (akar kuadrat).',
        ],
      };
    }
    case 'regularisasi': {
      const lambda = Math.max(0, value);
      const xMax = Math.max(param?.max ?? lambda, lambda, 0.1);
      const { bias2, variance, total } = biasVariance(lambda);
      let bestLambda = 0;
      let bestTotal = Infinity;
      for (let i = 0; i <= 200; i++) {
        const l = (xMax * i) / 200;
        const t = biasVariance(l).total;
        if (t < bestTotal) {
          bestTotal = t;
          bestLambda = l;
        }
      }
      return {
        chart: {
          kind: 'curve',
          series: [
            { label: 'Bias²', points: curvePoints((l) => biasVariance(l).bias2, 0, xMax, 61), dashed: true },
            { label: 'Varians', points: curvePoints((l) => biasVariance(l).variance, 0, xMax, 61), dashed: true },
            { label: 'Total error', points: curvePoints((l) => biasVariance(l).total, 0, xMax, 61) },
          ],
          markers: [{ x: lambda, y: total, label: 'λ kamu' }],
          xMin: 0,
          xMax,
          yMax: 1.05,
          xLabel: 'λ (kekuatan regularisasi)',
        },
        readout: [
          `λ = ${fmt(lambda)} · bias² ${fmt(bias2, 3)} · varians ${fmt(variance, 3)} · total ${fmt(total, 3)}`,
          `Total error terkecil di sekitar λ ≈ ${fmt(bestLambda)} pada model sederhana ini`,
          'λ terlalu kecil: model menghafal noise (varians besar). λ terlalu besar: model terlalu kaku (bias besar).',
        ],
      };
    }
  }
}
