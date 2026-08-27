import { useEffect, useState, useCallback } from 'react';
import api from './api';
import { getQueue } from './offlineQueue';

// Tracks connectivity and, the moment it returns, replays any queued offline mutations —
// the real version of the artifact's "restore or discard" prompt: nothing needs restoring
// because nothing was ever at risk of being lost or silently overwritten.
export function useOnlineSync() {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingCount, setPendingCount] = useState(getQueue().length);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncError, setLastSyncError] = useState(null);

  const sync = useCallback(async () => {
    if (getQueue().length === 0) return;
    setSyncing(true);
    setLastSyncError(null);
    try {
      const results = await api.syncOfflineQueue();
      const failed = results.find(r => !r.ok);
      if (failed) {
        setLastSyncError(failed.error?.message || 'Falha ao sincronizar uma alteração pendente.');
      }
    } finally {
      setPendingCount(getQueue().length);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    function onOnline() { setIsOnline(true); sync(); }
    function onOffline() { setIsOnline(false); }
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    // Also try once on mount, in case the queue has leftovers from a previous session
    // that closed before it could sync.
    if (navigator.onLine) sync();
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [sync]);

  // Poll the queue length locally so the UI badge updates right after an offline mutation,
  // without needing every page to know about the queue directly.
  useEffect(() => {
    const id = setInterval(() => setPendingCount(getQueue().length), 1500);
    return () => clearInterval(id);
  }, []);

  return { isOnline, pendingCount, syncing, lastSyncError, syncNow: sync };
}
