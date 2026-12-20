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
    light: 'bg-white border-[#E5D8B0] text-[#1E293B]',
    dark: 'bg-[#1E293B] border-charcoal-800 text-ivory-100',
    glass: 'bg-white/80 backdrop-blur-md border-[#E5D8B0]/80 text-[#1E293B]',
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
    <div className={`px-6 py-5 border-b border-[#E5D8B0]/60/80 flex flex-col gap-1.5 ${className}`} {...props}>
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
    <h3 className={`font-serif text-lg font-semibold tracking-tight text-[#1E293B] ${className}`} {...props}>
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
    <p className={`text-xs text-[#475569] font-normal leading-relaxed ${className}`} {...props}>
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
      className={`px-6 py-4 bg-[#FBF5DF]/60 border-t border-[#E5D8B0]/60/80 flex items-center justify-between ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
