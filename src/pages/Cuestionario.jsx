/* oxlint-disable react/set-state-in-effect */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Clock, Send } from 'lucide-react';
import { AppLayout, announce } from '../components/AppLayout';
import { ProgressRing } from '../components/ProgressRing';
import { useRetainedState } from '../context/PageDraftContext';
import { useAuth } from '../context/AuthContext';
import { activityService } from '../features/actividades/services/activityService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

function formatRemainingTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

export default function Cuestionario() {
  const { cursoId, quizId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: quizzes, loading, error, warning } = useFeatureData(
    () => activityService.listQuizzes(cursoId, quizId),
    [user?.id, cursoId, quizId],
    'quiz:list',
  );
  const quiz = quizzes[0];
  const {
    data: quizAttempts,
    loading: attemptLoading,
    error: attemptError,
    warning: attemptWarning,
    reload: reloadAttempt,
  } = useFeatureData(
    () => quiz && user?.id
      ? activityService.getQuizAttempt(quiz.id, user.id)
      : Promise.resolve({ ok: true, data: [] }),
    [user?.id, quiz?.id],
    'quiz:attempt',
  );
  const questions = useMemo(
    () => [...(quiz?.preguntas || [])].sort((a, b) => (a.orden || 0) - (b.orden || 0)),
    [quiz],
  );
  const draftKey = `cuestionario:${user?.id}:${cursoId}:${quizId || 'first'}`;
  const [step, setStep] = useRetainedState(`${draftKey}:step`, 0);
  const [answers, setAnswers] = useRetainedState(`${draftKey}:answers`, {});
  const [submitted, setSubmitted] = useRetainedState(`${draftKey}:submitted`, false);
  const [result, setResult] = useRetainedState(`${draftKey}:result`, null);
  const [deadline, setDeadline] = useRetainedState(`${draftKey}:deadline`, null);
  const existingAttempt = quizAttempts[0];
  const hasCompleted = submitted || Boolean(existingAttempt);
  const completedResult = result || existingAttempt;
  const pageLoading = loading || (attemptLoading && !submitted);
  const pageError = error || (!submitted && (attemptError || attemptWarning));
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const submitLockRef = useRef(false);
  const questionHeadingRef = useRef(null);
  const previousStepRef = useRef(step);
  const optionRefs = useRef([]);

  const question = questions[step];
  const percentage = completedResult?.puntaje_pct ?? 0;
  const timeLimitSeconds = Number(quiz?.tiempo_limite_minutos) * 60;
  const hasTimeLimit = Number.isFinite(timeLimitSeconds) && timeLimitSeconds > 0;
  const timeExpired = remainingSeconds === 0;

  useEffect(() => {
    if (step >= questions.length && questions.length) setStep(questions.length - 1);
  }, [questions.length, step, setStep]);

  useEffect(() => {
    if (previousStepRef.current !== step) questionHeadingRef.current?.focus();
    previousStepRef.current = step;
  }, [step]);

  useEffect(() => {
    if (!quiz || hasCompleted || attemptLoading || attemptError || !hasTimeLimit || deadline) return;
    setDeadline(Date.now() + timeLimitSeconds * 1000);
  }, [attemptError, attemptLoading, deadline, hasCompleted, hasTimeLimit, quiz, setDeadline, timeLimitSeconds]);

  useEffect(() => {
    if (!quiz || hasCompleted || attemptLoading || attemptError || !hasTimeLimit || !deadline) {
      setRemainingSeconds(null);
      return undefined;
    }

    const updateRemainingTime = () => {
      setRemainingSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    };
    updateRemainingTime();
    const intervalId = window.setInterval(updateRemainingTime, 1000);
    return () => window.clearInterval(intervalId);
  }, [attemptError, attemptLoading, deadline, hasCompleted, hasTimeLimit, quiz]);

  const selectAnswer = (option) => {
    if (!question || timeExpired || submitting) return;
    setAnswers(current => ({ ...current, [question.id]: option.letra }));
    announce(`Opción ${option.letra} seleccionada`);
  };

  const submitAttempt = useCallback(async () => {
    if (!quiz || hasCompleted || submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitError('');
    setSubmitting(true);
    try {
      const submission = await activityService.submitQuiz(quiz.id, answers);
      if (!submission.ok) {
        setSubmitError(submission.error);
        await reloadAttempt();
        return;
      }
      setResult(submission.data);
      setSubmitted(true);
      void reloadAttempt();
      announce('Cuestionario enviado');
    } catch (submissionError) {
      setSubmitError(submissionError instanceof Error ? submissionError.message : 'No se pudo enviar el cuestionario.');
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }, [answers, hasCompleted, quiz, reloadAttempt, setResult, setSubmitted]);

  useEffect(() => {
    if (timeExpired && !hasCompleted) void submitAttempt();
  }, [hasCompleted, submitAttempt, timeExpired]);

  const handleNext = () => {
    if (!question || !answers[question.id] || submitting || timeExpired) return;
    if (step < questions.length - 1) {
      setStep(step + 1);
      return;
    }
    void submitAttempt();
  };

  const handlePrevious = () => {
    if (step > 0) setStep(step - 1);
  };

  const handleOptionKeyDown = (event, optionIndex) => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    const options = question?.opciones || [];
    if (options.length < 2 || timeExpired || submitting) return;
    event.preventDefault();
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    const nextIndex = (optionIndex + direction + options.length) % options.length;
    selectAnswer(options[nextIndex]);
    optionRefs.current[nextIndex]?.focus();
  };

  const handleQuestionKeyDown = event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    if (timeExpired || submitting) return;

    event.preventDefault();
    if (event.key === 'ArrowLeft' && step > 0) handlePrevious();
    if (event.key === 'ArrowRight' && step < questions.length - 1) setStep(step + 1);
  };

  return (
    <AppLayout>
      {pageLoading && <div className="card" role="status" aria-live="polite">Cargando cuestionario…</div>}
      {pageError && <div className="alert alert-error" role="alert">{pageError}</div>}
      {warning && <div className="alert alert-warn" role="status">{warning}</div>}
      {!pageLoading && !pageError && questions.length === 0 && (
        <div className="empty-state">
          <p style={{ fontWeight: 700 }}>No hay cuestionarios disponibles</p>
          <p style={{ color: 'var(--text-sec)' }}>El docente todavía no publicó una evaluación para este curso.</p>
        </div>
      )}
      {!pageLoading && hasCompleted && (
        <div className="card" style={{ maxWidth: 560, margin: '40px auto', textAlign: 'center' }}>
          <div style={{ width: 100, margin: '0 auto 16px' }}><ProgressRing value={percentage} size={100} stroke={8} /></div>
          <h1 id="page-heading" tabIndex={-1} style={{ marginBottom: 8 }}>Cuestionario enviado</h1>
          <p style={{ color: 'var(--text-sec)', marginBottom: 8 }}>Obtuviste {percentage}%.</p>
          <p className={`chip ${completedResult?.aprobado ? 'chip-success' : 'chip-warn'}`} style={{ marginBottom: 20 }}>
            {completedResult?.aprobado ? 'Aprobado' : 'Sigue repasando'}
            {(completedResult?.nota_minima_pct ?? quiz?.nota_minima_pct) !== undefined
              && ` · mínimo ${completedResult?.nota_minima_pct ?? quiz.nota_minima_pct}%`}
          </p>
          {!submitted && existingAttempt && (
            <p style={{ color: 'var(--text-sec)', marginBottom: 20 }}>
              Este cuestionario ya fue respondido y evaluado; no puedes volver a enviarlo.
            </p>
          )}
          <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>Volver al panel</button>
        </div>
      )}
      {!pageLoading && !pageError && !hasCompleted && question && (
        <div onKeyDown={handleQuestionKeyDown} style={{ maxWidth: 700, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.25rem', fontWeight: 800 }}>{quiz.titulo}</h1>
              <p style={{ color: 'var(--text-sec)', fontSize: '0.8rem' }}>Pregunta {step + 1} de {questions.length}</p>
            </div>
            {hasTimeLimit && (
              <span
                className={`chip ${timeExpired || (remainingSeconds ?? timeLimitSeconds) <= 60 ? 'chip-warn' : 'chip-neutral'}`}
                role="timer"
                aria-label={`Tiempo restante: ${formatRemainingTime(remainingSeconds ?? timeLimitSeconds)}`}
              >
                <Clock size={14} aria-hidden="true" /> Tiempo restante: {formatRemainingTime(remainingSeconds ?? timeLimitSeconds)}
              </span>
            )}
          </div>

          {submitError && <div className="alert alert-error" role="alert">{submitError}</div>}

          <fieldset className="card questionnaire-question" style={{ marginBottom: 16 }}>
            <legend id={`question-prompt-${question.id}`} className="questionnaire-question-legend">
              <span ref={questionHeadingRef} role="heading" aria-level={2} tabIndex={-1}>
                {question.enunciado}
              </span>
            </legend>
            <p id="quiz-keyboard-instructions" className="sr-only">
              Usa las flechas arriba y abajo para elegir una respuesta, y las flechas izquierda y derecha para retroceder o avanzar entre preguntas.
            </p>
            <div
              role="radiogroup"
              aria-labelledby={`question-prompt-${question.id}`}
              aria-describedby="quiz-keyboard-instructions"
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              {(question.opciones || []).map((option, optionIndex) => {
                const selected = answers[question.id] === option.letra;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected || (!answers[question.id] && optionIndex === 0) ? 0 : -1}
                    disabled={timeExpired || submitting}
                    onClick={() => selectAnswer(option)}
                    onKeyDown={event => handleOptionKeyDown(event, optionIndex)}
                    ref={element => { optionRefs.current[optionIndex] = element; }}
                    className={selected ? 'btn btn-primary' : 'btn btn-secondary'}
                    style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                  >
                    <strong>{option.letra}</strong> <span>{option.texto}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div data-question-navigation style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            {step > 0 && (
              <button type="button" className="btn btn-secondary" onClick={handlePrevious} aria-label={`Volver a la pregunta ${step}`}>
                <ChevronLeft size={16} aria-hidden="true" /> Anterior
              </button>
            )}
            {timeExpired && submitError && !submitting ? (
              <button type="button" className="btn btn-primary" onClick={() => void submitAttempt()}>
                <Send size={16} aria-hidden="true" /> Reintentar envío
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={handleNext} disabled={!answers[question.id] || submitting || timeExpired}>
                {submitting ? 'Enviando…' : step < questions.length - 1 ? 'Guardar y continuar' : 'Enviar cuestionario'}
                {step < questions.length - 1 ? <ChevronRight size={16} aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
