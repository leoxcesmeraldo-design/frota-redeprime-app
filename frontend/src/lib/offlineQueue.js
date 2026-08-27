// A real offline mutation queue — the genuine version of what the Claude Artifact could
// only fake with a "restore or discard" prompt. When a POST/PUT/DELETE fails because the
// device is offline, it's stored here (in localStorage, so it survives a reload/app close)
// instead of being lost. When connectivity returns, the queue replays in order against the
// real API, then the caller refetches fresh data to reconcile.

const QUEUE_KEY = 'frota_offline_queue_v1';

function readQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function writeQueue(queue) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(queue)); } catch (e) { /* storage full/unavailable */ }
}

function enqueue(mutation) {
  const queue = readQueue();
  queue.push({ ...mutation, queuedAt: Date.now(), id: `${Date.now()}-${Math.random().toString(36).slice(2)}` });
  writeQueue(queue);
  return queue.length;
}

function getQueue() {
  return readQueue();
}

function removeFromQueue(id) {
  writeQueue(readQueue().filter(m => m.id !== id));
}

function clearQueue() {
  writeQueue([]);
}

// Replays the queue sequentially (order matters — e.g. create-vehicle must run before a
// usage that references it). Stops at the first hard failure (validation error, conflict)
// so the rest isn't lost silently; the caller decides how to surface that to the user.
async function replayQueue(rawRequest) {
  const queue = readQueue();
  const results = [];
  for (const mutation of queue) {
    try {
      const res = await rawRequest(mutation.method, mutation.path, mutation.body);
      removeFromQueue(mutation.id);
      results.push({ mutation, ok: true, res });
    } catch (e) {
      results.push({ mutation, ok: false, error: e });
      // Stop here: later queued items may depend on this one, and repeatedly retrying a
      // request the server actively rejected (validation/conflict) would just loop.
      break;
    }
  }
  return results;
}

export { enqueue, getQueue, removeFromQueue, clearQueue, replayQueue };
