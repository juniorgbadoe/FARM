import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../db/localDB';
import { syncPending } from '../services/syncRepository';
import { useNetworkStatus } from './useNetworkStatus';

export function useSync() {
  const online = useNetworkStatus();
  const pending = useLiveQuery(() => db.syncQueue.count(), [], 0);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const wasOnline = useRef(online);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      await syncPending();
      setLastSync(new Date());
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (online && !wasOnline.current) {
      void syncNow();
    }
    wasOnline.current = online;
  }, [online, syncNow]);

  return { online, pending: pending ?? 0, syncing, lastSync, syncNow };
}
