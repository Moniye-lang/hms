'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useHotelStore } from '@/store';
import { DemoRole } from '@/store/types';
import { getRoleLabel } from '@/lib/formatters';
import { UserCheck, ChevronDown, Check } from 'lucide-react';

const ALL_ROLES: { id: DemoRole; title: string; dept: string }[] = [
  { id: 'owner_admin', title: 'Owner / Administrator', dept: 'Executive' },
  { id: 'gm', title: 'General Manager', dept: 'Management' },
  { id: 'receptionist', title: 'Front Desk Receptionist', dept: 'Front Desk' },
  { id: 'restaurant_manager', title: 'Restaurant Manager', dept: 'Food & Beverage' },
  { id: 'restaurant_staff', title: 'Restaurant Service Staff', dept: 'Food & Beverage' },
  { id: 'lounge_manager', title: 'Lounge Manager', dept: 'Lounge & Bar' },
  { id: 'lounge_staff', title: 'Lounge Bartender', dept: 'Lounge & Bar' },
  { id: 'accountant', title: 'Accountant / Finance', dept: 'Finance' },
  { id: 'guest', title: 'Guest (Alexander Vance)', dept: 'Guest Experience' },
];

export const RoleSwitcher: React.FC = () => {
  const currentRole = useHotelStore((state) => state.currentRole);
  const setRole = useHotelStore((state) => state.setRole);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-navy-900 text-ivory-100 hover:bg-navy-800 border border-gold-500/40 shadow-sm transition-all text-xs font-medium cursor-pointer"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <div className="w-5 h-5 rounded-full bg-gold-500/20 text-gold-400 flex items-center justify-center shrink-0 border border-gold-500/30">
          <UserCheck className="w-3 h-3 text-gold-400" />
        </div>
        <div className="text-left hidden sm:block">
          <span className="block text-[10px] text-gold-400 font-medium uppercase tracking-wider">
            Demo Persona
          </span>
          <span className="font-semibold text-ivory-50 truncate max-w-[150px] block">
            {getRoleLabel(currentRole)}
          </span>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-gold-400 ml-1 shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white shadow-luxury-lg border border-ivory-300 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div className="px-4 py-3 bg-ivory-100 border-b border-ivory-200">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
              Switch Operational Role
            </p>
            <p className="text-xs text-charcoal-700 mt-0.5">
              Simulates RBAC workflows across all hotel departments.
            </p>
          </div>
          <div className="py-1 max-h-80 overflow-y-auto">
            {ALL_ROLES.map((roleItem) => {
              const isSelected = roleItem.id === currentRole;
              return (
                <button
                  key={roleItem.id}
                  type="button"
                  onClick={() => {
                    setRole(roleItem.id);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2.5 flex items-center justify-between text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-gold-50/80 text-gold-900 font-semibold'
                      : 'text-charcoal-700 hover:bg-ivory-100/70'
                  }`}
                >
                  <div>
                    <span className="block">{roleItem.title}</span>
                    <span className="text-[10px] text-charcoal-400 font-normal">
                      {roleItem.dept}
                    </span>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-gold-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
