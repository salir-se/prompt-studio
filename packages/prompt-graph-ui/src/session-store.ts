/** Browser-local editor state. One connection orders writes and avoids reopening IndexedDB on every keystroke. */
let connection: Promise<IDBDatabase | undefined> | undefined;

function openSessions() {
  connection ??= new Promise<IDBDatabase | undefined>((resolve) => {
    const request = indexedDB.open('prompt-studio-sessions', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('sessions').createIndex('updated', 'updated');
    };
    request.onblocked = request.onerror = () => resolve(undefined);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        connection = undefined;
      };
      resolve(db);
      // A closed tab has no reliable unload event. Prune abandoned records on subsequent visits.
      if (typeof IDBKeyRange === 'undefined') return;
      const store = db.transaction('sessions', 'readwrite').objectStore('sessions');
      const expired = store.index('updated').openCursor(IDBKeyRange.upperBound(Date.now() - 30 * 86400000));
      expired.onsuccess = () => {
        const cursor = expired.result;
        if (!cursor) return;
        if (cursor.primaryKey !== 'recent-projects') cursor.delete();
        cursor.continue();
      };
    };
  }).catch(() => undefined);
  return connection;
}

export async function readSession<T>(key: string): Promise<T | undefined> {
  const db = await openSessions();
  if (!db) return;
  return new Promise<T | undefined>((resolve) => {
    const request = db.transaction('sessions').objectStore('sessions').get(key);
    request.onsuccess = () => resolve(request.result?.value);
    request.onerror = () => resolve(undefined);
  }).catch(() => undefined);
}

export async function writeSession(key: string, value: unknown): Promise<void> {
  const db = await openSessions();
  if (!db) return;
  return new Promise<void>((resolve) => {
    const tx = db.transaction('sessions', 'readwrite');
    tx.oncomplete = tx.onabort = () => resolve();
    const store = tx.objectStore('sessions');
    if (value === undefined) store.delete(key);
    else store.put({ value, updated: Date.now() }, key);
    // Hand the write to the browser immediately, even if a reload follows the gesture.
    tx.commit?.();
  }).catch(() => undefined);
}
