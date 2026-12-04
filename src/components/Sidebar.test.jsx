import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const authState = vi.hoisted(() => ({ user: null }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: authState.user, logout: vi.fn() }),
}));

import { Sidebar } from './Sidebar';

function CurrentPath() {
  const location = useLocation();
  return <p data-testid="current-path">{location.pathname}</p>;
}

function renderAdminSidebar(initialPath = '/admin') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="*" element={<><Sidebar /><CurrentPath /></>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Sidebar admin navigation', () => {
  beforeEach(() => {
    authState.user = { rol: 'admin', institucion: 'Institución de prueba' };
  });

  afterEach(() => cleanup());

  it('shows only one menu entry for each implemented admin view', () => {
    renderAdminSidebar();
    const navigation = screen.getByRole('navigation', { name: 'Navegación principal' });
    const links = within(navigation).getAllByRole('button');
    const routeLabels = ['Panel', 'Usuarios', 'Cursos', 'Calificaciones', 'Calendario', 'Notificaciones', 'Ayuda y soporte', 'Accesibilidad', 'Mi Perfil'];

    expect(links.filter(button => routeLabels.some(label => button.textContent.includes(label)))).toHaveLength(routeLabels.length);
    expect(within(navigation).getAllByRole('button', { current: 'page' })).toHaveLength(1);
    expect(within(navigation).getByRole('button', { name: 'Usuarios, página actual' })).toBeInTheDocument();
    expect(within(navigation).queryByRole('button', { name: 'Tareas' })).not.toBeInTheDocument();
    expect(within(navigation).getByRole('button', { name: 'Ayuda y soporte' })).toBeInTheDocument();
  });

  it('navigates to the selected view and marks only that view active', () => {
    renderAdminSidebar();

    fireEvent.click(screen.getByRole('button', { name: 'Cursos' }));

    expect(screen.getByTestId('current-path')).toHaveTextContent('/cursos');
    expect(screen.getAllByRole('button', { current: 'page' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Cursos, página actual' })).toBeInTheDocument();
  });
});
