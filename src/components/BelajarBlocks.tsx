// Renderer blok materi bertipe mode Belajar (teks/contoh/visual/latihan).
// Urutan blok apa adanya dari JSON; tiap blok berlabel jenis (signaling).
// Tanpa library eksternal; grafik SVG digambar dari hitungan murni di
// belajar-blocks-core.ts. Defensif: data asing/kurang tidak membuat crash.
import { useMemo, useState } from 'preact/hooks';
import RichText from './RichText';
import {
  acakUrut,
  blockType,
  sliderModelData,
  type BelajarBlock,
  type BelajarCoba,
  type BelajarLatihanBlock,
  type BelajarSliderVisual,
  type BelajarTeksBlock,
  type BelajarVisual,
  type SliderChart,
} from '../lib/belajar-blocks-core';
import type { BelajarMicroCheck } from '../lib/belajar';

const BLOCK_LABEL: Record<string, string> = {
  teks: 'Konsep',
  contoh: 'Contoh',
  visual: 'Visual',
  latihan: 'Latihan',
};

const LATIHAN_LABEL: Record<string, string> = {
  prediksi: 'Prediksi dulu',
  rumpang: 'Isi rumpang',
  benarsalah: 'Benar atau salah',
  urut: 'Urutkan',
};

export default function BelajarBlockView({ block }: { block: BelajarBlock }) {
  const type = blockType(block);
  // Blok lama tanpa type (atau type asing dari konten masa depan) = teks.
  const teks = type === 'teks' ? (block as BelajarTeksBlock) : null;
  return (
    <article className={`belajar-block is-${type}`}>
      <span className="belajar-block-label">{BLOCK_LABEL[type]}</span>
      {teks && (
        <>
          <h2>{teks.heading}</h2>
          <RichText text={teks.body ?? ''} />
          {teks.example && (
            <div className="belajar-example">
              <strong>Contoh</strong>
              <RichText text={teks.example} />
            </div>
          )}
        </>
      )}
      {type === 'contoh' && block.type === 'contoh' && <ContohBlock block={block} />}
      {type === 'visual' && block.type === 'visual' && (
        <>
          <h2>{block.heading}</h2>
          <VisualView visual={block.visual} />
          {block.caption && <RichText text={block.caption} className="belajar-caption" />}
        </>
      )}
      {type === 'latihan' && block.type === 'latihan' && <LatihanBlock block={block} />}
    </article>
  );
}

/** Micro-check lama (afterBlock) tetap dirender dengan gaya latihan. */
export function BelajarMicroCheckView({ check }: { check: BelajarMicroCheck }) {
  return (
    <div className="belajar-block is-latihan belajar-micro-block">
      <span className="belajar-block-label">Latihan · Cek cepat</span>
      <ChoiceQuestion
        prompt={check.prompt}
        options={check.options ?? []}
        answerIndex={check.answerIndex}
        feedback={check.feedback}
      />
    </div>
  );
}

// ---------- Pilihan ganda umpan balik langsung (coba/latihan/micro) ----------

function ChoiceQuestion({
  prompt,
  options,
  answerIndex,
  feedback,
  code,
}: {
  prompt: string;
  options: string[];
  answerIndex: number;
  feedback: string;
  code?: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const benar = picked !== null && picked === answerIndex;
  return (
    <div className="belajar-choice-q">
      <RichText text={prompt} className="belajar-choice-prompt" />
      {code && <CodeBlock code={code} />}
      <div className="belajar-choice-options" role="radiogroup" aria-label="Pilihan jawaban">
        {options.map((opt, i) => {
          const cls = [
            'belajar-choice',
            picked === i ? 'is-picked' : '',
            picked !== null && i === answerIndex ? 'is-correct' : '',
            picked === i && i !== answerIndex ? 'is-wrong' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={picked === i}
              className={cls}
              onClick={() => setPicked(i)}
            >
              <span className="belajar-choice-mark" aria-hidden="true">
                {picked !== null && i === answerIndex
                  ? '✓'
                  : picked === i
                    ? '✕'
                    : String.fromCharCode(65 + i)}
              </span>
              <RichText text={opt} inline />
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className={`belajar-feedback ${benar ? 'is-correct' : 'is-wrong'}`} role="status">
          <strong>{benar ? 'Benar! ' : 'Belum tepat. '}</strong>
          <RichText text={feedback} inline />
        </div>
      )}
    </div>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="belajar-code">
      <code>{code}</code>
    </pre>
  );
}

// ---------- Contoh: worked example bertahap + fading ----------

function ContohBlock({ block }: { block: Extract<BelajarBlock, { type: 'contoh' }> }) {
  const steps = block.steps ?? [];
  const [shown, setShown] = useState(1);
  const allShown = shown >= steps.length;
  return (
    <>
      <h2>{block.heading}</h2>
      {block.intro && <RichText text={block.intro} />}
      <ol className="belajar-steps-list">
        {steps.slice(0, shown).map((step, i) => (
          <li key={i} className="belajar-step">
            <span className="belajar-step-num" aria-hidden="true">
              {i + 1}
            </span>
            <div className="belajar-step-body">
              <strong>{step.label}</strong>
              <RichText text={step.body} />
              {step.code && <CodeBlock code={step.code} />}
            </div>
          </li>
        ))}
      </ol>
      {steps.length > 1 && (
        <div className="belajar-step-actions">
          {!allShown ? (
            <button
              type="button"
              className="btn btn-secondary belajar-next-step"
              onClick={() => setShown((s) => Math.min(steps.length, s + 1))}
            >
              Langkah berikutnya ({shown}/{steps.length})
            </button>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShown(1)}>
              ↺ Ulangi dari langkah pertama
            </button>
          )}
        </div>
      )}
      {block.coba && allShown && (
        <div className="belajar-coba">
          <strong className="belajar-coba-title">Sekarang giliranmu</strong>
          <ChoiceQuestion {...(block.coba as BelajarCoba)} />
        </div>
      )}
    </>
  );
}

// ---------- Visual ----------

function VisualView({ visual }: { visual: BelajarVisual }) {
  if (!visual || typeof visual !== 'object') return null;
  switch (visual.kind) {
    case 'flow':
      return <FlowVisual steps={visual.steps ?? []} />;
    case 'compare':
      return (
        <div className="belajar-compare">
          {[visual.left, visual.right].map((side, i) => (
            <div key={i} className={`belajar-compare-card ${i === 0 ? 'is-left' : 'is-right'}`}>
              <strong>{side?.title}</strong>
              <ul>
                {(side?.points ?? []).map((point, j) => (
                  <li key={j}>
                    <RichText text={point} inline />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    case 'bars':
      return <BarsChart data={visual.data ?? []} unit={visual.unit} />;
    case 'slider':
      return <SliderVisual visual={visual} />;
    default:
      return null;
  }
}

function FlowVisual({ steps }: { steps: { label: string; desc?: string }[] }) {
  const [active, setActive] = useState(0);
  const current = steps[active];
  return (
    <div className="belajar-flow">
      <div className="belajar-flow-track" aria-hidden="true">
        <span className="belajar-flow-dot" />
      </div>
      <ol className="belajar-flow-steps">
        {steps.map((step, i) => (
          <li key={i} className="belajar-flow-item">
            {i > 0 && (
              <span className="belajar-flow-arrow" aria-hidden="true">
                →
              </span>
            )}
            <button
              type="button"
              className={`belajar-flow-step ${i === active ? 'is-active' : ''}`}
              aria-pressed={i === active}
              onClick={() => setActive(i)}
            >
              <span className="belajar-flow-num" aria-hidden="true">
                {i + 1}
              </span>
              <RichText text={step.label} inline />
            </button>
          </li>
        ))}
      </ol>
      {current?.desc && (
        <div className="belajar-flow-desc" role="status">
          <RichText text={current.desc} />
        </div>
      )}
    </div>
  );
}

// ---------- Grafik SVG (batang & kurva) ----------

const CHART_W = 320;
const CHART_H = 180;
const PAD = { left: 34, right: 10, top: 16, bottom: 30 };

function BarsChart({
  data,
  unit,
  labelEvery = 1,
  yMax: yMaxProp,
}: {
  data: { label: string; value: number }[];
  unit?: string;
  labelEvery?: number;
  yMax?: number;
}) {
  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const yMax = yMaxProp ?? Math.max(...data.map((d) => d.value), 0) * 1.15;
  const slot = data.length ? innerW / data.length : innerW;
  const barW = Math.max(3, Math.min(38, slot * 0.68));
  const fmtVal = (v: number) =>
    v.toLocaleString('id-ID', { maximumFractionDigits: Math.abs(v) < 1 && v !== 0 ? 3 : 2 });
  return (
    <figure className="belajar-chart-wrap">
      <svg
        className="belajar-chart"
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        role="img"
        aria-label={data.map((d) => `${d.label}: ${fmtVal(d.value)}${unit ? ` ${unit}` : ''}`).join('; ')}
      >
        <line
          className="belajar-chart-axis"
          x1={PAD.left}
          y1={PAD.top + innerH}
          x2={CHART_W - PAD.right}
          y2={PAD.top + innerH}
        />
        {data.map((d, i) => {
          const h = yMax > 0 ? Math.max(0, (d.value / yMax) * innerH) : 0;
          const x = PAD.left + slot * i + (slot - barW) / 2;
          const y = PAD.top + innerH - h;
          const showLabel = i % labelEvery === 0 || i === data.length - 1;
          const showValue = data.length <= 8;
          return (
            <g key={i}>
              <rect className="belajar-chart-bar" x={x} y={y} width={barW} height={h} rx={3} />
              {showValue && (
                <text className="belajar-chart-value" x={x + barW / 2} y={y - 4}>
                  {fmtVal(d.value)}
                </text>
              )}
              {showLabel && (
                <text
                  className="belajar-chart-label"
                  x={x + barW / 2}
                  y={PAD.top + innerH + 15}
                >
                  {d.label.length > 12 ? `${d.label.slice(0, 11)}…` : d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {unit && <figcaption className="belajar-chart-unit">Satuan: {unit}</figcaption>}
    </figure>
  );
}

function CurveChart({ chart }: { chart: Extract<SliderChart, { kind: 'curve' }> }) {
  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const sx = (x: number) => PAD.left + ((x - chart.xMin) / (chart.xMax - chart.xMin)) * innerW;
  const sy = (y: number) =>
    PAD.top + innerH - Math.max(0, Math.min(1, y / (chart.yMax || 1))) * innerH;
  const path = (points: { x: number; y: number }[]) =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const fmtTick = (v: number) =>
    v.toLocaleString('id-ID', { maximumFractionDigits: Math.abs(v) < 10 ? 1 : 0 });
  return (
    <figure className="belajar-chart-wrap">
      <svg className="belajar-chart" viewBox={`0 0 ${CHART_W} ${CHART_H}`} role="img" aria-label={chart.xLabel}>
        <line
          className="belajar-chart-axis"
          x1={PAD.left}
          y1={PAD.top + innerH}
          x2={CHART_W - PAD.right}
          y2={PAD.top + innerH}
        />
        <line className="belajar-chart-axis" x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + innerH} />
        {chart.series.map((s, i) => (
          <path
            key={i}
            className={`belajar-chart-line is-s${i} ${s.dashed ? 'is-dashed' : ''}`}
            d={path(s.points)}
          />
        ))}
        {chart.markers.map((m, i) => (
          <g key={i}>
            <circle className="belajar-chart-marker" cx={sx(m.x)} cy={sy(m.y)} r={4} />
            {m.label && (
              <text className="belajar-chart-value" x={sx(m.x)} y={sy(m.y) - 8}>
                {m.label}
              </text>
            )}
          </g>
        ))}
        <text className="belajar-chart-label" x={PAD.left} y={PAD.top + innerH + 15}>
          {fmtTick(chart.xMin)}
        </text>
        <text className="belajar-chart-label" x={CHART_W - PAD.right} y={PAD.top + innerH + 15}>
          {fmtTick(chart.xMax)}
        </text>
      </svg>
      <figcaption className="belajar-chart-legend">
        {chart.series.map((s, i) => (
          <span key={i} className={`belajar-legend-item is-s${i}`}>
            {s.label}
          </span>
        ))}
        <span className="belajar-chart-unit">{chart.xLabel}</span>
      </figcaption>
    </figure>
  );
}

function SliderVisual({ visual }: { visual: BelajarSliderVisual }) {
  const param = visual.param;
  const [value, setValue] = useState(param?.initial ?? 0);
  const result = useMemo(
    () => (param ? sliderModelData(visual.model, value, param) : null),
    [visual.model, value, param],
  );
  if (!param || !result) return null;
  const decimals = Math.max(0, Math.min(4, -Math.floor(Math.log10(param.step || 1))));
  const shown = value.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return (
    <div className="belajar-slider">
      {result.chart.kind === 'curve' ? (
        <CurveChart chart={result.chart} />
      ) : (
        <BarsChart data={result.chart.bars} labelEvery={result.chart.labelEvery} yMax={result.chart.yMax} />
      )}
      <label className="belajar-slider-control">
        <span className="belajar-slider-label">
          {param.label}:{' '}
          <output className="num">
            {shown}
            {param.unit?.trim() ? ` ${param.unit.trim()}` : ''}
          </output>
        </span>
        <input
          type="range"
          min={param.min}
          max={param.max}
          step={param.step}
          value={value}
          aria-label={param.label}
          onInput={(e) => setValue(Number((e.target as HTMLInputElement).value))}
        />
        <span className="belajar-slider-range num" aria-hidden="true">
          <span>{param.min.toLocaleString('id-ID')}</span>
          <span>{param.max.toLocaleString('id-ID')}</span>
        </span>
      </label>
      <ul className="belajar-readout">
        {result.readout.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      {visual.note && <RichText text={visual.note} className="belajar-caption" />}
    </div>
  );
}

// ---------- Latihan ----------

function LatihanBlock({ block }: { block: BelajarLatihanBlock }) {
  return (
    <>
      <span className="belajar-latihan-kind">{LATIHAN_LABEL[block.kind] ?? 'Latihan'}</span>
      {block.kind === 'urut' ? (
        <UrutLatihan block={block} />
      ) : (
        <ChoiceQuestion
          prompt={block.prompt}
          options={block.options ?? []}
          answerIndex={block.answerIndex ?? -1}
          feedback={block.feedback}
          code={block.code}
        />
      )}
    </>
  );
}

function UrutLatihan({ block }: { block: BelajarLatihanBlock }) {
  const items = block.items ?? [];
  const chips = useMemo(() => acakUrut(items, block.prompt), [items, block.prompt]);
  const [picked, setPicked] = useState<number[]>([]); // urutan benar yang sudah terkunci
  const [wrong, setWrong] = useState<number | null>(null); // indeks chip yang salah klik
  const done = picked.length === items.length && items.length > 0;

  const click = (chipIdx: number) => {
    if (done) return;
    const chip = chips[chipIdx];
    if (picked.includes(chip.urutan)) return;
    if (chip.urutan === picked.length) {
      setPicked([...picked, chip.urutan]);
      setWrong(null);
    } else {
      setWrong(chipIdx);
    }
  };

  return (
    <div className="belajar-urut">
      <RichText text={block.prompt} className="belajar-choice-prompt" />
      {block.code && <CodeBlock code={block.code} />}
      <p className="belajar-urut-hint">
        Klik item sesuai urutan yang benar, mulai dari yang pertama. ({picked.length}/
        {items.length})
      </p>
      {picked.length > 0 && (
        <ol className="belajar-urut-done" aria-label="Urutan yang sudah benar">
          {picked.map((urutan) => (
            <li key={urutan}>{items[urutan]}</li>
          ))}
        </ol>
      )}
      <div className="belajar-urut-chips">
        {chips.map((chip, i) => {
          const locked = picked.includes(chip.urutan);
          return (
            <button
              key={i}
              type="button"
              className={`belajar-urut-chip ${locked ? 'is-locked' : ''} ${wrong === i ? 'is-wrong' : ''}`}
              disabled={locked || done}
              aria-pressed={locked}
              onClick={() => click(i)}
            >
              {locked ? '✓ ' : ''}
              {chip.label}
            </button>
          );
        })}
      </div>
      {wrong !== null && !done && (
        <div className="belajar-feedback is-wrong" role="status">
          <strong>Belum urutan berikutnya.</strong> Pikirkan langkah apa yang harus terjadi
          sebelum item itu, lalu coba lagi.
        </div>
      )}
      {done && (
        <div className="belajar-feedback is-correct" role="status">
          <strong>Urutan lengkap dan benar! </strong>
          <RichText text={block.feedback} inline />
        </div>
      )}
      {picked.length > 0 && !done && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setPicked([]);
            setWrong(null);
          }}
        >
          ↺ Ulangi urutan
        </button>
      )}
    </div>
  );
}
