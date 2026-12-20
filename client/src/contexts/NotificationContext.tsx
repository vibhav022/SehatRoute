import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from './AuthContext';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  link_route?: string | null;
  created_at?: string;
  createdAt?: string;
  is_read?: boolean;
  isRead?: boolean;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      return;
    }
    try {
      const res = await apiFetch<{ notifications: AppNotification[] }>('/api/notifications');
      setNotifications(res.notifications);
    } catch {
      // ignore when DB offline
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void refreshNotifications();
    if (!isAuthenticated) return;
    const interval = setInterval(() => {
      void refreshNotifications();
    }, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated, refreshNotifications]);

  const unreadCount = notifications.filter((n) => !(n.is_read ?? n.isRead)).length;

  const markRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true, isRead: true } : n))
    );
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }).catch(() => undefined);
  };

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true, isRead: true })));
    await apiFetch('/api/notifications/read-all', { method: 'PATCH' }).catch(() => undefined);
  };

  return (
    <NotificationContext.Provider
      value={{ notifications, unreadCount, markRead, markAllRead, refreshNotifications }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return ctx;
}
