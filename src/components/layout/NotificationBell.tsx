'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useHotelStore } from '@/store';
import { Bell, CheckCheck, Info, CheckCircle, Clock, ExternalLink } from 'lucide-react';
import { formatTime } from '@/lib/formatters';
import { NotificationDrawer } from './NotificationDrawer';

export const NotificationBell: React.FC = () => {
  const notifications = useHotelStore((state) => state.notifications);
  const markNotificationAsRead = useHotelStore((state) => state.markNotificationAsRead);
  const markAllNotificationsAsRead = useHotelStore((state) => state.markAllNotificationsAsRead);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllAsRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof markAllNotificationsAsRead === 'function') {
      markAllNotificationsAsRead();
    } else {
      notifications.forEach((n) => {
        if (!n.isRead) markNotificationAsRead(n.id);
      });
    }
  };

  const handleOpenDrawer = () => {
    setIsDropdownOpen(false);
    setIsDrawerOpen(true);
  };

  return (
    <>
      <div className="relative inline-block text-left" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          className="relative p-2 rounded-lg text-charcoal-700 hover:text-charcoal-900 hover:bg-ivory-200/80 transition-colors cursor-pointer"
          aria-label="View notifications"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-gold-600 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {isDropdownOpen && (
          <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white shadow-luxury-lg border border-ivory-300 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-4 py-3 bg-ivory-100/90 border-b border-ivory-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                  Operational Alerts
                </p>
                <p className="text-[11px] text-charcoal-500">
                  {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllAsRead}
                    className="text-[11px] text-gold-700 hover:text-gold-900 font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleOpenDrawer}
                  className="text-[11px] text-navy-800 hover:text-navy-950 font-medium inline-flex items-center gap-1 cursor-pointer underline"
                >
                  Expand <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-ivory-200">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-charcoal-400">
                  No active notifications.
                </div>
              ) : (
                notifications.slice(0, 8).map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => !notif.isRead && markNotificationAsRead(notif.id)}
                    className={`p-3.5 transition-colors cursor-pointer flex items-start gap-3 ${
                      notif.isRead ? 'bg-white hover:bg-ivory-50' : 'bg-gold-50/50 hover:bg-gold-50'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {notif.type === 'checkin' || notif.type === 'booking' ? (
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                      ) : notif.type === 'inventory_low' ? (
                        <Info className="w-4 h-4 text-amber-600" />
                      ) : (
                        <Clock className="w-4 h-4 text-navy-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-charcoal-900 truncate">
                          {notif.title}
                        </p>
                        <span className="text-[10px] text-charcoal-400 shrink-0 ml-2">
                          {formatTime(notif.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-charcoal-600 mt-0.5 leading-snug line-clamp-2">
                        {notif.message}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-2.5 bg-ivory-50 border-t border-ivory-200 text-center">
              <button
                type="button"
                onClick={handleOpenDrawer}
                className="w-full py-1.5 px-3 rounded-lg text-xs font-medium text-navy-900 hover:bg-ivory-200 text-center transition-colors cursor-pointer"
              >
                View All Notifications &amp; Filters →
              </button>
            </div>
          </div>
        )}
      </div>

      <NotificationDrawer isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
    </>
  );
};
