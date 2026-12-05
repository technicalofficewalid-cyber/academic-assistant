import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MergedReference } from '../connectors/types';
import { deleteRecord, getAllRecords, putRecord } from '../lib/db';
import type { ScoreResult } from '../lib/scoring';

export interface SavedReference {
  id: string;
  savedAt: number;
  reference: MergedReference;
  score: ScoreResult;
}

interface LibraryValue {
  items: SavedReference[];
  loading: boolean;
  isSaved: (id: string) => boolean;
  save: (entry: Omit<SavedReference, 'savedAt'>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
}

const LibraryContext = createContext<LibraryValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<SavedReference[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const rows = await getAllRecords<SavedReference>('library');
    setItems(rows.sort((a, b) => b.savedAt - a.savedAt));
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const save = useCallback(async (entry: Omit<SavedReference, 'savedAt'>) => {
    const row: SavedReference = { ...entry, savedAt: Date.now() };
    await putRecord('library', row);
    setItems((current) => [row, ...current.filter((item) => item.id !== row.id)]);
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteRecord('library', id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const clear = useCallback(async () => {
    await Promise.all(items.map((item) => deleteRecord('library', item.id)));
    setItems([]);
  }, [items]);

  const value = useMemo<LibraryValue>(
    () => ({
      items,
      loading,
      isSaved: (id: string) => items.some((item) => item.id === id),
      save,
      remove,
      clear,
    }),
    [items, loading, save, remove, clear]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryValue {
  const value = useContext(LibraryContext);
  if (!value) throw new Error('useLibrary must be used inside LibraryProvider');
  return value;
}
