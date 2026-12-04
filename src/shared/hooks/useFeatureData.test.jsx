import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFeatureData } from './useFeatureData';

function DataView({ cacheKey, loader }) {
  const { data, loading, warning } = useFeatureData(loader, ['user-1'], cacheKey);
  return (
    <div>
      <p>{loading ? 'Cargando datos' : 'Datos listos'}</p>
      {warning && <p role="status">{warning}</p>}
      {data.map(item => <p key={item}>{item}</p>)}
    </div>
  );
}

describe('useFeatureData', () => {
  afterEach(() => cleanup());

  it('restores cached data immediately and refreshes without a loading state', async () => {
    const cacheKey = `courses:${Date.now()}:${Math.random()}`;
    const initialLoader = vi.fn().mockResolvedValue({ ok: true, data: ['Curso guardado'] });
    const firstView = render(<DataView cacheKey={cacheKey} loader={initialLoader} />);

    expect(await screen.findByText('Curso guardado')).toBeInTheDocument();
    firstView.unmount();

    let finishRefresh;
    const refreshLoader = vi.fn(() => new Promise(resolve => {
      finishRefresh = resolve;
    }));
    render(<DataView cacheKey={cacheKey} loader={refreshLoader} />);

    expect(screen.getByText('Curso guardado')).toBeInTheDocument();
    expect(screen.getByText('Datos listos')).toBeInTheDocument();
    await waitFor(() => expect(refreshLoader).toHaveBeenCalledOnce());

    finishRefresh({ ok: true, data: ['Curso actualizado'] });
    expect(await screen.findByText('Curso actualizado')).toBeInTheDocument();
  });

  it('keeps a successful partial result visible with its warning', async () => {
    const cacheKey = `deliveries:${Date.now()}:${Math.random()}`;
    const loader = vi.fn().mockResolvedValue({
      ok: true,
      data: ['Entrega cargada'],
      warning: 'No se pudo firmar el enlace del archivo.',
    });

    render(<DataView cacheKey={cacheKey} loader={loader} />);

    expect(await screen.findByText('Entrega cargada')).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent('No se pudo firmar el enlace del archivo.');
  });
});
