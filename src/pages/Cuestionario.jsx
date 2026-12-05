import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Clock, Pause, Play, Send } from 'lucide-react';
import { AppLayout, announce } from '../components/AppLayout';
import { ProgressRing } from '../components/ProgressRing';
import { useRetainedState } from '../context/PageDraftContext';
import { useAuth } from '../context/AuthContext';
import { activityService } from '../features/actividades/services/activityService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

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
  const questions = useMemo(
    () => [...(quiz?.preguntas || [])].sort((a, b) => (a.orden || 0) - (b.orden || 0)),
    [quiz],
  );
  const draftKey = `cuestionario:${user?.id}:${cursoId}`;
  const [step, setStep] = useRetainedState(`${draftKey}:step`, 0);
  const [answers, setAnswers] = useRetainedState(`${draftKey}:answers`, {});
  const [paused, setPaused] = useRetainedState(`${draftKey}:paused`, false);
  const [submitted, setSubmitted] = useRetainedState(`${draftKey}:submitted`, false);
  const [result, setResult] = useRetainedState(`${draftKey}:result`, null);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const question = questions[step];
  const percentage = result?.puntaje_pct ?? 0;

  useEffect(() => {
    if (step >= questions.length && questions.length) setStep(questions.length - 1);
  }, [questions.length, step, setStep]);

  const selectAnswer = (option) => {
    if (!question) return;
    setAnswers(current => ({ ...current, [question.id]: option.letra }));
    announce(`Opción ${option.letra} seleccionada`);
  };

  const handleNext = async () => {
    if (!question || !answers[question.id] || submitting) return;
    if (step < questions.length - 1) {
      setStep(step + 1);
      return;
    }
    setSubmitError('');
    setSubmitting(true);
    const submission = await activityService.submitQuiz(quiz.id, answers);
    setSubmitting(false);
    if (!submission.ok) {
      setSubmitError(submission.error);
      return;
    }
    setResult(submission.data);
    setSubmitted(true);
    announce('Cuestionario enviado');
  };

  return (
    <AppLayout>
      {loading && <div className="card" role="status" aria-live="polite">Cargando cuestionario…</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {warning && <div className="alert alert-warn" role="status">{warning}</div>}
      {!loading && !error && questions.length === 0 && (
        <div className="empty-state">
          <p style={{ fontWeight: 700 }}>No hay cuestionarios disponibles</p>
          <p style={{ color: 'var(--text-sec)' }}>El docente todavía no publicó una evaluación para este curso.</p>
        </div>
      )}
      {!loading && submitted && (
        <div className="card" style={{ maxWidth: 560, margin: '40px auto', textAlign: 'center' }}>
          <div style={{ width: 100, margin: '0 auto 16px' }}><ProgressRing value={percentage} size={100} stroke={8} /></div>
          <h1 id="page-heading" tabIndex={-1} style={{ marginBottom: 8 }}>Cuestionario enviado</h1>
        <p style={{ color: 'var(--text-sec)', marginBottom: 8 }}>Obtuviste {percentage}%.</p>
        <p className={`chip ${result?.aprobado ? 'chip-success' : 'chip-warn'}`} style={{ marginBottom: 20 }}>
          {result?.aprobado ? 'Aprobado' : 'Sigue repasando'}
          {result?.nota_minima_pct !== undefined && ` · mínimo ${result.nota_minima_pct}%`}
        </p>
          <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>Volver al panel</button>
        </div>
      )}
      {!loading && !submitted && question && (
        <div style={{ maxWidth: 700, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.25rem', fontWeight: 800 }}>{quiz.titulo}</h1>
              <p style={{ color: 'var(--text-sec)', fontSize: '0.8rem' }}>Pregunta {step + 1} de {questions.length}</p>
            </div>
            {quiz.tiempo_limite_minutos && (
              <span className="chip chip-neutral"><Clock size={14} aria-hidden="true" /> {quiz.tiempo_limite_minutos} minutos</span>
            )}
            <button className="btn btn-secondary" onClick={() => setPaused(value => !value)}>
              {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
              {paused ? 'Reanudar' : 'Pausar'}
            </button>
          </div>

          {submitError && <div className="alert alert-error" role="alert">{submitError}</div>}

          {paused ? (
            <div className="card" style={{ textAlign: 'center', padding: 40 }} role="status">
              <Pause size={40} aria-hidden="true" style={{ marginBottom: 12 }} />
              <p style={{ fontWeight: 700 }}>Cuestionario pausado</p>
            </div>
          ) : (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.0625rem', marginBottom: 20 }}>{question.enunciado}</h2>
              <div role="radiogroup" aria-label="Opciones de respuesta" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(question.opciones || []).map(option => {
                  const selected = answers[question.id] === option.letra;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => selectAnswer(option)}
                      className={selected ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                    >
                      <strong>{option.letra}</strong> <span>{option.texto}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!paused && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={handleNext} disabled={!answers[question.id] || submitting}>
                {submitting ? 'Enviando…' : step < questions.length - 1 ? 'Guardar y continuar' : 'Enviar cuestionario'}
                {step < questions.length - 1 ? <ChevronRight size={16} aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
              </button>
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
