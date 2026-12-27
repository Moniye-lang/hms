'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import { getImagePlaceholder } from '@/lib/imagePlaceholders';

const LUXURY_TRANSITION: React.CSSProperties = {
  transitionProperty: 'opacity, filter, transform',
  transitionDuration: '600ms',
  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
};

function LoadingBackdrop({
  lqip,
  shimmerTone,
  revealed,
  baseOpacityClass = 'opacity-100',
}: {
  lqip?: string;
  shimmerTone: 'warm' | 'dark';
  revealed: boolean;
  baseOpacityClass?: string;
}) {
  const [unmounted, setUnmounted] = useState(false);

  useEffect(() => {
    if (!revealed) {
      setUnmounted(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setUnmounted(true), 750);
    return () => window.clearTimeout(timer);
  }, [revealed]);

  if (unmounted) return null;

  if (lqip) {
    return (
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-700 ease-out ${
          revealed ? 'opacity-0' : baseOpacityClass
        }`}
      >
        <span
          className="absolute inset-0 bg-cover bg-center scale-110 blur-[12px]"
          style={{ backgroundImage: `url("${lqip}")` }}
        />
        {!revealed && <span className="absolute inset-0 image-lqip-sheen" />}
      </span>
    );
  }

  const shimmerClass = shimmerTone === 'dark' ? 'image-shimmer-dark' : 'image-shimmer-warm';

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 flex items-center justify-center transition-opacity duration-500 ease-out ${shimmerClass} ${
        revealed ? 'opacity-0' : baseOpacityClass
      }`}
    >
      {!revealed && (
        <span
          className={`w-6 h-6 rounded-full border-2 animate-spin ${
            shimmerTone === 'dark'
              ? 'border-[#E5C158]/25 border-t-[#E5C158]'
              : 'border-[#8E7322]/25 border-t-[#8E7322]'
          }`}
        />
      )}
    </span>
  );
}

export interface LazyNextImageProps extends Omit<ImageProps, 'loading' | 'priority'> {
  shimmerTone?: 'warm' | 'dark';
  /** Custom opacity class once revealed (default: 'opacity-100'). Use e.g. 'opacity-20' for subtle banners. */
  loadedOpacityClass?: string;
  /** Keep eager loading only if explicitly requested (defaults to false so images lazy-load). */
  eager?: boolean;
}

/**
 * Progressive blur-up Next.js <Image>:
 * - Local hotel images immediately display a real blurred LQIP preview at t=0ms (never blank!)
 * - External images display a visible champagne/gold shimmer + subtle loading ring while downloading
 * - Smoothly cross-fades from blurred preview to sharp HD once loaded with zero blank dip.
 */
export const LazyNextImage: React.FC<LazyNextImageProps> = ({
  src,
  alt,
  className = '',
  style,
  shimmerTone = 'warm',
  loadedOpacityClass = 'opacity-100',
  eager = false,
  referrerPolicy = 'no-referrer',
  onLoad,
  onError,
  ...rest
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const srcStr = typeof src === 'string' ? src : '';
  const srcKey = srcStr || JSON.stringify(src);
  const lqip = getImagePlaceholder(srcStr);

  const [loadedKey, setLoadedKey] = useState<string>('');
  const [erroredKey, setErroredKey] = useState<string>('');

  const isLoaded = loadedKey === srcKey;
  const isErrored = erroredKey === srcKey;
  const revealed = isLoaded || isErrored;

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoadedKey(srcKey);
    }
  }, [srcKey]);

  return (
    <>
      <LoadingBackdrop
        lqip={lqip}
        shimmerTone={shimmerTone}
        revealed={revealed}
        baseOpacityClass={loadedOpacityClass}
      />
      <Image
        ref={imgRef}
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy={referrerPolicy}
        placeholder={lqip ? 'blur' : 'empty'}
        blurDataURL={lqip}
        onLoad={(e) => {
          setLoadedKey(srcKey);
          onLoad?.(e);
        }}
        onError={(e) => {
          setErroredKey(srcKey);
          onError?.(e);
        }}
        style={{ ...LUXURY_TRANSITION, ...style }}
        className={`${className} ${
          revealed ? `${loadedOpacityClass} blur-0` : 'opacity-0 blur-[4px]'
        }`}
        {...rest}
      />
    </>
  );
};

export interface LazyImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  shimmerTone?: 'warm' | 'dark';
  loadedOpacityClass?: string;
  /**
   * When true, renders only the <img> element without a wrapping container
   * (ideal for <picture> or intrinsic-aspect lightboxes).
   */
  bare?: boolean;
  /** Optional className for the outer wrapper span when bare=false. */
  wrapperClassName?: string;
}

/**
 * Progressive blur-up native <img>:
 * - Local hotel images immediately display their real blurred LQIP preview at t=0ms (never blank!)
 * - External/menu images display a clearly visible shimmer + subtle gold spinner while loading
 * - Smoothly cross-fades from blurred preview to sharp HD once loaded with zero blank dip.
 */
export const LazyImg: React.FC<LazyImgProps> = ({
  src,
  alt = '',
  className = '',
  style,
  shimmerTone = 'warm',
  loadedOpacityClass = 'opacity-100',
  bare = false,
  wrapperClassName = 'relative block w-full h-full overflow-hidden',
  onLoad,
  onError,
  loading = 'lazy',
  decoding = 'async',
  referrerPolicy = 'no-referrer',
  ...rest
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const srcKey = typeof src === 'string' ? src : '';
  const lqip = getImagePlaceholder(srcKey);

  const [loadedKey, setLoadedKey] = useState<string>('');
  const [erroredKey, setErroredKey] = useState<string>('');

  const isLoaded = Boolean(srcKey) && loadedKey === srcKey;
  const isErrored = Boolean(srcKey) && erroredKey === srcKey;
  const revealed = isLoaded || isErrored;

  useEffect(() => {
    const img = imgRef.current;
    if (srcKey && img && img.complete && img.naturalWidth > 0) {
      setLoadedKey(srcKey);
    }
  }, [srcKey]);

  if (bare) {
    const bareBgStyle: React.CSSProperties =
      !revealed && lqip
        ? {
            backgroundImage: `url("${lqip}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }
        : !revealed
          ? { backgroundColor: shimmerTone === 'dark' ? '#162033' : '#e9ddb8' }
          : {};

    return (
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding={decoding}
        referrerPolicy={referrerPolicy}
        onLoad={(e) => {
          if (srcKey) setLoadedKey(srcKey);
          onLoad?.(e);
        }}
        onError={(e) => {
          if (srcKey) setErroredKey(srcKey);
          onError?.(e);
        }}
        style={{ ...LUXURY_TRANSITION, ...bareBgStyle, ...style }}
        className={`${className} ${
          revealed ? `${loadedOpacityClass} blur-0` : `${loadedOpacityClass} blur-[6px]`
        }`}
        {...rest}
      />
    );
  }

  return (
    <span className={wrapperClassName}>
      <LoadingBackdrop
        lqip={lqip}
        shimmerTone={shimmerTone}
        revealed={revealed}
        baseOpacityClass={loadedOpacityClass}
      />
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding={decoding}
        referrerPolicy={referrerPolicy}
        onLoad={(e) => {
          if (srcKey) setLoadedKey(srcKey);
          onLoad?.(e);
        }}
        onError={(e) => {
          if (srcKey) setErroredKey(srcKey);
          onError?.(e);
        }}
        style={{ ...LUXURY_TRANSITION, ...style }}
        className={`relative z-[1] ${className} ${
          revealed ? `${loadedOpacityClass} blur-0` : 'opacity-0 blur-[4px]'
        }`}
        {...rest}
      />
    </span>
  );
};
