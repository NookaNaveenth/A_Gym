export const DB_NAME = 'arnold_strong_gym_db';
export const DB_VERSION = 1;

export const STORES = {
  ADMIN: 'admin',
  SETTINGS: 'gym_settings',
  MEMBERS: 'gym_members',
  INSTALLMENTS: 'membership_installments',
  PAYMENTS: 'payments',
  AUDIT_LOGS: 'audit_logs',
};

let dbPromise = null;
let writeQueue = Promise.resolve();

export function enqueueWrite(fn) {
  const next = writeQueue.then(() => fn());
  writeQueue = next.catch(() => {});
  return next;
}

export function openDatabase(name = DB_NAME) {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open(name, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORES.ADMIN)) {
        const adminStore = db.createObjectStore(STORES.ADMIN, {
          keyPath: 'id',
          autoIncrement: true,
        });
        adminStore.createIndex('username', 'username', { unique: true });
      }

      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.MEMBERS)) {
        const memberStore = db.createObjectStore(STORES.MEMBERS, {
          keyPath: 'id',
          autoIncrement: true,
        });
        memberStore.createIndex('memberCode', 'memberCode', { unique: true });
        memberStore.createIndex('status', 'status', { unique: false });
        memberStore.createIndex('fullName', 'fullName', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.INSTALLMENTS)) {
        const instStore = db.createObjectStore(STORES.INSTALLMENTS, {
          keyPath: 'id',
          autoIncrement: true,
        });
        instStore.createIndex('memberId', 'memberId', { unique: false });
        instStore.createIndex('dueDate', 'dueDate', { unique: false });
        instStore.createIndex('status', 'status', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.PAYMENTS)) {
        const payStore = db.createObjectStore(STORES.PAYMENTS, {
          keyPath: 'id',
          autoIncrement: true,
        });
        payStore.createIndex('installmentId', 'installmentId', { unique: false });
        payStore.createIndex('memberId', 'memberId', { unique: false });
        payStore.createIndex('paymentDate', 'paymentDate', { unique: false });
        payStore.createIndex('status', 'status', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.AUDIT_LOGS)) {
        const auditStore = db.createObjectStore(STORES.AUDIT_LOGS, {
          keyPath: 'id',
          autoIncrement: true,
        });
        auditStore.createIndex('entityType', 'entityType', { unique: false });
        auditStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

export async function resetConnectionForTest(name = DB_NAME) {
  if (dbPromise) {
    const db = await dbPromise.catch(() => null);
    if (db) db.close();
    dbPromise = null;
  }
  await new Promise((resolve, reject) => {
    const req = globalThis.indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAll(storeName) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const store = tx.objectStore(storeName);
  return reqToPromise(store.getAll());
}

export async function getById(storeName, id) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const store = tx.objectStore(storeName);
  return reqToPromise(store.get(id));
}

export async function insertRecord(storeName, record) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.add(record);
    let insertedId;
    req.onsuccess = () => {
      insertedId = req.result;
    };
    tx.oncomplete = () => resolve({ ...record, id: record.id ?? insertedId });
    tx.onerror = () => reject(tx.error || req.error);
    tx.onabort = () => reject(tx.error || req.error);
  });
}

export async function putRecord(storeName, record) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(record);
    let key;
    req.onsuccess = () => {
      key = req.result;
    };
    tx.oncomplete = () => resolve({ ...record, id: record.id ?? key });
    tx.onerror = () => reject(tx.error || req.error);
    tx.onabort = () => reject(tx.error || req.error);
  });
}

export async function deleteRecord(storeName, id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
