import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'teacher-1', institucion_id: 'institution-1', rol: 'docente' },
  courses: [],
  materials: [],
  reloadMaterials: vi.fn(),
  updateMaterial: vi.fn(),
  uploadFile: vi.fn(),
  transcribeVideoFile: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../context/NotifContext', () => ({ useNotif: () => ({ add: vi.fn() }) }));
vi.mock('../components/AppLayout', () => ({
  AppLayout: ({ children }) => children,
  announce: vi.fn(),
}));
vi.mock('../features/courses/services/courseService', () => ({
  courseService: { list: vi.fn() },
}));
vi.mock('../features/contenidos/services/contentService', () => ({
  contentService: {
    listByCourse: vi.fn(),
    update: mocks.updateMaterial,
    uploadFile: mocks.uploadFile,
  },
}));
vi.mock('../features/contenidos/services/transcriptionService', () => ({
  transcribeVideoFile: mocks.transcribeVideoFile,
}));
vi.mock('../shared/hooks/useFeatureData', () => ({
  useFeatureData: (_loader, _dependencies, cacheKey) => (
    cacheKey === 'courses:list'
      ? { data: mocks.courses, loading: false, error: '', warning: '' }
      : { data: mocks.materials, loading: false, error: '', warning: '', reload: mocks.reloadMaterials }
  ),
}));

import { PageDraftProvider } from '../context/PageDraftContext';
import DocenteContenidos from './DocenteContenidos';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/docente/contenidos']}>
      <PageDraftProvider>
        <DocenteContenidos />
      </PageDraftProvider>
    </MemoryRouter>
  );
}

describe('DocenteContenidos course materials', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.courses = [{ id: 'course-1', titulo: 'Matemática' }];
    mocks.materials = [];
    mocks.updateMaterial.mockResolvedValue({ ok: true });
    mocks.uploadFile.mockResolvedValue({ ok: true });
  });

  afterEach(() => cleanup());

  it('does not expose module and lesson management controls', () => {
    renderPage();

    expect(screen.queryByText('Módulos y lecciones')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Crear módulo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Crear lección' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Escribir material' })).toBeInTheDocument();
  });

  it('lets the teacher edit a published YouTube material and its transcript', async () => {
    mocks.materials = [{
      id: 'material-1',
      tipo: 'youtube',
      titulo: 'Video de álgebra',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      descripcion: 'Transcripción anterior',
      transcripcion: 'Transcripción anterior',
      publicado: true,
    }];
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Editar material Video de álgebra' }));
    const editForm = await screen.findByRole('form', { name: 'Editar material Video de álgebra' });
    fireEvent.change(within(editForm).getByLabelText('Título'), { target: { value: 'Video actualizado' } });
    fireEvent.change(within(editForm).getByLabelText('Transcripción'), { target: { value: 'Nueva transcripción' } });
    fireEvent.click(within(editForm).getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Se actualizó “Video actualizado”.')).toBeInTheDocument();
    expect(mocks.updateMaterial).toHaveBeenCalledWith('material-1', expect.objectContaining({
      title: 'Video actualizado',
      description: 'Nueva transcripción',
      transcript: 'Nueva transcripción',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    }));
    expect(mocks.reloadMaterials).toHaveBeenCalled();
  });

  it('lets the teacher update an uploaded video transcript and subtitle URL', async () => {
    mocks.materials = [{
      id: 'material-video-1',
      tipo: 'video',
      titulo: 'Clase grabada.mp4',
      ruta_storage: 'institution/course/video.mp4',
      subtitulos_url: 'https://example.com/clase.vtt',
      transcripcion: 'Transcripción anterior',
      publicado: true,
    }];
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Editar material Clase grabada.mp4' }));
    const editForm = await screen.findByRole('form', { name: 'Editar material Clase grabada.mp4' });
    fireEvent.change(within(editForm).getByLabelText('Transcripción'), { target: { value: 'Transcripción corregida' } });
    fireEvent.change(within(editForm).getByLabelText('URL de subtítulos (.vtt)'), { target: { value: 'https://example.com/clase-corregida.vtt' } });
    fireEvent.click(within(editForm).getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Se actualizó “Clase grabada.mp4”.')).toBeInTheDocument();
    expect(mocks.updateMaterial).toHaveBeenCalledWith('material-video-1', expect.objectContaining({
      transcript: 'Transcripción corregida',
      subtitles: 'https://example.com/clase-corregida.vtt',
    }));
    expect(mocks.updateMaterial.mock.calls[0][1]).not.toHaveProperty('url');
  });

  it('generates editable transcript and captions locally before publishing a video', async () => {
    const videoFile = new File(['video bytes'], 'lesson.mp4', { type: 'video/mp4' });
    const subtitleFile = new File(['WEBVTT\n'], 'lesson.vtt', { type: 'text/vtt' });
    mocks.transcribeVideoFile.mockResolvedValue({
      transcript: 'Texto reconocido en español.',
      subtitleFile,
      subtitleChunks: [{ timestamp: [0, 3], text: 'Texto reconocido en español.' }],
      duration: 3,
    });
    const { container } = renderPage();
    const fileInput = container.querySelector('input[type="file"][multiple]');

    fireEvent.change(fileInput, { target: { files: [videoFile] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Generar transcripción' }));

    const transcriptField = await screen.findByPlaceholderText('Escribe la transcripción completa del audio/video…');
    expect(transcriptField).toHaveValue('Texto reconocido en español.');
    expect(screen.getByText('Subtítulos sincronizados generados. Se guardarán junto al video.')).toBeInTheDocument();
    fireEvent.change(transcriptField, { target: { value: 'Texto corregido por el docente.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar archivos en el curso' }));

    expect(await screen.findByText('Archivos publicados en el curso.')).toBeInTheDocument();
    expect(mocks.transcribeVideoFile).toHaveBeenCalledWith(videoFile, expect.any(Function));
    expect(mocks.uploadFile).toHaveBeenCalledWith(
      'course-1',
      'institution-1',
      'teacher-1',
      videoFile,
      expect.objectContaining({
        transcript: 'Texto corregido por el docente.',
        subtitleFile: expect.any(File),
      }),
    );
    expect(mocks.uploadFile.mock.calls[0][4].subtitleFile).not.toBe(subtitleFile);
  });
});
