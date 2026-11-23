import React, { forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options?: SelectOption[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      helperText,
      options,
      children,
      className = '',
      id,
      disabled,
      ...props
    },
    ref
  ) => {
    const selectId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label htmlFor={selectId} className="text-xs font-medium text-charcoal-700 tracking-wide">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <select
            id={selectId}
            ref={ref}
            disabled={disabled}
            className={`w-full appearance-none rounded-md border bg-white px-3.5 py-2 pr-9 text-sm text-charcoal-900 transition-colors focus:outline-none focus:ring-2 focus:ring-gold-400 focus:border-gold-500 disabled:bg-ivory-200/60 disabled:cursor-not-allowed ${
              error ? 'border-rose-400 focus:ring-rose-400 focus:border-rose-500' : 'border-ivory-400'
            } ${className}`}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <div className="absolute right-3 pointer-events-none text-charcoal-400">
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
        {error ? (
          <span className="text-[11px] text-rose-600 font-normal">{error}</span>
        ) : helperText ? (
          <span className="text-[11px] text-charcoal-500 font-normal">{helperText}</span>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';
