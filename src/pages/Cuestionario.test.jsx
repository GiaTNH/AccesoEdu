import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'student-quiz-1', rol: 'estudiante' },
  listQuizzes: vi.fn(),
  getQuizAttempt: vi.fn(),
  submitQuiz: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../components/AppLayout', () => ({
  AppLayout: ({ children }) => children,
  announce: vi.fn(),
}));
vi.mock('../features/actividades/services/activityService', () => ({
  activityService: {
    listQuizzes: mocks.listQuizzes,
    getQuizAttempt: mocks.getQuizAttempt,
    submitQuiz: mocks.submitQuiz,
  },
}));

import { PageDraftProvider } from '../context/PageDraftContext';
import Cuestionario from './Cuestionario';

describe('student quiz submission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.user = { id: 'student-quiz-1', rol: 'estudiante' };
    mocks.listQuizzes.mockResolvedValue({
      ok: true,
      data: [{
        id: 'quiz-1',
        titulo: 'Evaluación inicial',
        preguntas: [{
          id: 'question-1',
          enunciado: '¿Cuál es la respuesta?',
          orden: 1,
          opciones: [
            { id: 'option-a', letra: 'A', texto: 'Respuesta correcta' },
            { id: 'option-b', letra: 'B', texto: 'Otra respuesta' },
          ],
        }],
      }],
    });
    mocks.getQuizAttempt.mockResolvedValue({ ok: true, data: [] });
    mocks.submitQuiz.mockResolvedValue({
      ok: true,
      data: { puntaje_pct: 75, aprobado: true, nota_minima_pct: 50 },
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('sends selected answers to server scoring and displays the returned threshold', async () => {
    render(
      <MemoryRouter initialEntries={['/cuestionario/course-1']}>
        <PageDraftProvider>
          <Routes>
            <Route path="/cuestionario/:cursoId" element={<Cuestionario />} />
            <Route path="/cuestionario/:cursoId/:quizId" element={<Cuestionario />} />
          </Routes>
        </PageDraftProvider>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('radio', { name: /Respuesta correcta/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Enviar cuestionario' }));

    expect(await screen.findByText('Obtuviste 75%.')).toBeInTheDocument();
    expect(screen.getByText(/mínimo 50%/)).toBeInTheDocument();
    expect(mocks.submitQuiz).toHaveBeenCalledWith('quiz-1', { 'question-1': 'A' });
  });

  it('loads the selected quiz instead of another quiz from the same course', async () => {
    render(
      <MemoryRouter initialEntries={['/cuestionario/course-1/quiz-2']}>
        <PageDraftProvider>
          <Routes>
            <Route path="/cuestionario/:cursoId/:quizId" element={<Cuestionario />} />
          </Routes>
        </PageDraftProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Evaluación inicial' })).toBeInTheDocument();
    expect(mocks.listQuizzes).toHaveBeenCalledWith('course-1', 'quiz-2');
  });

  it('shows the saved result and prevents another attempt when the quiz was already submitted', async () => {
    mocks.user = { id: 'student-with-existing-attempt', rol: 'estudiante' };
    mocks.getQuizAttempt.mockResolvedValueOnce({
      ok: true,
      data: [{
        id: 'attempt-1',
        puntaje_pct: 80,
        aprobado: true,
        realizado_en: '2026-12-05T00:00:00Z',
      }],
    });

    render(
      <MemoryRouter initialEntries={['/cuestionario/course-1/quiz-1']}>
        <PageDraftProvider>
          <Routes>
            <Route path="/cuestionario/:cursoId/:quizId" element={<Cuestionario />} />
          </Routes>
        </PageDraftProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Obtuviste 80%.')).toBeInTheDocument();
    expect(screen.getByText('Este cuestionario ya fue respondido y evaluado; no puedes volver a enviarlo.')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(mocks.submitQuiz).not.toHaveBeenCalled();
    expect(mocks.getQuizAttempt).toHaveBeenCalledWith('quiz-1', 'student-with-existing-attempt');
  });

  it('announces the question as the answer group label and supports arrow-key option selection', async () => {
    render(
      <MemoryRouter initialEntries={['/cuestionario/course-keys/quiz-keys']}>
        <PageDraftProvider>
          <Routes>
            <Route path="/cuestionario/:cursoId/:quizId" element={<Cuestionario />} />
          </Routes>
        </PageDraftProvider>
      </MemoryRouter>,
    );

    const answerGroup = await screen.findByRole('radiogroup', { name: '¿Cuál es la respuesta?' });
    const options = within(answerGroup).getAllByRole('radio');

    fireEvent.keyDown(options[0], { key: 'ArrowDown' });

    expect(options[1]).toHaveAttribute('aria-checked', 'true');
    expect(options[1]).toHaveFocus();
  });

  it('moves backward and forward between questions with left and right arrow keys', async () => {
    mocks.listQuizzes.mockResolvedValueOnce({
      ok: true,
      data: [{
        id: 'quiz-navigation',
        titulo: 'Evaluación de navegación',
        preguntas: [
          {
            id: 'question-first',
            enunciado: 'Primera pregunta',
            orden: 1,
            opciones: [{ id: 'option-first', letra: 'A', texto: 'Respuesta' }],
          },
          {
            id: 'question-second',
            enunciado: 'Segunda pregunta',
            orden: 2,
            opciones: [{ id: 'option-second', letra: 'A', texto: 'Respuesta' }],
          },
        ],
      }],
    });

    render(
      <MemoryRouter initialEntries={['/cuestionario/course-keys/quiz-navigation']}>
        <PageDraftProvider>
          <Routes>
            <Route path="/cuestionario/:cursoId/:quizId" element={<Cuestionario />} />
          </Routes>
        </PageDraftProvider>
      </MemoryRouter>,
    );

    const firstQuestion = await screen.findByRole('heading', { name: 'Primera pregunta' });
    fireEvent.click(screen.getByRole('radio', { name: /Respuesta/ }));
    fireEvent.keyDown(screen.getByRole('radio', { name: /Respuesta/ }), { key: 'ArrowRight' });

    const secondQuestion = await screen.findByRole('heading', { name: 'Segunda pregunta' });
    expect(secondQuestion).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('radio', { name: /Respuesta/ }), { key: 'ArrowLeft' });

    expect(await screen.findByRole('heading', { name: 'Primera pregunta' })).toHaveFocus();
    expect(firstQuestion).toBeInTheDocument();
  });

  it('counts down, has no pause control, and submits automatically when time expires', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-05T00:00:00Z'));
    mocks.listQuizzes.mockResolvedValueOnce({
      ok: true,
      data: [{
        id: 'quiz-timer',
        titulo: 'Evaluación cronometrada',
        tiempo_limite_minutos: 1,
        preguntas: [{
          id: 'question-timer',
          enunciado: 'Pregunta con tiempo',
          orden: 1,
          opciones: [{ id: 'option-timer', letra: 'A', texto: 'Respuesta' }],
        }],
      }],
    });

    await act(async () => {
      render(
        <MemoryRouter initialEntries={['/cuestionario/course-timer/quiz-timer']}>
          <PageDraftProvider>
            <Routes>
              <Route path="/cuestionario/:cursoId/:quizId" element={<Cuestionario />} />
            </Routes>
          </PageDraftProvider>
        </MemoryRouter>,
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByRole('timer')).toHaveTextContent('01:00');
    expect(screen.queryByRole('button', { name: /pausar|reanudar/i })).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByRole('timer')).toHaveTextContent('00:59');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(59000);
      await Promise.resolve();
    });

    expect(screen.getByRole('heading', { name: 'Cuestionario enviado' })).toBeInTheDocument();
    expect(mocks.submitQuiz).toHaveBeenCalledWith('quiz-timer', {});
  });
});
