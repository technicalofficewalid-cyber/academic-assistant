import { getAllRecords, putRecord } from '../lib/db';
import { getFirebase } from '../lib/firebase';

/**
 * Firestore mirror of the saved library, one document per reference under
 * users/{uid}/library/{id}. The local IndexedDB copy stays the source of truth
 * for reading, so the app works offline and in private mode; Firestore only
 * carries the same records between devices.
 *
 * Every call is best-effort: a failed sync must never block the UI or lose a
 * local record.
 */

type LibraryRecord = { id: string; [key: string]: unknown };

async function libraryCollection(userId: string) {
  const bundle = await getFirebase();
  if (!bundle) return null;
  const { collection } = await import('firebase/firestore');
  return { db: bundle.db, ref: collection(bundle.db, 'users', userId, 'library') };
}

/** Merges the remote library into the local one, then pushes what is local only. */
export async function syncLibrary(userId: string): Promise<{ pulled: number; pushed: number }> {
  try {
    const handle = await libraryCollection(userId);
    if (!handle) return { pulled: 0, pushed: 0 };
    const { doc, getDocs, writeBatch } = await import('firebase/firestore');

    const snapshot = await getDocs(handle.ref);
    const remote = new Map<string, LibraryRecord>(snapshot.docs.map((entry) => [entry.id, entry.data() as LibraryRecord]));
    const local = await getAllRecords<LibraryRecord>('library');
    const localIds = new Set(local.map((record) => String(record.id)));

    let pulled = 0;
    for (const [id, record] of remote) {
      if (localIds.has(id)) continue;
      await putRecord('library', { ...record, id });
      pulled += 1;
    }

    let pushed = 0;
    const batch = writeBatch(handle.db);
    for (const record of local) {
      if (remote.has(String(record.id))) continue;
      batch.set(doc(handle.ref, String(record.id)), record);
      pushed += 1;
    }
    if (pushed > 0) await batch.commit();
    return { pulled, pushed };
  } catch (error) {
    console.warn('firestore: library sync skipped', error);
    return { pulled: 0, pushed: 0 };
  }
}

export async function mirrorLibraryRecord(userId: string, record: LibraryRecord): Promise<void> {
  try {
    const handle = await libraryCollection(userId);
    if (!handle) return;
    const { doc, setDoc } = await import('firebase/firestore');
    await setDoc(doc(handle.ref, String(record.id)), record, { merge: true });
  } catch (error) {
    console.warn('firestore: record not mirrored', error);
  }
}

export async function removeLibraryRecord(userId: string, id: string): Promise<void> {
  try {
    const handle = await libraryCollection(userId);
    if (!handle) return;
    const { deleteDoc, doc } = await import('firebase/firestore');
    await deleteDoc(doc(handle.ref, String(id)));
  } catch (error) {
    console.warn('firestore: record not removed remotely', error);
  }
}
