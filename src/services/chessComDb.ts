/**
 * IndexedDB storage for Chess.com monthly archives.
 * Caches fetched monthly games locally to eliminate redundant network requests.
 */

const DB_NAME = 'ReviewLensDB';
const DB_VERSION = 1;
const STORE_NAME = 'chesscom_archives';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported'));
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getCachedMonthGames<T>(
  key: string
): Promise<{ data: T; cachedAt: number } | null> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(key);

      request.onsuccess = () => {
        const row = request.result;
        resolve(row ? { data: row.data as T, cachedAt: Number(row.cachedAt) || 0 } : null);
      };
      request.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setCachedMonthGames<T>(key: string, data: T): Promise<void> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      store.put({ key, data, cachedAt: Date.now() });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  } catch {
    // Graceful fallback if IndexedDB is unavailable
  }
}
