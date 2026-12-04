import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

/* oxlint-disable react/only-export-components */
const PageDraftContext = createContext(null);
const ANONYMOUS_DRAFTS_ID = 'anonymous';
const EMPTY_DRAFTS = {};

function getStorageKey(userId) {
  return `accesoedu:page-drafts:${userId || ANONYMOUS_DRAFTS_ID}`;
}

function readDrafts(userId) {
  try {
    const stored = sessionStorage.getItem(getStorageKey(userId));
    if (!stored) return {};
    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new TypeError('Stored page drafts must be an object.');
    }
    return parsed;
  } catch (error) {
    console.error('Unable to restore page drafts from this browser session.', error);
    return {};
  }
}

function serializeDrafts(drafts) {
  const serializableDrafts = {};
  for (const [key, value] of Object.entries(drafts)) {
    if (key.startsWith('docente:') && key.endsWith(':files') && Array.isArray(value)) {
      serializableDrafts[key] = value.map(file => {
        if (!file || typeof file !== 'object') return file;
        const metadata = { ...file };
        delete metadata.rawFile;
        return metadata;
      });
    } else {
      serializableDrafts[key] = value;
    }
  }
  return JSON.stringify(serializableDrafts);
}

export function PageDraftProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [draftState, setDraftState] = useState(() => ({
    userId,
    drafts: readDrafts(userId),
  }));
  const previousUserId = useRef(userId);

  useLayoutEffect(() => {
    if (previousUserId.current === userId) return;
    const oldUserId = previousUserId.current;
    previousUserId.current = userId;
    if (oldUserId) {
      try {
        sessionStorage.removeItem(getStorageKey(oldUserId));
      } catch (error) {
        console.error('Unable to clear page drafts after the account changed.', error);
      }
    }
    if (userId) {
      try {
        sessionStorage.removeItem(getStorageKey(null));
      } catch (error) {
        console.error('Unable to clear anonymous page drafts after sign-in.', error);
      }
    }
    setDraftState({ userId, drafts: readDrafts(userId) });
  }, [userId]);

  useEffect(() => {
    if (draftState.userId !== userId) return;
    try {
      sessionStorage.setItem(getStorageKey(userId), serializeDrafts(draftState.drafts));
    } catch (error) {
      console.error('Unable to save page drafts in this browser session.', error);
    }
  }, [draftState, userId]);

  const drafts = draftState.userId === userId ? draftState.drafts : EMPTY_DRAFTS;

  const updateDraft = useCallback((key, initialValue, update) => {
    setDraftState(current => {
      const currentDrafts = current.userId === userId ? current.drafts : {};
      const currentValue = Object.prototype.hasOwnProperty.call(currentDrafts, key)
        ? currentDrafts[key]
        : initialValue;
      const nextValue = typeof update === 'function' ? update(currentValue) : update;
      return Object.is(currentValue, nextValue)
        ? current
        : { userId, drafts: { ...currentDrafts, [key]: nextValue } };
    });
  }, [userId]);

  const clearDraft = useCallback((key) => {
    setDraftState(current => {
      const currentDrafts = current.userId === userId ? current.drafts : {};
      if (!Object.prototype.hasOwnProperty.call(currentDrafts, key)) return current;
      const next = { ...currentDrafts };
      delete next[key];
      return { userId, drafts: next };
    });
  }, [userId]);

  const value = useMemo(
    () => ({ drafts, updateDraft, clearDraft }),
    [drafts, updateDraft, clearDraft],
  );

  return <PageDraftContext.Provider value={value}>{children}</PageDraftContext.Provider>;
}

export function useRetainedState(key, initialState) {
  const context = useContext(PageDraftContext);
  if (!context) throw new Error('useRetainedState must be used within PageDraftProvider.');

  const initialValue = useMemo(
    () => typeof initialState === 'function' ? initialState() : initialState,
    [initialState],
  );
  const hasDraft = Object.prototype.hasOwnProperty.call(context.drafts, key);
  const value = hasDraft ? context.drafts[key] : initialValue;
  const { updateDraft, clearDraft } = context;
  const setValue = useCallback(
    update => updateDraft(key, initialValue, update),
    [updateDraft, key, initialValue],
  );
  const clearValue = useCallback(
    () => clearDraft(key),
    [clearDraft, key],
  );

  return [value, setValue, clearValue];
}
