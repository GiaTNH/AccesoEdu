import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'user-1', nombre: 'Ana Estudiante', rol: 'estudiante' },
  logout: vi.fn(),
  updateAccessibility: vi.fn(),
  markRead: vi.fn(),
  markAllRead: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mocks.user, logout: mocks.logout }),
}));
vi.mock('../context/AccessibilityContext', () => ({
  useAccessibility: () => ({
    prefs: { fontSize: 100, contrast: 'normal' },
    update: mocks.updateAccessibility,
  }),
}));
vi.mock('../context/NotifContext', () => ({
  useNotif: () => ({
    notifs: [],
    unread: 0,
    markRead: mocks.markRead,
    markAllRead: mocks.markAllRead,
  }),
}));

import { Topbar } from './Topbar';

function renderTopbar() {
  return render(<MemoryRouter><Topbar /></MemoryRouter>);
}

describe('Topbar command palette closing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => cleanup());

  it('stays closed after Escape restores focus to the search trigger', async () => {
    renderTopbar();
    const trigger = screen.getByRole('textbox', { name: 'Buscar en la plataforma' });

    trigger.focus();
    fireEvent.click(trigger);
    expect(await screen.findByRole('dialog', { name: 'Paleta de comandos' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Paleta de comandos' })).not.toBeInTheDocument();
    });
    expect(trigger).toHaveFocus();
  });

  it('closes when clicking the backdrop and can reopen with the keyboard', async () => {
    const { container } = renderTopbar();
    const trigger = screen.getByRole('textbox', { name: 'Buscar en la plataforma' });

    trigger.focus();
    fireEvent.click(trigger);
    expect(await screen.findByRole('dialog', { name: 'Paleta de comandos' })).toBeInTheDocument();
    fireEvent.mouseDown(container.querySelector('.command-backdrop'));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Paleta de comandos' })).not.toBeInTheDocument();
    });

    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(await screen.findByRole('dialog', { name: 'Paleta de comandos' })).toBeInTheDocument();
  });
});
