import React, { forwardRef } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  prefixIcon?: React.ReactNode;
  suffixIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      prefixIcon,
      suffixIcon,
      className = '',
      id,
      disabled,
      ...props
    },
    ref
  ) => {
    const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-xs font-medium text-charcoal-700 tracking-wide">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {prefixIcon && (
            <div className="absolute left-3 flex items-center pointer-events-none text-charcoal-400">
              {prefixIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            disabled={disabled}
            className={`w-full rounded-md border bg-white px-3.5 py-2 text-sm text-charcoal-900 transition-colors placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-gold-400 focus:border-gold-500 disabled:bg-ivory-200/60 disabled:cursor-not-allowed ${
              prefixIcon ? 'pl-9' : ''
            } ${suffixIcon ? 'pr-9' : ''} ${
              error ? 'border-rose-400 focus:ring-rose-400 focus:border-rose-500' : 'border-ivory-400'
            } ${className}`}
            {...props}
          />
          {suffixIcon && (
            <div className="absolute right-3 flex items-center text-charcoal-400">
              {suffixIcon}
            </div>
          )}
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

Input.displayName = 'Input';
