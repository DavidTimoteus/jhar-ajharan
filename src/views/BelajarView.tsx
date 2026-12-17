import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Screen } from '../lib/store';
import {
  dueLessons,
  isPreSkipped,
  loadBelajarIndex,
  loadBelajarProgress,
  loadBelajarSubject,
  loadKisiBank,
  localDateKey,
  markPreOutcome,
  pickDaily,
  preScoreText,
  reviewDelayDays,
  saveLessonProgress,
  subjectLessons,
  type BelajarIndex,
  type BelajarLesson,
  type BelajarProgress,
  type BelajarSubject,
  type BelajarSubjectMeta,
  type DailyQuestion,
} from '../lib/belajar';
import InteractiveDiagram from '../components/InteractiveDiagrams';
import RichText from '../components/RichText';
import BelajarBlockView, { BelajarMicroCheckView } from '../components/BelajarBlocks';

interface Props {
  initialSubjectId?: string;
  initialLessonId?: string;
  go: (s: Screen) => void;
}

type Phase = 'pre' | 'materi' | 'post' | 'hasil';
const LETTERS = ['A', 'B', 'C', 'D', 'E'];

export default function BelajarView({ initialSubjectId, initialLessonId, go }: Props) {
  const [index, setIndex] = useState<BelajarIndex | null>(null);
  const [progress, setProgress] = useState<BelajarProgress>({});
  const [subject, setSubject] = useState<BelajarSubject | null>(null);
  const [lesson, setLesson] = useState<BelajarLesson | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    loadBelajarIndex().then(setIndex).catch((e) => setError(String(e?.message ?? e)));
    loadBelajarProgress().then(setProgress).catch(() => {});
  }, []);

  const openSubject = async (meta: BelajarSubjectMeta, lessonId?: string) => {
    try {
      const s = await loadBelajarSubject(meta);
      setSubject(s);
      setLesson(lessonId ? (subjectLessons(s).find((l) => l.id === lessonId) ?? null) : null);
      go({ name: 'belajar', subjectId: s.id, lessonId });
    } catch (e) {
      setError(String((e as Error)?.message ?? e));
    }
  };

  useEffect(() => {
    if (!index || !initialSubjectId) return;
    if (subject?.id === initialSubjectId) {
      const target = initialLessonId
        ? (subjectLessons(subject).find((l) => l.id === initialLessonId) ?? null)
        : null;
      if (target?.id !== lesson?.id) setLesson(target);
      return;
    }
    const meta = index.subjects.find((m) => m.id === initialSubjectId);
    if (meta) void openSubject(meta, initialLessonId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, initialSubjectId, initialLessonId]);

  if (error) {
    return (
      <div className="view">
        <div className="empty-state">
          <p>
            Materi Belajar belum bisa dimuat di perangkat ini. Biasanya karena koneksi
            terputus atau cache aplikasi lama. Coba muat ulang; bila masih gagal, tutup
            lalu buka lagi aplikasinya agar versi terbaru terambil.
          </p>
          <p>
            <small>Detail: {error}</small>
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Coba muat ulang
          </button>{' '}
          <button type="button" className="btn btn-secondary" onClick={() => go({ name: 'home' })}>
            Ke Beranda
          </button>
        </div>
      </div>
    );
  }
  if (!index) return <div className="view loading">Menyiapkan mode Belajar…</div>;

  if (subject && lesson) {
    return (
      <LessonFlow
        key={lesson.id}
        subject={subject}
        lesson={lesson}
        progress={progress}
        onDone={setProgress}
        onBack={() => {
          setLesson(null);
          go({ name: 'belajar', subjectId: subject.id });
        }}
      />
    );
  }
  if (subject) {
    return (
      <SubjectPath
        subject={subject}
        progress={progress}
        go={go}
        onBack={() => {
          setSubject(null);
          go({ name: 'belajar' });
        }}
        onLesson={(l) => {
          setLesson(l);
          go({ name: 'belajar', subjectId: subject.id, lessonId: l.id });
        }}
      />
    );
  }

  const due = dueLessons(progress);
  return (
    <div className="view belajar-page">
      <header className="belajar-head">
        <span className="pill pill-belajar">Mode Belajar</span>
        <h1>Belajar selangkah demi selangkah</h1>
        <p>
          Tiap pelajaran dimulai pre-test (boleh dilewati), lalu materi, lalu post-test.
          Soalnya dirombak setiap hari, dan pelajaran yang sudah selesai dijadwalkan
          untuk diulang.
        </p>
      </header>

      {due.length > 0 && (
        <section className="belajar-due" aria-label="Review jatuh tempo">
          <h2>⏰ Review hari ini ({due.length})</h2>
          <div className="belajar-due-list">
            {due.map((p) => {
              const meta = index.subjects.find((m) => m.id === p.subjectId);
              return (
                <button
                  key={p.lessonId}
                  type="button"
                  className="belajar-due-item"
                  onClick={() => meta && void openSubject(meta, p.lessonId)}
                >
                  <strong>{p.lessonId.replace(/^kisi-/, '').replace(/-/g, ' ')}</strong>
                  <span>
                    {meta?.title ?? p.subjectId} · skor post terakhir {p.postScore}
                    {isPreSkipped(p) ? ' · pre-test dilewati' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {[...new Set(index.subjects.map((m) => m.group))].map((group) => (
        <section key={group} className="belajar-group" aria-label={group}>
          <h2 className="belajar-group-title">{group}</h2>
          <div className="belajar-subject-grid">
            {index.subjects
              .filter((m) => m.group === group)
              .map((meta) => {
          const done = Object.values(progress).filter(
            (p) => p.subjectId === meta.id && p.completed,
          ).length;
          const pct = meta.lessonCount ? Math.round((done / meta.lessonCount) * 100) : 0;
          return (
            <button
              key={meta.id}
              type="button"
              className="belajar-subject-card"
              style={{ '--belajar-color': meta.color } as never}
              onClick={() => void openSubject(meta)}
            >
              <span className="belajar-subject-icon" aria-hidden="true">
                {meta.icon}
              </span>
              <strong>{meta.title}</strong>
              <span className="belajar-subject-sub">{meta.subtitle}</span>
              <span className="belajar-subject-desc">{meta.desc}</span>
              <span className="belajar-progress" aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </span>
              <span className="belajar-subject-meta num">
                {done}/{meta.lessonCount} pelajaran · {meta.bankCount} soal bank · {pct}%
              </span>
            </button>
              );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}

function SubjectPath({
  subject,
  progress,
  go,
  onBack,
  onLesson,
}: {
  subject: BelajarSubject;
  progress: BelajarProgress;
  go: (s: Screen) => void;
  onBack: () => void;
  onLesson: (l: BelajarLesson) => void;
}) {
  const lessons = subjectLessons(subject);
  const firstOpen = lessons.findIndex((l) => !progress[l.id]?.completed);
  let cursor = -1;
  return (
    <div className="view belajar-page" style={{ '--belajar-color': subject.color } as never}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
        ← Semua mata pelajaran
      </button>
      <header className="track-banner belajar-banner">
        <span className="pill">{subject.subtitle}</span>
        <h1>
          {subject.icon} {subject.title}
        </h1>
        <p className="track-banner-desc">{subject.desc}</p>
        {(subject.kind === 'kisi-cpns' || subject.kind === 'kisi-bumn') && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              go({ name: 'materi', family: subject.kind === 'kisi-cpns' ? 'cpns' : 'bumn' })
            }
          >
            Lihat kisi lengkap (tampilan lama)
          </button>
        )}
      </header>

      {subject.units.map((unit) => (
        <section key={unit.id} className="belajar-unit" aria-label={unit.title}>
          <h2 className="belajar-unit-title">{unit.title}</h2>
          <div className="path-wrap">
            {unit.lessons.map((l) => {
              cursor += 1;
              const p = progress[l.id];
              const state = p?.completed ? 'done' : cursor === firstOpen ? 'active' : 'locked';
              const due = p?.completed && p.nextReviewAt <= Date.now();
              return (
                <div key={l.id} className="path-step">
                  <button
                    type="button"
                    className={`path-node is-${state}`}
                    aria-label={`${l.title}${state === 'done' ? ' (selesai)' : ''}`}
                    onClick={() => onLesson(l)}
                  >
                    <span className="path-node-face" aria-hidden="true">
                      {state === 'done' ? '✓' : state === 'active' ? '▶' : '🔒'}
                    </span>
                  </button>
                  <button type="button" className="path-label" onClick={() => onLesson(l)}>
                    <strong>{l.title}</strong>
                    <span>
                      {p?.completed
                        ? `post ${p.postScore} · pre ${preScoreText(p)}${due ? ' · ⏰ review hari ini' : ''}`
                        : state === 'active'
                          ? 'mulai di sini'
                          : 'belum dibuka · tetap bisa diklik'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function LessonFlow({
  subject,
  lesson,
  progress,
  onDone,
  onBack,
}: {
  subject: BelajarSubject;
  lesson: BelajarLesson;
  progress: BelajarProgress;
  onDone: (p: BelajarProgress) => void;
  onBack: () => void;
}) {
  const [bankReady, setBankReady] = useState(false);
  const [phase, setPhase] = useState<Phase>('pre');
  const [cursor, setCursor] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [preAnswers, setPreAnswers] = useState<(number | null)[]>([]);
  const [preSkipped, setPreSkipped] = useState(false);
  const [postAnswers, setPostAnswers] = useState<(number | null)[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    // Selalu muat/gabung bank: pelajaran boleh punya bank[] DAN bankRefs.
    loadKisiBank(lesson)
      .then(() => setBankReady(true))
      .catch(() => setBankReady(true));
  }, [lesson]);

  const daily = useMemo(
    () => (bankReady ? pickDaily(lesson.bank ?? [], lesson.id, localDateKey()) : { pre: [], post: [] }),
    [bankReady, lesson],
  );
  const questions: DailyQuestion[] = phase === 'pre' ? daily.pre : daily.post;
  const current = questions[cursor];
  const preCorrect = daily.pre.filter((d, i) => preAnswers[i] === d.key).length;
  const postCorrect = daily.post.filter((d, i) => postAnswers[i] === d.key).length;

  const finishPost = async (answers: (number | null)[]) => {
    const total = daily.post.length || 1;
    const postOk = daily.post.filter((d, i) => answers[i] === d.key).length;
    const weak = [
      ...new Set(
        daily.post.filter((d, i) => answers[i] !== d.key).map((d) => d.q.topic),
      ),
    ];
    const prev = progress[lesson.id];
    // Skip = preCorrect null: delay murni dari post (sempurna 3 hari, ada
    // salah 1 hari); bonus 7 hari tetap khusus pre+post sempurna.
    const delay = reviewDelayDays(preSkipped ? null : preCorrect, postOk, total);
    const next = await saveLessonProgress({
      lessonId: lesson.id,
      subjectId: subject.id,
      attempts: (prev?.attempts ?? 0) + 1,
      ...markPreOutcome(preCorrect, daily.pre.length, preSkipped),
      postScore: Math.round((postOk / total) * 100),
      bestPostScore: Math.max(prev?.bestPostScore ?? 0, Math.round((postOk / total) * 100)),
      weakTopics: weak,
      lastAt: Date.now(),
      nextReviewAt: Date.now() + delay * 24 * 60 * 60 * 1000,
      completed: true,
    });
    onDone(next);
    setSaved(true);
    setPhase('hasil');
  };

  const answerCurrent = () => {
    if (picked === null || !current) return;
    if (phase === 'pre') {
      const answers = [...preAnswers, picked];
      setPreAnswers(answers);
      setPicked(null);
      if (cursor + 1 >= daily.pre.length) {
        setCursor(0);
        setPhase('materi');
      } else setCursor(cursor + 1);
    } else if (phase === 'post') {
      const answers = [...postAnswers, picked];
      setPostAnswers(answers);
      setPicked(null);
      if (cursor + 1 >= daily.post.length) void finishPost(answers);
      else setCursor(cursor + 1);
    }
  };

  // Lewati pre-test: jawaban parsial dibuang, langsung materi. Post-test
  // tetap jalan normal dan hasil ditandai dilewati (bukan skor 0).
  const skipPreTest = () => {
    setPreSkipped(true);
    setPreAnswers([]);
    setPicked(null);
    setCursor(0);
    setPhase('materi');
  };

  const steps: { id: Phase; label: string }[] = [
    { id: 'pre', label: 'Pre-test' },
    { id: 'materi', label: 'Materi' },
    { id: 'post', label: 'Post-test' },
    { id: 'hasil', label: 'Hasil' },
  ];
  const stepIdx = steps.findIndex((s) => s.id === phase);

  return (
    <div className="view belajar-page" style={{ '--belajar-color': subject.color } as never}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
        ← {subject.title}
      </button>
      <header className="belajar-lesson-head">
        <h1>{lesson.title}</h1>
        <RichText text={lesson.goal} className="belajar-goal" />
        <ol className="belajar-steps" aria-label="Tahap pelajaran">
          {steps.map((s, i) => {
            const skippedStep = s.id === 'pre' && preSkipped && i < stepIdx;
            return (
              <li
                key={s.id}
                className={
                  skippedStep ? 'is-skipped' : i < stepIdx ? 'is-done' : i === stepIdx ? 'is-active' : ''
                }
              >
                <span aria-hidden="true">{skippedStep ? '↷' : i < stepIdx ? '✓' : i + 1}</span>{' '}
                {s.label}
                {skippedStep ? ' (dilewati)' : ''}
              </li>
            );
          })}
        </ol>
      </header>

      {!bankReady && <p className="loading">Menyiapkan bank soal pelajaran…</p>}
      {bankReady && (lesson.bank?.length ?? 0) < 2 && (
        <div className="empty-state">
          <p>Bank soal pelajaran ini belum tersedia di perangkat (mungkin paketnya belum terunduh).</p>
          <button type="button" className="btn btn-primary" onClick={() => setPhase('materi')}>
            Baca materinya dulu
          </button>
        </div>
      )}

      {bankReady && (phase === 'pre' || phase === 'post') && current && (
        <section className="belajar-quiz" aria-label={phase === 'pre' ? 'Pre-test' : 'Post-test'}>
          <p className="belajar-quiz-meta num">
            {phase === 'pre' ? 'Pre-test' : 'Post-test'} · soal {cursor + 1} dari {questions.length}
            {phase === 'pre' ? ' · salah tidak apa-apa, ini pemanasan' : ''}
          </p>
          <div className="belajar-progress" aria-hidden="true">
            <span style={{ width: `${((cursor + 1) / questions.length) * 100}%` }} />
          </div>
          {phase === 'pre' && (
            <div className="belajar-skip-row">
              <button
                type="button"
                className="btn btn-secondary belajar-skip-pre"
                aria-label="Lewati pre-test, langsung ke materi"
                onClick={skipPreTest}
              >
                Lewati pre-test →
              </button>
            </div>
          )}
          <RichText text={current.q.stem} className="belajar-stem" />
          <div className="exam-options" role="radiogroup" aria-label="Pilihan jawaban">
            {current.options.map((opt, i) => {
              const revealed = phase === 'post' && picked !== null;
              const cls = [
                'exam-option',
                picked === i ? 'is-chosen' : '',
                revealed && i === current.key ? 'is-right' : '',
                revealed && picked === i && i !== current.key ? 'is-wrong' : '',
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
                  disabled={revealed}
                  onClick={() => setPicked(i)}
                >
                  <span className="option-badge">{LETTERS[i]}</span>
                  <span className="option-label">{opt}</span>
                </button>
              );
            })}
          </div>

          {phase === 'pre' && (
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={picked === null}
              onClick={answerCurrent}
            >
              {cursor + 1 >= questions.length ? 'Selesai pre-test, lanjut materi' : 'Soal berikutnya'}
            </button>
          )}
          {phase === 'post' && picked !== null && (
            <div
              className={`feedback-banner ${picked === current.key ? 'is-correct' : 'is-incorrect'}`}
              role="status"
            >
              <div className="feedback-banner-inner">
                <span className="feedback-mark" aria-hidden="true">
                  {picked === current.key ? '✓' : '✕'}
                </span>
                <div className="feedback-copy">
                  <strong>
                    {picked === current.key ? 'Benar.' : 'Belum tepat, tidak apa-apa.'}
                  </strong>
                  <RichText text={current.q.explain} />
                  <small>Sumber: {current.q.source}</small>
                </div>
                <button
                  type="button"
                  className={`btn feedback-next ${picked === current.key ? 'btn-primary' : 'btn-danger'}`}
                  onClick={answerCurrent}
                >
                  {cursor + 1 >= questions.length ? 'Lihat hasil' : 'Lanjut'}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {phase === 'materi' && (
        <section className="belajar-material" aria-label="Materi pelajaran">
          {preSkipped ? (
            <p className="belajar-pre-score is-skipped">
              Pre-test dilewati — langsung ke materi. Post-test tetap dikerjakan setelah
              ini untuk mengukur hasil belajarmu.
            </p>
          ) : (
            preAnswers.length > 0 && (
              <p className="belajar-pre-score num">
                Skor pre-test: {preCorrect}/{daily.pre.length}. Jawaban yang tadi belum
                ketemu akan terjawab di materi ini.
              </p>
            )
          )}
          {(lesson.blocks ?? []).map((block, bi) => (
            <div key={bi}>
              <BelajarBlockView block={block} />
              {(lesson.microChecks ?? [])
                .filter((m) => m.afterBlock === bi)
                .map((m, mi) => (
                  <BelajarMicroCheckView key={mi} check={m} />
                ))}
            </div>
          ))}
          {(lesson.microChecks ?? [])
            .filter((m) => m.afterBlock < 0 || m.afterBlock >= (lesson.blocks?.length ?? 0))
            .map((m, mi) => (
              <BelajarMicroCheckView key={`sisa-${mi}`} check={m} />
            ))}
          {lesson.videoSources && lesson.videoSources.length > 0 && (
            <div className="belajar-video-sources">
              <strong>Sumber belajar video</strong>
              <p>
                Materi pelajaran ini disusun juga dari mempelajari video berikut, lalu dicek
                silang ke sumber primer resmi.
              </p>
              <ul>
                {lesson.videoSources.map((v) => (
                  <li key={v.url}>
                    <a href={v.url} target="_blank" rel="noreferrer">
                      ▶ {v.title}
                    </a>{' '}
                    <span>
                      · {v.channel} · {Math.round(v.durationSec / 60)} mnt — {v.concepts}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {lesson.diagramId && (
            <div className="belajar-diagram">
              <InteractiveDiagram diagramId={lesson.diagramId} />
            </div>
          )}
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={daily.post.length === 0}
            onClick={() => {
              setCursor(0);
              setPicked(null);
              setPhase('post');
            }}
          >
            Mulai post-test ({daily.post.length} soal)
          </button>
        </section>
      )}

      {phase === 'hasil' && (
        <section className="belajar-result" aria-label="Hasil pelajaran">
          <h2>{postCorrect >= daily.post.length ? 'Sempurna! 🎉' : 'Pelajaran selesai'}</h2>
          {preSkipped ? (
            <>
              <div className="belajar-score-row num">
                <div>
                  <span>Post-test</span>
                  <strong>
                    {postCorrect}/{daily.post.length}
                  </strong>
                </div>
              </div>
              <p className="belajar-result-note">
                Pre-test dilewati, jadi tidak ada skor awal untuk dibandingkan.
              </p>
            </>
          ) : (
            <div className="belajar-score-row num">
              <div>
                <span>Pre-test</span>
                <strong>
                  {preCorrect}/{daily.pre.length}
                </strong>
              </div>
              <div aria-hidden="true">→</div>
              <div>
                <span>Post-test</span>
                <strong>
                  {postCorrect}/{daily.post.length}
                </strong>
              </div>
            </div>
          )}
          {progress[lesson.id]?.weakTopics?.length ? (
            <p>
              Konsep yang masih perlu diulang:{' '}
              <strong>{progress[lesson.id].weakTopics.join(', ')}</strong>
            </p>
          ) : (
            <p>Semua konsep post-test terjawab benar.</p>
          )}
          <p>
            Review berikutnya dijadwalkan{' '}
            {new Date(
              Date.now() +
                reviewDelayDays(
                  preSkipped ? null : preCorrect,
                  postCorrect,
                  daily.post.length || 1,
                ) *
                  24 *
                  60 *
                  60 *
                  1000,
            ).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
            {saved ? ' dan sudah tersimpan di perangkat ini.' : '.'}
          </p>
          <div className="belajar-result-actions">
            <button type="button" className="btn btn-primary" onClick={onBack}>
              Kembali ke jalur
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setPhase('pre');
                setCursor(0);
                setPicked(null);
                setPreAnswers([]);
                setPreSkipped(false);
                setPostAnswers([]);
                setSaved(false);
              }}
            >
              Ulangi pelajaran
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
