const databaseName = 'artius-browser-workflow-covers';
const storeName = 'covers';
let database;
let queued = [];

function openCoverDatabase() {
    if (!database) {
        database = new Promise((resolve) => {
            const request = globalThis.indexedDB?.open(databaseName, 1);
            if (!request) {
                resolve(null);
                return;
            }
            request.onupgradeneeded = () => request.result.createObjectStore(storeName);
            request.onerror = () => resolve(null);
            let blocked = false;
            request.onblocked = () => {
                blocked = true;
                resolve(null);
            };
            request.onsuccess = () => {
                const connection = request.result;
                if (blocked) {
                    connection.close();
                    return;
                }
                connection.onversionchange = () => {
                    connection.close();
                    database = null;
                };
                resolve(connection);
            };
        });
    }
    return database;
}

async function flushCoverQueue() {
    const batch = queued;
    queued = [];
    try {
        const connection = await openCoverDatabase();
        if (!connection) {
            for (const entry of batch) entry.resolve(entry.create());
            return;
        }

        // One transaction covers the whole visible batch. Keeping each lookup
        // and first write together also fixes the initial palette across tabs.
        const transaction = connection.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        for (const entry of batch) {
            const lookup = store.get(entry.name);
            lookup.onsuccess = () => {
                entry.svg = lookup.result;
                if (typeof entry.svg !== 'string' || !entry.svg.startsWith('<svg ')) {
                    entry.svg = entry.create();
                    store.put(entry.svg, entry.name);
                }
            };
        }
        transaction.oncomplete = () => {
            for (const entry of batch) entry.resolve(entry.svg);
        };
        transaction.onabort = () => {
            for (const entry of batch) entry.reject(transaction.error);
        };
    } catch (error) {
        for (const entry of batch) entry.reject(error);
    }
}

export function getOrCreateWorkflowCover(name, create) {
    return new Promise((resolve, reject) => {
        if (queued.length === 0) queueMicrotask(flushCoverQueue);
        queued.push({ name, create, resolve, reject });
    });
}
