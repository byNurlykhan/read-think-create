import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { LocalState } from './localTypes';

interface LocalDbSchema extends DBSchema {
  kv: {
    key: string;
    value: LocalState;
  };
  media: {
    key: string;
    value: Blob;
  };
  epubs: {
    key: string;
    value: Blob;
  };
}

let dbPromise: Promise<IDBPDatabase<LocalDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<LocalDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<LocalDbSchema>('read-think-create-demo', 1, {
      upgrade(db) {
        db.createObjectStore('kv');
        db.createObjectStore('media');
        db.createObjectStore('epubs');
      },
    });
  }
  return dbPromise;
}

export async function loadStoredState(): Promise<LocalState | undefined> {
  const db = await getDb();
  const value = await db.get('kv', 'state');
  if (!value || value.version !== 1) return undefined;
  return value;
}

export async function saveStoredState(state: LocalState): Promise<void> {
  const db = await getDb();
  await db.put('kv', state, 'state');
}

export async function putMediaBlob(id: string, blob: Blob): Promise<void> {
  const db = await getDb();
  await db.put('media', blob, id);
}

export async function getMediaBlob(id: string): Promise<Blob | undefined> {
  const db = await getDb();
  return db.get('media', id);
}

export async function deleteMediaBlob(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('media', id);
}

export async function putEpubBlob(id: string, blob: Blob): Promise<void> {
  const db = await getDb();
  await db.put('epubs', blob, id);
}

export async function getEpubBlob(id: string): Promise<Blob | undefined> {
  const db = await getDb();
  return db.get('epubs', id);
}

export async function deleteEpubBlob(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('epubs', id);
}
