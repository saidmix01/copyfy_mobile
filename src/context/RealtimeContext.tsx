/**
 * RealtimeContext — Placeholder for real-time clipboard notifications.
 * Currently disabled. When Supabase is configured, this can be restored.
 */

import React, { createContext, useContext, useCallback } from 'react';

interface RealtimeContextData {
  onClipboardChange: (callback: () => void) => () => void;
  isConnected: boolean;
}

const RealtimeContext = createContext<RealtimeContextData>({
  onClipboardChange: () => () => {},
  isConnected: false,
});

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const onClipboardChange = useCallback((callback: () => void) => {
    // No-op: realtime not configured
    return () => {};
  }, []);

  return (
    <RealtimeContext.Provider value={{ onClipboardChange, isConnected: false }}>
      {children}
    </RealtimeContext.Provider>
  );
};

export const useRealtime = () => useContext(RealtimeContext);
