const databaseName = "hadu-event-drafts";
const objectStoreName = "posters";

export async function saveEventPosterDraft(draftId: string, file: File) {
  const database = await openDatabase();
  try {
    await runTransaction(database, "readwrite", (store) => {
      store.put(file, draftId);
    });
  } finally {
    database.close();
  }
}

export async function getEventPosterDraft(draftId: string) {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(objectStoreName, "readonly");
    const request = transaction.objectStore(objectStoreName).get(draftId);
    return await new Promise<File | null>((resolve, reject) => {
      request.onsuccess = () => {
        const result: unknown = request.result;
        resolve(result instanceof File ? result : null);
      };
      request.onerror = () => {
        reject(request.error ?? new Error("Could not read the event poster draft."));
      };
    });
  } finally {
    database.close();
  }
}

export async function deleteEventPosterDraft(draftId: string) {
  const database = await openDatabase();
  try {
    await runTransaction(database, "readwrite", (store) => {
      store.delete(draftId);
    });
  } finally {
    database.close();
  }
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(objectStoreName);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      reject(request.error ?? new Error("Could not open event draft storage."));
    };
  });
}

function runTransaction(
  database: IDBDatabase,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(objectStoreName, mode);
    operation(transaction.objectStore(objectStoreName));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("Could not update event draft storage."),
      );
    };
    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("Event draft storage was interrupted."),
      );
    };
  });
}
