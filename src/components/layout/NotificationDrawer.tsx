'use client';

import React, { useState, useMemo } from 'react';
import { useHotelStore } from '@/store';
import type { AppNotification, NotificationType } from '@/store/types';
import {
  Bell,
  X,
  CheckCheck,
  Trash2,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  UtensilsCrossed,
  Package,
  CreditCard,
  Building2,
  ExternalLink,
} from 'lucide-react';
import { formatTime, formatDateTime } from '@/lib/formatters';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type FilterCategory = 'all' | 'unread' | 'booking' | 'checkin_checkout' | 'orders' | 'inventory' | 'financial';

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ isOpen, onClose }) => {
  const notifications = useHotelStore((state) => state.notifications);
  const markNotificationAsRead = useHotelStore((state) => state.markNotificationAsRead);
  const markAllNotificationsAsRead = useHotelStore((state) => state.markAllNotificationsAsRead);
  const clearNotifications = useHotelStore((state) => state.clearNotifications);

  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.isRead).length;
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notif) => {
      // Category filter
      if (activeCategory === 'unread' && notif.isRead) return false;
      if (activeCategory === 'booking' && notif.type !== 'booking') return false;
      if (activeCategory === 'checkin_checkout' && notif.type !== 'checkin' && notif.type !== 'checkout') return false;
      if (activeCategory === 'orders' && notif.type !== 'order_placed' && notif.type !== 'order_ready') return false;
      if (activeCategory === 'inventory' && notif.type !== 'inventory_low') return false;
      if (activeCategory === 'financial' && notif.type !== 'payment_received') return false;

      // Search query filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = notif.title.toLowerCase().includes(query);
        const matchesMessage = notif.message.toLowerCase().includes(query);
        return matchesTitle || matchesMessage;
      }

      return true;
    });
  }, [notifications, activeCategory, searchQuery]);

  if (!isOpen) return null;

  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case 'booking':
        return <Building2 className="w-4 h-4 text-emerald-600" />;
      case 'checkin':
      case 'checkout':
        return <CheckCircle2 className="w-4 h-4 text-gold-600" />;
      case 'order_placed':
      case 'order_ready':
        return <UtensilsCrossed className="w-4 h-4 text-navy-600" />;
      case 'inventory_low':
        return <AlertTriangle className="w-4 h-4 text-amber-600" />;
      case 'payment_received':
        return <CreditCard className="w-4 h-4 text-emerald-600" />;
      case 'system':
      default:
        return <Clock className="w-4 h-4 text-charcoal-500" />;
    }
  };

  const getPriorityBadge = (priority?: 'low' | 'medium' | 'high') => {
    if (!priority || priority === 'low') return null;
    if (priority === 'high') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          Urgent
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
        Priority
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-navy-950/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl border-l border-ivory-300 flex flex-col">
          {/* Drawer Header */}
          <div className="p-4 sm:p-5 bg-navy-900 text-white border-b border-navy-800">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gold-500/20 text-gold-400 flex items-center justify-center border border-gold-500/30">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-serif font-bold text-white tracking-wide">
                    Operational Alerts
                  </h2>
                  <p className="text-[11px] text-ivory-300/80">
                    Real-time notifications across hotel operations
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-ivory-300 hover:text-white hover:bg-navy-800 transition-colors cursor-pointer"
                aria-label="Close notification drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-navy-800/80 text-xs text-ivory-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-gold-400 animate-pulse" />
                {unreadCount} unread / {notifications.length} total
              </span>

              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsAsRead}
                    className="text-[11px] text-gold-300 hover:text-gold-200 font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearNotifications}
                    className="text-[11px] text-rose-300 hover:text-rose-200 font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Search & Category Filter Pills */}
          <div className="p-3 bg-ivory-100/90 border-b border-ivory-200 space-y-2">
            <input
              type="text"
              placeholder="Search notifications..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white border border-ivory-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gold-500 text-charcoal-800 placeholder-charcoal-400"
            />

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                  activeCategory === 'all'
                    ? 'bg-navy-900 text-white font-medium'
                    : 'bg-white text-charcoal-600 hover:bg-ivory-200 border border-ivory-300'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('unread')}
                className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                  activeCategory === 'unread'
                    ? 'bg-gold-600 text-white font-medium'
                    : 'bg-white text-charcoal-600 hover:bg-ivory-200 border border-ivory-300'
                }`}
              >
                Unread ({unreadCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('booking')}
                className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                  activeCategory === 'booking'
                    ? 'bg-navy-900 text-white font-medium'
                    : 'bg-white text-charcoal-600 hover:bg-ivory-200 border border-ivory-300'
                }`}
              >
                Bookings
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('checkin_checkout')}
                className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                  activeCategory === 'checkin_checkout'
                    ? 'bg-navy-900 text-white font-medium'
                    : 'bg-white text-charcoal-600 hover:bg-ivory-200 border border-ivory-300'
                }`}
              >
                Stays
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('orders')}
                className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                  activeCategory === 'orders'
                    ? 'bg-navy-900 text-white font-medium'
                    : 'bg-white text-charcoal-600 hover:bg-ivory-200 border border-ivory-300'
                }`}
              >
                Orders
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('inventory')}
                className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                  activeCategory === 'inventory'
                    ? 'bg-navy-900 text-white font-medium'
                    : 'bg-white text-charcoal-600 hover:bg-ivory-200 border border-ivory-300'
                }`}
              >
                Inventory
              </button>
            </div>
          </div>

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto divide-y divide-ivory-200">
            {filteredNotifications.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-12 h-12 mx-auto rounded-full bg-ivory-200 text-charcoal-400 flex items-center justify-center mb-3">
                  <Bell className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-semibold text-charcoal-700">No notifications found</h3>
                <p className="text-xs text-charcoal-400 mt-1 max-w-xs mx-auto">
                  {searchQuery || activeCategory !== 'all'
                    ? 'Try adjusting your filters or search terms.'
                    : 'New operational alerts and guest events will appear here in real time.'}
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => !notif.isRead && markNotificationAsRead(notif.id)}
                  className={`p-4 transition-colors cursor-pointer flex items-start gap-3.5 ${
                    notif.isRead
                      ? 'bg-white hover:bg-ivory-50/80'
                      : 'bg-gold-50/40 hover:bg-gold-50/70 border-l-4 border-gold-500'
                  }`}
                >
                  <div className="mt-0.5 shrink-0 p-2 rounded-lg bg-ivory-100 border border-ivory-200">
                    {getNotificationIcon(notif.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-xs font-semibold text-charcoal-900 truncate">
                          {notif.title}
                        </span>
                        {!notif.isRead && (
                          <span className="w-1.5 h-1.5 rounded-full bg-gold-600 shrink-0" />
                        )}
                      </div>
                      <span className="text-[10px] text-charcoal-400 shrink-0">
                        {formatTime(notif.timestamp)}
                      </span>
                    </div>

                    <p className="text-xs text-charcoal-600 leading-relaxed mb-2">
                      {notif.message}
                    </p>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-wider text-charcoal-400 font-medium">
                          {notif.type.replace('_', ' ')}
                        </span>
                        {getPriorityBadge(notif.priority)}
                      </div>

                      {notif.link && (
                        <Link
                          href={notif.link}
                          onClick={onClose}
                          className="inline-flex items-center gap-1 text-[11px] text-gold-700 hover:text-gold-900 font-medium transition-colors"
                        >
                          View <ExternalLink className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Drawer Footer */}
          <div className="p-3 bg-ivory-100 border-t border-ivory-200 flex items-center justify-between text-xs text-charcoal-500">
            <span>The Grand Paramount Notification Hub</span>
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-navy-900 hover:text-gold-700 cursor-pointer"
            >
              Close Drawer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
