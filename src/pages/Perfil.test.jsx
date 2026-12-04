import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: { id: 'user-1', nombre: 'Ana Estudiante', rol: 'estudiante', institucion: 'Colegio' },
  updateProfile: vi.fn(),
  refreshProfile: vi.fn(),
  storageFrom: vi.fn(),
  upload: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: mocks.user,
    updateProfile: mocks.updateProfile,
    refreshProfile: mocks.refreshProfile,
  }),
}));
vi.mock('../components/AppLayout', () => ({
  AppLayout: ({ children }) => children,
  announce: vi.fn(),
}));
vi.mock('../lib/supabase', () => ({
  supabase: { storage: { from: mocks.storageFrom } },
}));

import { PageDraftProvider } from '../context/PageDraftContext';
import Perfil from './Perfil';

describe('Perfil photo upload', () => {
  beforeEach(() => {
    mocks.updateProfile.mockResolvedValue({ ok: true });
    mocks.refreshProfile.mockResolvedValue({ avatar_url: 'https://signed.example/avatar' });
    mocks.storageFrom.mockReturnValue({ upload: mocks.upload });
    mocks.upload.mockResolvedValue({ error: null });
  });

  afterEach(() => cleanup());

  it('uploads a supported image and stores its private object path on the profile', async () => {
    render(<PageDraftProvider><Perfil /></PageDraftProvider>);
    const file = new File(['image'], 'avatar.png', { type: 'image/png' });

    fireEvent.change(screen.getByLabelText('Seleccionar foto de perfil'), {
      target: { files: [file] },
    });

    await waitFor(() => expect(mocks.updateProfile).toHaveBeenCalledWith({
      avatar_url: 'user-1/profile',
    }));
    expect(mocks.storageFrom).toHaveBeenCalledWith('avatars');
    expect(mocks.upload).toHaveBeenCalledWith('user-1/profile', file, expect.objectContaining({
      contentType: 'image/png',
      upsert: true,
    }));
    expect(await screen.findByText('Foto de perfil actualizada.')).toBeInTheDocument();
  });

  it('rejects unsupported image types without uploading', async () => {
    render(<PageDraftProvider><Perfil /></PageDraftProvider>);
    const file = new File(['text'], 'avatar.txt', { type: 'text/plain' });

    fireEvent.change(screen.getByLabelText('Seleccionar foto de perfil'), {
      target: { files: [file] },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('Selecciona una imagen JPG, PNG o WebP.');
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});
