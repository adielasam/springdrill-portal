'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PwaSetup from './PwaSetup';
import { PACK_SUBJECTS, PACK_YEARS, buildRun, loadPack, packsSavedForOffline, type Pack, type PackSubject, type RunQuestion } from './packs';
import { clearHistory, loadHistory, recordAttempt, type Attempt } from './history';

const SECONDS_PER_QUESTION = 60; // Practice mode: 1 minute per question.
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

// Local-history storage key. Must match HISTORY_KEY in history.ts — that
// module owns the store, and this page only clears the device copy when
// the student asks to reset scores.
const HISTORY_STORAGE_KEY = 'sd-waec-history-v1';

type Phase = 'setup' | 'instructions' | 'running' | 'review';
type Mode = 'practice' | 'study';

// A run that has been built but not yet started: the instruction modal
// shows first, and the countdown only begins when the student taps
// "Start Quiz" in the modal. The pending run is discarded if the
// student goes back to setup.
interface PendingRun {
  questions: RunQuestion[];
  meta: { subjectLabel: string; subjectSlug?: PackSubject; year: string; mode: Mode };
  totalSeconds: number;
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function ClockIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 6.5C10 4.8 7.2 4.2 4 4.2v13.6c3.2 0 6 .6 8 2.3 2-1.7 4.8-2.3 8-2.3V4.2c-3.2 0-6 .6-8 2.3z" />
      <path d="M12 6.5v13.6" />
    </svg>
  );
}

// Practice/Study toggle cards.
function PracticeStudyCards({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <fieldset className="sd-wp-field">
      <legend className="sd-wp-field-label">How do you want to practise?</legend>
      <div className="sd-wp-modes" role="group" aria-label="Mode">
        <button
          type="button"
          className={mode === 'practice' ? 'sd-wp-mode-card sd-wp-mode-card-active' : 'sd-wp-mode-card'}
          aria-pressed={mode === 'practice'}
          onClick={() => onChange('practice')}
        >
          <span className="sd-wp-mode-icon"><ClockIcon /></span>
          <span className="sd-wp-mode-name">Practice</span>
          <span className="sd-wp-mode-desc">Timed set, like the real exam. Answers and explanations at the end.</span>
          <span className="sd-wp-mode-tag">Timed · 1 min per question</span>
        </button>
        <button
          type="button"
          className={mode === 'study' ? 'sd-wp-mode-card sd-wp-mode-card-active' : 'sd-wp-mode-card'}
          aria-pressed={mode === 'study'}
          onClick={() => onChange('study')}
        >
          <span className="sd-wp-mode-icon"><BookIcon /></span>
          <span className="sd-wp-mode-name">Study</span>
          <span className="sd-wp-mode-desc">No timer. Your answer locks when picked, and the explanation shows straight away.</span>
          <span className="sd-wp-mode-tag">Untimed · Answers as you go</span>
        </button>
      </div>
    </fieldset>
  );
}

export default function WaecPractice({ initialSubject }: { initialSubject?: PackSubject }) {
  // Environment state.
  const [online, setOnline] = useState(true);
  const [offlineReady, setOfflineReady] = useState(false);
  const [history, setHistory] = useState<Attempt[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);

  // Setup state. The sample ships one subject only: Mathematics.
  const [subject, setSubject] = useState<PackSubject>(initialSubject ?? 'mathematics');
  const [year, setYear] = useState('RANDOM');
  const [size, setSize] = useState(20);
  const [mode, setMode] = useState<Mode>('practice');
  const [pack, setPack] = useState<Pack | null>(null);
  const [packError, setPackError] = useState('');
  // Per-subject question counts, loaded from the JSON bundles: the picker
  // never assumes a fixed number of subjects or questions per pack.
  const [packCounts, setPackCounts] = useState<Partial<Record<PackSubject, number>>>({});

  // Run state.
  const [phase, setPhase] = useState<Phase>('setup');
  const [questions, setQuestions] = useState<RunQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [locked, setLocked] = useState<boolean[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [result, setResult] = useState<{ correct: number; total: number } | null>(null);
  const [syncNote, setSyncNote] = useState('');
  const [runMeta, setRunMeta] = useState<{ subjectLabel: string; subjectSlug?: PackSubject; year: string; mode: Mode }>({ subjectLabel: '', year: '', mode: 'practice' });
  // Pending run awaiting the instruction modal's "Start Quiz". Null
  // outside the instructions phase.
  const [pendingRun, setPendingRun] = useState<PendingRun | null>(null);
  const finishedRef = useRef(false);
  // Scroll anchors: the question block and the review score hero. Their
  // scroll-margin-top (WAEC_STYLES) holds them clear of the sticky bars.
  const questionRef = useRef<HTMLDivElement>(null);
  const scoreRef = useRef<HTMLDivElement>(null);

  // Online/offline + offline-ready + history, on mount and whenever
  // connectivity returns.
  const refreshEnvironment = useCallback(async () => {
    setOnline(navigator.onLine);
    setOfflineReady(await packsSavedForOffline());
    setHistory(loadHistory());
  }, []);

  useEffect(() => {
    void refreshEnvironment();
    const onOnline = () => { void refreshEnvironment(); };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshEnvironment]);

  // Preload the selected subject's pack: warms the offline cache and gives
  // the setup screen its question counts.
  useEffect(() => {
    let cancelled = false;
    setPackError('');
    loadPack(subject)
      .then((loaded) => { if (!cancelled) setPack(loaded); })
      .catch(() => {
        if (!cancelled) {
          setPack(null);
          setPackError('Could not load the question pack. Check your connection and try again.');
        }
      });
    return () => { cancelled = true; };
  }, [subject]);

  // Load every pack's count once: the subject cards show real counts from
  // the bundles, and every pack is warmed into the offline cache. New
  // packs appear automatically when added to PACK_SUBJECTS.
  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      PACK_SUBJECTS.map((s) =>
        loadPack(s.slug).then(
          (loaded) => [s.slug, loaded.questions.length] as const,
          () => [s.slug, 0] as const,
        ),
      ),
    ).then((entries) => {
      if (!cancelled) setPackCounts(Object.fromEntries(entries));
    });
    return () => { cancelled = true; };
  }, []);

  const available = pack
    ? year === 'RANDOM'
      ? pack.questions.length
      : pack.questions.filter((q) => q.year === year).length
    : 0;
  const effectiveSize = Math.min(size, available);

  // Progress dashboard stats — computed ONLY from the local history on
  // this device. Empty history shows 0% / 0 XP honestly, never an error.
  const setsDone = history.length;
  const readiness = setsDone === 0
    ? 0
    : Math.round((history.reduce((sum, a) => sum + (a.total > 0 ? a.correct / a.total : 0), 0) / setsDone) * 100);
  const xp = history.reduce((sum, a) => sum + a.correct, 0);

  const resetScores = () => {
    clearHistory();
    setHistory([]);
    setConfirmReset(false);
  };

  // Start functions build the run and show the instruction modal. The
  // run itself — and its countdown — only begins when the student taps
  // "Start Quiz" in the modal (see confirmStart below).
  const startRun = useCallback(async () => {
    setPackError('');
    let activePack: Pack;
    try {
      // Memoized: returns the preloaded pack when available, fetches otherwise.
      activePack = await loadPack(subject);
      setPack(activePack);
    } catch {
      setPackError('Could not load the question pack. Check your connection and try again.');
      return;
    }
    const { questions: runQuestions } = buildRun(activePack, year, size);
    if (runQuestions.length === 0) {
      setPackError('No questions found for that subject and year.');
      return;
    }
    setPendingRun({
      questions: runQuestions,
      meta: {
        subjectLabel: PACK_SUBJECTS.find((s) => s.slug === subject)?.label ?? subject,
        subjectSlug: subject,
        year,
        mode,
      },
      totalSeconds: runQuestions.length * SECONDS_PER_QUESTION,
    });
    setPhase('instructions');
  }, [subject, year, size, mode]);

  // Shared run reset: every start function funnels through the same
  // state shape so the quiz screen and review never see a half-set run.
  const beginRun = useCallback(async (
    runQuestions: RunQuestion[],
    meta: { subjectLabel: string; subjectSlug?: PackSubject; year: string; mode: Mode },
    totalSeconds: number,
  ) => {
    finishedRef.current = false;
    setQuestions(runQuestions);
    setAnswers(new Array(runQuestions.length).fill(null));
    setLocked(new Array(runQuestions.length).fill(false));
    setIndex(0);
    setConfirmSubmit(false);
    setResult(null);
    setSecondsLeft(totalSeconds);
    setRunMeta(meta);
    setPhase('running');
    setOfflineReady(await packsSavedForOffline());
  }, []);

  // The instruction modal's "Start Quiz": the countdown starts here and
  // nowhere earlier — the timer effect only runs in the running phase.
  const confirmStart = useCallback(() => {
    if (!pendingRun) return;
    const run = pendingRun;
    setPendingRun(null);
    void beginRun(run.questions, run.meta, run.totalSeconds);
  }, [pendingRun, beginRun]);

  const finishRun = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const correct = questions.reduce((sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0), 0);
    const total = questions.length;
    setResult({ correct, total });
    setPhase('review');
    // History stays on this device only: the WAEC sample has no sync.
    recordAttempt({
      subject: runMeta.subjectLabel,
      year: runMeta.year,
      size: total,
      mode: runMeta.mode,
      correct,
      total,
    });
    setHistory(loadHistory());
    setSyncNote('Kept on this device only.');
  }, [questions, answers, runMeta]);

  // "Practise again" rebuilds the same kind of run.
  const restartRun = useCallback(() => {
    void startRun();
  }, [startRun]);

  // Practice-mode countdown. Study mode has no timer.
  useEffect(() => {
    if (phase !== 'running' || runMeta.mode !== 'practice') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, runMeta.mode]);

  useEffect(() => {
    if (phase === 'running' && runMeta.mode === 'practice' && secondsLeft === 0 && questions.length > 0) {
      finishRun();
    }
  }, [secondsLeft, phase, runMeta.mode, questions.length, finishRun]);

  // Keep the current question fully below the sticky bars. On starting a
  // set and on every question change, scroll the question block into view;
  // its scroll-margin-top (WAEC_STYLES) clears the sticky site header
  // plus the sticky run header.
  useEffect(() => {
    if (phase !== 'running') return;
    questionRef.current?.scrollIntoView({ block: 'start' });
  }, [phase, index]);

  // Same for the review score hero: the run header is unmounted in review,
  // so only the site header needs clearing (see .sd-wp-score).
  useEffect(() => {
    if (phase !== 'review') return;
    scoreRef.current?.scrollIntoView({ block: 'start' });
  }, [phase]);

  const pickAnswer = useCallback((optionIndex: number) => {
    if (phase !== 'running') return;
    if (runMeta.mode === 'study' && locked[index]) return; // Study answers lock once picked.
    setAnswers((prev) => {
      const next = prev.slice();
      next[index] = optionIndex;
      return next;
    });
    if (runMeta.mode === 'study') {
      setLocked((prev) => {
        const next = prev.slice();
        next[index] = true;
        return next;
      });
    }
    setConfirmSubmit(false);
  }, [phase, runMeta.mode, index, locked]);

  // Keyboard shortcuts (desktop CBT feel): A–E / 1–5 answer, arrows move.
  useEffect(() => {
    if (phase !== 'running') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const key = e.key.toLowerCase();
      const letterIndex = ['a', 'b', 'c', 'd', 'e'].indexOf(key);
      const digitIndex = ['1', '2', '3', '4', '5'].indexOf(key);
      if (letterIndex >= 0 || digitIndex >= 0) {
        e.preventDefault();
        pickAnswer(letterIndex >= 0 ? letterIndex : digitIndex);
        return;
      }
      if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault();
        setIndex(index - 1);
        setConfirmSubmit(false);
      } else if (e.key === 'ArrowRight' && index < questions.length - 1) {
        e.preventDefault();
        setIndex(index + 1);
        setConfirmSubmit(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, index, questions.length, pickAnswer]);

  const unanswered = answers.filter((a) => a === null).length;
  const answeredCount = questions.length - unanswered;
  const progressPct = questions.length > 0 ? Math.round(((index + 1) / questions.length) * 100) : 0;

  const onSubmitClick = () => {
    if (unanswered > 0 && !confirmSubmit) {
      setConfirmSubmit(true);
      return;
    }
    finishRun();
  };

  const backToSetup = () => {
    setPhase('setup');
    setPendingRun(null);
    setConfirmSubmit(false);
    setConfirmReset(false);
    setHistory(loadHistory());
  };

  // The instruction modal never traps the student: Escape returns to
  // setup, and so does clicking the dimmed overlay (see the modal JSX).
  useEffect(() => {
    if (phase !== 'instructions') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') backToSetup();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const current = questions[index];

  // Instruction-modal copy: title, intro and rules adapt to the pending
  // run. Every rule states true behaviour only — shuffling, answer
  // changes, timer and review are exactly what the run screen does.
  const modalCopy = useMemo(() => {
    if (!pendingRun) return null;
    const n = pendingRun.questions.length;
    const { meta } = pendingRun;
    const timed = meta.mode === 'practice';
    const yearPart = meta.year === 'RANDOM' ? ', drawn from all years' : ` from ${meta.year}`;
    return {
      title: `${meta.subjectLabel} Quiz`,
      intro: timed
        ? `A timed ${n}-question ${meta.subjectLabel} set${yearPart}. Read each question carefully — you can change your answers before you submit.`
        : `An untimed ${n}-question ${meta.subjectLabel} study set${yearPart}. Take your time — the explanation shows as soon as you answer.`,
      rules: [
        ...(timed
          ? [`${n} questions, ${n} minutes — 1 minute per question. The timer starts when you tap Start Quiz.`]
          : [`${n} questions, no timer.`, 'Your answer locks when you pick it — the correct answer and explanation show straight away.']),
        'Questions are shuffled, so every set is different.',
        ...(timed ? ['You can change an answer any time before you submit.'] : []),
        'Unanswered questions count as wrong.',
        'Your score, the correct answers and full explanations show at the end.',
      ],
    };
  }, [pendingRun]);

  // One review entry.
  const reviewArticle = (q: RunQuestion, i: number) => {
    const mine = answers[i];
    return (
      <article key={q.id} className="sd-wp-review-q">
        <p className="sd-wp-q-meta">
          <span className="sd-wp-chip">Question {i + 1}</span>
          {q.subjectLabel && <span className="sd-wp-chip">{q.subjectLabel}</span>}
          <span className="sd-wp-chip">{q.topic}</span>
          <span className="sd-wp-chip">{q.year}</span>
        </p>
        <p className="sd-wp-stem">{q.text}</p>
        <ul className="sd-wp-review-options">
          {q.options.map((option, oi) => {
            let className = 'sd-wp-review-option';
            if (oi === q.answer) className += ' sd-wp-option-correct';
            else if (oi === mine) className += ' sd-wp-option-wrong';
            return (
              <li key={oi} className={className}>
                <span className="sd-wp-option-letter">{OPTION_LETTERS[oi]}</span>
                <span>{option}</span>
                {oi === q.answer && <span className="sd-wp-badge">Correct answer</span>}
                {oi === mine && oi !== q.answer && <span className="sd-wp-badge">Your answer</span>}
              </li>
            );
          })}
        </ul>
        {mine === null && <p className="sd-wp-note">You did not answer this question.</p>}
        <p className="sd-wp-expl"><strong>Explanation:</strong> {q.explanation}</p>
      </article>
    );
  };

  return (
    <div className="sd-wp-card">
      {/* Connection + offline status: always honest about what works. */}
      <p className="sd-wp-status" role="status">
        <span className={online ? 'sd-wp-dot' : 'sd-wp-dot sd-wp-dot-off'} aria-hidden="true" />
        {online ? 'Online' : 'Offline — practice still works.'}
        {offlineReady && <span className="sd-wp-offline-ready"> Packs saved on this device for offline use.</span>}
        {!offlineReady && online && <span> Packs save to this device automatically on first use.</span>}
      </p>

      <p className="sd-wp-note">Practising as a guest — scores stay on this device only. WAEC sets use objective questions, like Paper 1 of the real exam.</p>

      {/* The setup screen stays mounted while the instruction modal is
          open, dimmed behind the overlay — the modal is a step over the
          dashboard, not a separate page. */}
      {(phase === 'setup' || phase === 'instructions') && (
        <>
          {/* Progress dashboard: Readiness + XP from local history only. */}
          <section className="sd-wp-dash" aria-label="Your progress on this device">
            <div className="sd-wp-dash-head">
              <h3 className="sd-wp-dash-title">Your progress</h3>
              <span className="sd-wp-dash-sub">On this device only</span>
            </div>
            <div className="sd-wp-dash-grid">
              <div className="sd-wp-stat">
                <span className="sd-wp-stat-num">{readiness}%</span>
                <span className="sd-wp-stat-label">Readiness</span>
                <span className="sd-wp-stat-sub">{setsDone === 0 ? 'Average score across your sets' : `Average across ${setsDone} set${setsDone === 1 ? '' : 's'}`}</span>
              </div>
              <div className="sd-wp-stat">
                <span className="sd-wp-stat-num">{xp}</span>
                <span className="sd-wp-stat-label">XP</span>
                <span className="sd-wp-stat-sub">Total correct answers</span>
              </div>
              <div className="sd-wp-stat">
                <span className="sd-wp-stat-num">{setsDone}</span>
                <span className="sd-wp-stat-label">Sets done</span>
                <span className="sd-wp-stat-sub">Practice + Study</span>
              </div>
            </div>
            {setsDone === 0 && (
              <p className="sd-wp-dash-empty">No practice yet on this device — your first set starts your progress.</p>
            )}
            {setsDone > 0 && !confirmReset && (
              <button type="button" className="sd-wp-reset" onClick={() => setConfirmReset(true)}>
                Reset scores
              </button>
            )}
            {setsDone > 0 && confirmReset && (
              <div className="sd-wp-reset-confirm">
                <p>Clear all scores on this device?</p>
                <div className="sd-wp-reset-actions">
                  <button type="button" className="sd-wp-reset-yes" onClick={resetScores}>Clear scores</button>
                  <button type="button" className="sd-wp-reset-no" onClick={() => setConfirmReset(false)}>Keep them</button>
                </div>
              </div>
            )}
          </section>

          {/* Real features only — short chips, no long copy. */}
          <ul className="sd-wp-features" aria-label="What you get">
            <li>✓ Answers + explanations</li>
            <li>✓ Timed practice</li>
            <li>✓ Progress on this device</li>
            <li>✓ Works offline</li>
            <li>✓ No sign-up</li>
          </ul>

          <PracticeStudyCards mode={mode} onChange={setMode} />

          <fieldset className="sd-wp-field">
            <legend className="sd-wp-field-label">Subject</legend>
            <div className="sd-wp-subjects" role="group" aria-label="Subject">
              {PACK_SUBJECTS.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  className={subject === s.slug ? 'sd-wp-subject-card sd-wp-subject-card-active' : 'sd-wp-subject-card'}
                  aria-pressed={subject === s.slug}
                  onClick={() => setSubject(s.slug)}
                >
                  <span className="sd-wp-subject-mono">{s.label.charAt(0)}</span>
                  <span className="sd-wp-subject-text">
                    <span className="sd-wp-subject-name">{s.label}</span>
                    <span className="sd-wp-subject-meta">{packCounts[s.slug] ? `${packCounts[s.slug]} questions · ` : ''}{PACK_YEARS[0]}–{PACK_YEARS[PACK_YEARS.length - 1]}</span>
                  </span>
                  <span className="sd-wp-subject-check" aria-hidden="true">✓</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="sd-wp-field">
            <legend className="sd-wp-field-label">Year</legend>
            <div className="sd-wp-choice-row" role="group" aria-label="Year">
              <button
                type="button"
                className={year === 'RANDOM' ? 'sd-wp-choice sd-wp-choice-active' : 'sd-wp-choice'}
                aria-pressed={year === 'RANDOM'}
                onClick={() => setYear('RANDOM')}
              >
                All years
              </button>
              {PACK_YEARS.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={year === y ? 'sd-wp-choice sd-wp-choice-active' : 'sd-wp-choice'}
                  aria-pressed={year === y}
                  onClick={() => setYear(y)}
                >
                  {y}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="sd-wp-field">
            <legend className="sd-wp-field-label">Set size</legend>
            <div className="sd-wp-choice-row" role="group" aria-label="Set size">
              {[10, 20, 50, 80].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={size === n ? 'sd-wp-choice sd-wp-choice-active' : 'sd-wp-choice'}
                  aria-pressed={size === n}
                  onClick={() => setSize(n)}
                >
                  {n} questions
                </button>
              ))}
            </div>
            {pack && available > 0 && effectiveSize < size && (
              <p className="sd-wp-note">Only {available} questions available for this choice — your set will have {available}.</p>
            )}
            {pack && available > 0 && (
              <p className="sd-wp-note">{available} questions available.</p>
            )}
          </fieldset>

          {packError && <p className="sd-wp-error" role="alert">{packError}</p>}

          <button type="button" className="sd-wp-btn sd-wp-btn-start" onClick={() => { void startRun(); }}>
            {mode === 'practice' ? 'Start practice set' : 'Start study set'}
          </button>

          <PwaSetup />

          {history.length > 0 && (
            <div className="sd-wp-history">
              <h3>Recent practice on this device</h3>
              <ul>
                {history.slice(0, 5).map((a) => (
                  <li key={a.id} className="sd-wp-history-item">
                    <span>{a.subject} · {a.mode === 'practice' ? 'Practice' : 'Study'} · {a.correct}/{a.total} ({a.total > 0 ? Math.round((a.correct / a.total) * 100) : 0}%)</span>
                    <span className="sd-wp-badge">On this device</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {/* Pre-quiz instruction modal: the dashboard dims behind a dark
          overlay; the card states the quiz rules before the timer starts.
          Clicking the overlay (not the card) returns to setup. */}
      {phase === 'instructions' && pendingRun && modalCopy && (
        <div
          className="sd-wp-modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) backToSetup(); }}
        >
          <div className="sd-wp-modal-card" role="dialog" aria-modal="true" aria-labelledby="sd-wp-modal-title">
            <h2 id="sd-wp-modal-title" className="sd-wp-modal-title">{modalCopy.title}</h2>
            <p className="sd-wp-modal-intro">{modalCopy.intro}</p>
            <ul className="sd-wp-modal-rules">
              {modalCopy.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <button type="button" className="sd-wp-btn sd-wp-modal-start" onClick={confirmStart} autoFocus>
              Start Quiz
            </button>
            <button type="button" className="sd-wp-modal-back" onClick={backToSetup}>
              ← Back to setup
            </button>
          </div>
        </div>
      )}

      {phase === 'running' && current && (
        <>
          <div className="sd-wp-run-head">
            <span className="sd-wp-run-title">Question {index + 1} of {questions.length} · {runMeta.subjectLabel}</span>
            <span className="sd-wp-run-tools">
              {runMeta.mode === 'practice' ? (
                <span className={secondsLeft <= 60 ? 'sd-wp-timer sd-wp-timer-low' : 'sd-wp-timer'} aria-label="Time remaining">Time left: {formatTime(secondsLeft)}</span>
              ) : (
                <span className="sd-wp-timer">Study mode</span>
              )}
              <button type="button" className="sd-wp-btn sd-wp-btn-submit" onClick={onSubmitClick}>
                {confirmSubmit ? `Submit anyway (${unanswered} unanswered)?` : 'Submit Quiz'}
              </button>
            </span>
          </div>
          <div className="sd-wp-progress-row">
            <div className="sd-wp-progress-track" aria-hidden="true">
              <div className="sd-wp-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="sd-wp-progress-pct">{progressPct}%</span>
          </div>

          <div ref={questionRef} className="sd-wp-question">
          <p className="sd-wp-q-meta">
            {current.subjectLabel && <span className="sd-wp-chip">{current.subjectLabel}</span>}
            <span className="sd-wp-chip">{current.topic}</span>
            <span className="sd-wp-chip">{current.year}</span>
          </p>
          <p className="sd-wp-stem">{current.text}</p>

          <div className="sd-wp-options" role="group" aria-label="Answer options">
            {current.options.map((option, i) => {
              const picked = answers[index] === i;
              const showFeedback = runMeta.mode === 'study' && locked[index];
              let className = 'sd-wp-option';
              if (showFeedback && i === current.answer) className += ' sd-wp-option-correct';
              else if (showFeedback && picked && i !== current.answer) className += ' sd-wp-option-wrong';
              else if (picked) className += ' sd-wp-option-picked';
              return (
                <button
                  key={i}
                  type="button"
                  className={className}
                  aria-pressed={picked}
                  disabled={runMeta.mode === 'study' && locked[index]}
                  onClick={() => pickAnswer(i)}
                >
                  <span className="sd-wp-option-letter">{OPTION_LETTERS[i]}</span>
                  <span>{option}</span>
                </button>
              );
            })}
          </div>

          {runMeta.mode === 'study' && locked[index] && (
            <div className={answers[index] === current.answer ? 'sd-wp-feedback sd-wp-feedback-good' : 'sd-wp-feedback sd-wp-feedback-bad'} role="status">
              <p><strong>{answers[index] === current.answer ? 'Correct.' : `Not quite — the answer is ${OPTION_LETTERS[current.answer]}.`}</strong></p>
              <p className="sd-wp-expl">{current.explanation}</p>
            </div>
          )}
          </div>

          <div className="sd-wp-nav">
            <button type="button" className="sd-wp-btn-secondary" disabled={index === 0} onClick={() => { setIndex(index - 1); setConfirmSubmit(false); }}>
              Previous
            </button>
            <span className="sd-wp-answered">Answered: {answeredCount} / {questions.length}</span>
            <button type="button" className="sd-wp-btn sd-wp-btn-nav" disabled={index === questions.length - 1} onClick={() => { setIndex(index + 1); setConfirmSubmit(false); }}>
              Next
            </button>
          </div>

          <div className="sd-wp-grid" role="group" aria-label="Jump to question">
            {questions.map((q, i) => {
              let className = 'sd-wp-grid-btn';
              if (i === index) className += ' sd-wp-grid-current';
              else if (answers[i] !== null) className += ' sd-wp-grid-answered';
              return (
                <button key={q.id} type="button" className={className} aria-label={`Question ${i + 1}${answers[i] !== null ? ', answered' : ''}`} onClick={() => { setIndex(i); setConfirmSubmit(false); }}>
                  {i + 1}
                </button>
              );
            })}
          </div>

          <p className="sd-wp-kbd-hint">Tip: press A–E or 1–5 to answer, ← → to move between questions.</p>

          <div className="sd-wp-actions">
            <button type="button" className="sd-wp-btn-secondary" onClick={backToSetup}>
              Leave this set
            </button>
          </div>
          {unanswered > 0 && !confirmSubmit && (
            <p className="sd-wp-note">{unanswered} question{unanswered === 1 ? '' : 's'} unanswered — unanswered questions count as wrong.</p>
          )}
        </>
      )}

      {phase === 'review' && result && (
        <>
          <div ref={scoreRef} className="sd-wp-score">
            <p className="sd-wp-score-pct">{result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0}%</p>
            <p className="sd-wp-score-big">{result.correct} of {result.total} correct</p>
            <p className="sd-wp-score-meta">{runMeta.subjectLabel} · {runMeta.mode === 'practice' ? 'Practice' : 'Study'} set</p>
            {syncNote && <p className="sd-wp-score-note">{syncNote}</p>}
          </div>

          <div className="sd-wp-actions">
            <button type="button" className="sd-wp-btn" onClick={() => { restartRun(); }}>
              Practise again — same setup
            </button>
            <button type="button" className="sd-wp-btn-secondary" onClick={backToSetup}>
              Change setup
            </button>
          </div>

          {questions.map((q, i) => reviewArticle(q, i))}

          <div className="sd-wp-actions">
            <button type="button" className="sd-wp-btn" onClick={() => { restartRun(); }}>
              Practise again — same setup
            </button>
            <button type="button" className="sd-wp-btn-secondary" onClick={backToSetup}>
              Change setup
            </button>
          </div>
        </>
      )}
    </div>
  );
}
