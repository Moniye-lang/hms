import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean;
  variant?: 'light' | 'dark' | 'glass';
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  hoverEffect = false,
  variant = 'light',
  ...props
}) => {
  const variantStyles = {
    light: 'bg-white border-ivory-300 text-charcoal-900',
    dark: 'bg-navy-950 border-charcoal-800 text-ivory-100',
    glass: 'bg-white/80 backdrop-blur-md border-ivory-300/80 text-charcoal-900',
  };

  const hoverStyle = hoverEffect
    ? 'transition-all duration-300 hover:shadow-luxury-lg hover:-translate-y-0.5'
    : '';

  return (
    <div
      className={`rounded-lg border shadow-luxury overflow-hidden ${variantStyles[variant]} ${hoverStyle} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div className={`px-6 py-5 border-b border-ivory-200/80 flex flex-col gap-1.5 ${className}`} {...props}>
      {children}
    </div>
  );
};

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <h3 className={`font-serif text-lg font-semibold tracking-tight text-charcoal-900 ${className}`} {...props}>
      {children}
    </h3>
  );
};

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <p className={`text-xs text-charcoal-500 font-normal leading-relaxed ${className}`} {...props}>
      {children}
    </p>
  );
};

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div className={`p-6 ${className}`} {...props}>
      {children}
    </div>
  );
};

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`px-6 py-4 bg-ivory-100/60 border-t border-ivory-200/80 flex items-center justify-between ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
