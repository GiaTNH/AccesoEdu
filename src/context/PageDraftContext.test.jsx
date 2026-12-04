import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const authState = vi.hoisted(() => ({ user: null }));
vi.mock('./AuthContext', () => ({ useAuth: () => ({ user: authState.user }) }));

import { PageDraftProvider, useRetainedState } from './PageDraftContext';

function DraftInput() {
  const [draft, setDraft] = useRetainedState('test:draft', '');
  return (
    <label>
      Draft
      <input value={draft} onChange={event => setDraft(event.target.value)} />
    </label>
  );
}

function Pages() {
  const [showForm, setShowForm] = useState(true);
  return (
    <>
      <button onClick={() => setShowForm(value => !value)}>Navigate</button>
      {showForm ? <DraftInput /> : <p>Another screen</p>}
    </>
  );
}

function FileDraft() {
  const [, setFiles] = useRetainedState('docente:test:files', []);
  return (
    <button onClick={() => setFiles([{ nombre: 'material.pdf', rawFile: { contenido: 'privado' } }])}>
      Add file
    </button>
  );
}

describe('PageDraftProvider', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    sessionStorage.clear();
    authState.user = null;
  });

  it('keeps unsaved form state when navigating away and back', () => {
    render(
      <PageDraftProvider>
        <Pages />
      </PageDraftProvider>,
    );

    fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'unsaved text' } });
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));

    expect(screen.getByLabelText('Draft')).toHaveValue('unsaved text');
  });

  it('restores unsaved form state after the provider remounts in the same tab', () => {
    const firstRender = render(
      <PageDraftProvider>
        <Pages />
      </PageDraftProvider>,
    );

    fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'restored text' } });
    firstRender.unmount();

    render(
      <PageDraftProvider>
        <Pages />
      </PageDraftProvider>,
    );

    expect(screen.getByLabelText('Draft')).toHaveValue('restored text');
  });

  it('clears an authenticated user’s drafts when that user signs out', () => {
    authState.user = { id: 'user-1' };
    const view = render(
      <PageDraftProvider>
        <Pages />
      </PageDraftProvider>,
    );

    fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'private draft' } });
    expect(sessionStorage.getItem('accesoedu:page-drafts:user-1')).toContain('private draft');

    authState.user = null;
    view.rerender(
      <PageDraftProvider>
        <Pages />
      </PageDraftProvider>,
    );

    expect(sessionStorage.getItem('accesoedu:page-drafts:user-1')).toBeNull();
  });

  it('does not persist selected file objects in the browser session', () => {
    render(
      <PageDraftProvider>
        <FileDraft />
      </PageDraftProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add file' }));

    const storedDrafts = sessionStorage.getItem('accesoedu:page-drafts:anonymous');
    expect(storedDrafts).not.toContain('privado');
    expect(JSON.parse(storedDrafts)['docente:test:files']).toEqual([{ nombre: 'material.pdf' }]);
  });
});
