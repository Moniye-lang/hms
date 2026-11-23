import React from 'react';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className = '',
}) => {
  return (
    <div className={`border-b border-ivory-300 ${className}`}>
      <nav className="flex space-x-6 overflow-x-auto no-scrollbar" aria-label="Tabs">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`group inline-flex items-center gap-2 py-3.5 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'border-gold-500 text-charcoal-900 font-semibold'
                  : 'border-transparent text-charcoal-500 hover:text-charcoal-800 hover:border-ivory-400'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              {tab.icon && (
                <span className={isActive ? 'text-gold-600' : 'text-charcoal-400 group-hover:text-charcoal-600'}>
                  {tab.icon}
                </span>
              )}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`ml-1.5 rounded-full px-2 py-0.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-gold-100 text-gold-900'
                      : 'bg-ivory-200 text-charcoal-600 group-hover:bg-ivory-300'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
