import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

vi.mock('./Sidebar', () => ({ Sidebar: () => null }));
vi.mock('./Topbar', () => ({ Topbar: () => null }));

import { AppLayout } from './AppLayout';

function PageOne() {
  const navigate = useNavigate();
  return (
    <>
      <h1 id="page-heading">Página uno</h1>
      <button onClick={() => navigate('/dos')}>Ir a página dos</button>
    </>
  );
}

function PageTwo() {
  const navigate = useNavigate();
  return (
    <>
      <h1 id="page-heading">Página dos</h1>
      <button onClick={() => navigate('/uno')}>Volver a página uno</button>
    </>
  );
}

describe('AppLayout scroll restoration', () => {
  const originalScrollTo = window.scrollTo;

  afterEach(() => {
    cleanup();
    window.scrollTo = originalScrollTo;
  });

  it('returns to the previous scroll position when revisiting a screen', async () => {
    window.scrollTo = vi.fn();
    render(
      <MemoryRouter initialEntries={['/uno']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/uno" element={<PageOne />} />
            <Route path="/dos" element={<PageTwo />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    Object.defineProperty(window, 'scrollY', { configurable: true, value: 360 });
    fireEvent.scroll(window);
    fireEvent.click(screen.getByRole('button', { name: 'Ir a página dos' }));
    expect(await screen.findByRole('heading', { name: 'Página dos' })).toBeInTheDocument();

    Object.defineProperty(window, 'scrollY', { configurable: true, value: 40 });
    fireEvent.scroll(window);
    fireEvent.click(screen.getByRole('button', { name: 'Volver a página uno' }));
    expect(await screen.findByRole('heading', { name: 'Página uno' })).toBeInTheDocument();

    await waitFor(() => {
      expect(window.scrollTo).toHaveBeenLastCalledWith(0, 360);
    });
  });
});
