/**
 * IndexedDB access with no dependency. Three stores:
 *   library  saved references (works offline, syncs to Firestore in phase 2)
 *   history  recent searches
 *   cache    short-lived search responses, so a repeated query is instant
 * Every call degrades to a no-op when IndexedDB is unavailable (private mode,
 * older WebViews) instead of breaking the app.
 */

const DB_NAME = 'academic-assistant';
const DB_VERSION = 1;

export type StoreName = 'library' | 'history' | 'cache';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('library')) db.createObjectStore('library', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('history')) db.createObjectStore('history', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('cache')) db.createObjectStore('cache', { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function transaction<T>(store: StoreName, mode: IDBTransactionMode, run: (objectStore: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return openDatabase().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        try {
          const tx = db.transaction(store, mode);
          const request = run(tx.objectStore(store));
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      })
  );
}

export function putRecord<T>(store: StoreName, value: T): Promise<unknown> {
  return transaction(store, 'readwrite', (objectStore) => objectStore.put(value));
}

export function getAllRecords<T>(store: StoreName): Promise<T[]> {
  return transaction<T[]>(store, 'readonly', (objectStore) => objectStore.getAll() as IDBRequest<T[]>).then(
    (rows) => rows ?? []
  );
}

export function deleteRecord(store: StoreName, key: string): Promise<unknown> {
  return transaction(store, 'readwrite', (objectStore) => objectStore.delete(key));
}

export function clearStore(store: StoreName): Promise<unknown> {
  return transaction(store, 'readwrite', (objectStore) => objectStore.clear());
}

interface CacheRow<T> {
  key: string;
  storedAt: number;
  value: T;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const row = await transaction<CacheRow<T>>('cache', 'readonly', (objectStore) => objectStore.get(key) as IDBRequest<CacheRow<T>>);
  if (!row) return null;
  if (Date.now() - row.storedAt > 1000 * 60 * 15) return null;
  return row.value;
}

export async function cacheSet<T>(key: string, value: T): Promise<void> {
  await putRecord<CacheRow<T>>('cache', { key, storedAt: Date.now(), value });
}
