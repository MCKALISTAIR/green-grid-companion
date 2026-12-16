import { useState, useEffect, useCallback } from 'react';
import { logger } from '@/lib/logger';

interface OfflineState {
  isOnline: boolean;
  isOffline: boolean;
  wasOffline: boolean;
}

export function useOffline() {
  const [state, setState] = useState<OfflineState>({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
    wasOffline: false,
  });

  useEffect(() => {
    const handleOnline = () => {
      setState((prev) => ({
        isOnline: true,
        isOffline: false,
        wasOffline: prev.isOffline, // Track if we were just offline
      }));
    };

    const handleOffline = () => {
      setState({
        isOnline: false,
        isOffline: true,
        wasOffline: false,
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const clearWasOffline = useCallback(() => {
    setState((prev) => ({ ...prev, wasOffline: false }));
  }, []);

  return {
    ...state,
    clearWasOffline,
  };
}

// Clear all caches
export async function clearCaches(): Promise<void> {
  if ('caches' in window) {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
    logger.debug('All caches cleared');
  }
}
