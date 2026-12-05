import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'student-quiz-1', rol: 'estudiante' },
  listQuizzes: vi.fn(),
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
    submitQuiz: mocks.submitQuiz,
  },
}));

import { PageDraftProvider } from '../context/PageDraftContext';
import Cuestionario from './Cuestionario';

describe('student quiz submission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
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
    mocks.submitQuiz.mockResolvedValue({
      ok: true,
      data: { puntaje_pct: 75, aprobado: true, nota_minima_pct: 50 },
    });
  });

  afterEach(() => cleanup());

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
});
