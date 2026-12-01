import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isDemoMode, supabase } from '../lib/supabase';
import { dataService } from '../services/dataService';
import type { NotificationItem } from '../types';
import { useAuth } from './AuthContext';

interface SyncContextValue {
  isOnline: boolean;
  syncing: boolean;
  lastSyncMessage: string | null;
  notifications: NotificationItem[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  syncNow: () => Promise<{ synced: number; failed: number }>;
}

const SyncContext = createContext<SyncContextValue | undefined>(undefined);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncing, setSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      return;
    }
    try {
      const list = await dataService.listNotifications(user.id);
      setNotifications(list);
    } catch {
      // Ignore transient errors
    }
  }, [user]);

  const syncNow = useCallback(async () => {
    if (!user || !isOnline) return { synced: 0, failed: 0 };
    setSyncing(true);
    try {
      const result = await dataService.syncPendingDrafts(user);
      if (result.synced > 0) {
        setLastSyncMessage(`Synced ${result.synced} offline draft(s) successfully.`);
        await queryClient.invalidateQueries({ queryKey: ['complaints'] });
        await queryClient.invalidateQueries({ queryKey: ['drafts'] });
        await refreshNotifications();
      }
      return result;
    } finally {
      setSyncing(false);
    }
  }, [user, isOnline, queryClient, refreshNotifications]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
    };
    const onOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Automatically sync pending drafts when connectivity returns
  useEffect(() => {
    if (isOnline && user) {
      syncNow();
    }
  }, [isOnline, user, syncNow]);

  // Refresh notifications on user change
  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // Supabase Realtime subscription for notifications when not in demo mode
  useEffect(() => {
    if (isDemoMode || !supabase || !user) return;
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          refreshNotifications();
          queryClient.invalidateQueries({ queryKey: ['complaints'] });
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [user, refreshNotifications, queryClient]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        syncing,
        lastSyncMessage,
        notifications,
        unreadCount,
        refreshNotifications,
        syncNow,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used inside SyncProvider');
  return ctx;
}
