import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'admin-1', rol: 'admin', institucion: 'Colegio de prueba' },
  listCourses: vi.fn(),
  createCourse: vi.fn(),
  updateCourse: vi.fn(),
  publishCourse: vi.fn(),
  listTeachers: vi.fn(),
  listStudents: vi.fn(),
  assignTeacher: vi.fn(),
  listEnrollments: vi.fn(),
  enrollStudents: vi.fn(),
  withdrawStudent: vi.fn(),
  getProgress: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../context/ProgressContext', () => ({
  useProgress: () => ({ getProgress: mocks.getProgress }),
}));
vi.mock('../components/AppLayout', () => ({
  AppLayout: ({ children }) => children,
  announce: vi.fn(),
}));
vi.mock('../features/courses/services/courseService', () => ({
  courseService: {
    list: mocks.listCourses,
    create: mocks.createCourse,
    update: mocks.updateCourse,
    publish: mocks.publishCourse,
  },
}));
vi.mock('../features/asignaciones/services/assignmentService', () => ({
  assignmentService: {
    listTeachers: mocks.listTeachers,
    listStudents: mocks.listStudents,
    assignTeacher: mocks.assignTeacher,
  },
}));
vi.mock('../features/matriculas/services/enrollmentService', () => ({
  enrollmentService: {
    listByCourse: mocks.listEnrollments,
    enroll: mocks.enrollStudents,
    withdraw: mocks.withdrawStudent,
  },
}));

import { PageDraftProvider } from '../context/PageDraftContext';
import MisCursos from './MisCursos';

function renderCoursesPage(initialEntries = ['/cursos']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <PageDraftProvider>
        <MisCursos />
      </PageDraftProvider>
    </MemoryRouter>
  );
}

let testUserSequence = 0;

describe('admin course creation form', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.user.id = `admin-${++testUserSequence}`;
    mocks.listCourses.mockResolvedValue({ ok: true, data: [] });
    mocks.createCourse.mockResolvedValue({ ok: true, data: 'course-1' });
    mocks.updateCourse.mockResolvedValue({ ok: true });
    mocks.publishCourse.mockResolvedValue({ ok: true });
    mocks.listTeachers.mockResolvedValue({ ok: true, data: [{ id: 'teacher-1', nombre: 'Docente Uno' }] });
    mocks.listStudents.mockResolvedValue({ ok: true, data: [{ id: 'student-1', nombre: 'Estudiante Uno' }] });
    mocks.assignTeacher.mockResolvedValue({ ok: true });
    mocks.listEnrollments.mockResolvedValue({ ok: true, data: [] });
    mocks.enrollStudents.mockResolvedValue({ ok: true, data: 1 });
    mocks.withdrawStudent.mockResolvedValue({ ok: true });
    mocks.getProgress.mockReturnValue({ progreso: 0, completadas: [] });
  });

  afterEach(() => cleanup());

  it('creates a course with category, duration, and description from the redesigned form', async () => {
    renderCoursesPage();
    fireEvent.click(screen.getByRole('button', { name: /Nuevo curso/i }));

    expect(await screen.findByRole('dialog', { name: 'Crear un curso' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Nombre del curso/), {
      target: { value: 'Ciencias Naturales' },
    });
    fireEvent.change(screen.getByLabelText('Categoría'), {
      target: { value: 'Ciencias naturales' },
    });
    fireEvent.change(screen.getByLabelText('Duración estimada'), {
      target: { value: '8 semanas' },
    });
    fireEvent.change(screen.getByLabelText('Descripción'), {
      target: { value: 'Introducción a los ecosistemas.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Crear curso' }));

    await waitFor(() => {
      expect(mocks.createCourse).toHaveBeenCalledWith({
        title: 'Ciencias Naturales',
        category: 'Ciencias naturales',
        duration: '8 semanas',
        description: 'Introducción a los ecosistemas.',
      });
    });
    expect(await screen.findByText('Curso creado y guardado como borrador.')).toBeInTheDocument();
  });

  it('restores the open course form and its fields after leaving and returning to the page', async () => {
    const firstVisit = renderCoursesPage();
    fireEvent.click(screen.getByRole('button', { name: /Nuevo curso/i }));
    fireEvent.change(screen.getByLabelText(/Nombre del curso/), {
      target: { value: 'Historia del Perú' },
    });
    fireEvent.change(screen.getByLabelText('Descripción'), {
      target: { value: 'Culturas y procesos históricos.' },
    });

    firstVisit.unmount();
    renderCoursesPage();

    expect(await screen.findByRole('dialog', { name: 'Crear un curso' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre del curso/)).toHaveValue('Historia del Perú');
    expect(screen.getByLabelText('Descripción')).toHaveValue('Culturas y procesos históricos.');
  });

  it('opens course details for administrators instead of redirecting to user management', async () => {
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-2',
        titulo: 'Biología',
        descripcion: 'Explora los seres vivos.',
        estado: 'borrador',
        modulos: [{
          id: 'module-1',
          titulo: 'Fundamentos',
          descripcion: 'Conceptos básicos.',
          lecciones: [{ id: 'lesson-1', titulo: 'La célula', duracion_texto: '20 minutos' }],
        }],
      }],
    });
    renderCoursesPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Abrir curso' }));

    const dialog = await screen.findByRole('dialog', { name: 'Biología' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { level: 4, name: /Fundamentos/ })).toBeInTheDocument();
    expect(within(dialog).getByText('La célula')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Panel de Dirección' })).not.toBeInTheDocument();
  });

  it('lets administrators choose a category when editing a course', async () => {
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-5',
        titulo: 'Historia',
        descripcion: 'Historia universal.',
        categoria: 'Humanidades',
        duracion_texto: '12 semanas',
        estado: 'borrador',
        curso_docentes: [],
        inscripciones: [],
        modulos: [],
      }],
    });
    renderCoursesPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir curso' }));
    const dialog = await screen.findByRole('dialog', { name: 'Historia' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Editar curso' }));

    const categorySelect = within(dialog).getByRole('combobox', { name: 'Categoría' });
    expect(categorySelect).toHaveValue('Humanidades');
    expect(within(categorySelect).getByRole('option', { name: 'Comunicación' })).toBeInTheDocument();
    fireEvent.change(categorySelect, { target: { value: 'Comunicación' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => {
      expect(mocks.updateCourse).toHaveBeenCalledWith('course-5', {
        title: 'Historia',
        description: 'Historia universal.',
        category: 'Comunicación',
        duration: '12 semanas',
      });
    });
  });

  it('opens the requested course directly from a dashboard preparation link', async () => {
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-4',
        titulo: 'Química',
        descripcion: 'Materia y transformación.',
        estado: 'borrador',
        curso_docentes: [],
        inscripciones: [],
        modulos: [],
      }],
    });
    renderCoursesPage(['/cursos?curso=course-4']);

    expect(await screen.findByRole('dialog', { name: 'Química' })).toBeInTheDocument();
    await screen.findByRole('option', { name: 'Docente Uno' });
  });

  it('uses a history-themed course card for social sciences', async () => {
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-history',
        titulo: 'Historia del Perú',
        categoria: 'Ciencias sociales',
        estado: 'borrador',
        curso_docentes: [],
        inscripciones: [],
        modulos: [],
      }],
    });
    renderCoursesPage();

    expect(await screen.findByRole('article')).toHaveClass('course-card--history');
  });

  it('uses the selected category instead of the course title for its card theme', async () => {
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-history-art',
        titulo: 'Historia del Perú',
        categoria: 'Arte',
        estado: 'borrador',
        curso_docentes: [],
        inscripciones: [],
        modulos: [],
      }],
    });
    renderCoursesPage();

    const courseCard = await screen.findByRole('article');
    expect(courseCard).toHaveClass('course-card--art');
    expect(courseCard).not.toHaveClass('course-card--history');
  });

  it('lets administrators assign a teacher to a course from its details', async () => {
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-3',
        titulo: 'Ciencias',
        estado: 'borrador',
        curso_docentes: [],
        inscripciones: [],
        modulos: [],
      }],
    });
    renderCoursesPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir curso' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ciencias' });
    await screen.findByRole('option', { name: 'Docente Uno' });

    fireEvent.change(within(dialog).getByLabelText('Seleccionar docente'), {
      target: { value: 'teacher-1' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Asignar' }));

    await waitFor(() => {
      expect(mocks.assignTeacher).toHaveBeenCalledWith('course-3', 'teacher-1', 'titular');
    });
  });

  it('lets administrators enroll students in an existing course', async () => {
    const user = userEvent.setup();
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-4',
        titulo: 'Historia',
        estado: 'publicado',
        curso_docentes: [{ docente_id: 'teacher-1', rol: 'titular' }],
        inscripciones: [],
        modulos: [],
      }],
    });
    renderCoursesPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir curso' }));
    const dialog = await screen.findByRole('dialog', { name: 'Historia' });
    const studentPicker = await within(dialog).findByRole('listbox', { name: 'Seleccionar estudiantes para matricular' });
    await user.selectOptions(studentPicker, 'student-1');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Matricular seleccionados' }));

    await waitFor(() => {
      expect(mocks.enrollStudents).toHaveBeenCalledWith('course-4', ['student-1']);
    });
  });
});
