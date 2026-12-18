import { type CSSProperties, type JSX, type ReactNode, useEffect, useRef, useState } from 'react';
import type {
  CardBorderStyleId,
  CardTextureId,
  ElementMotionStyle,
} from '@/features/design/schemas/designSchemas';

export interface ScrollAnimatedSectionProps {
  readonly sectionType: string;
  readonly headingScale?: string | undefined;
  readonly bodyScale?: string | undefined;
  readonly textMotion: ElementMotionStyle;
  readonly cardMotion: ElementMotionStyle;
  readonly featureMotion: ElementMotionStyle;
  readonly cardBorderStyle?: CardBorderStyleId | undefined;
  readonly cardTexture?: CardTextureId | undefined;
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
  readonly children: ReactNode;
}

export function ScrollAnimatedSection({
  sectionType,
  headingScale,
  bodyScale,
  textMotion,
  cardMotion,
  featureMotion,
  cardBorderStyle,
  cardTexture,
  className,
  style,
  children,
}: ScrollAnimatedSectionProps): JSX.Element {
  const ref = useRef<HTMLDivElement | null>(null);
  const isIntersectingRef = useRef<boolean>(false);
  const hasAnyMotion = textMotion !== 'none' || cardMotion !== 'none' || featureMotion !== 'none';
  const motionKey = `${textMotion}|${cardMotion}|${featureMotion}`;
  const prevMotionKeyRef = useRef<string>(motionKey);

  const [inView, setInView] = useState<boolean>(() => {
    if (!hasAnyMotion) {
      return true;
    }
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (!hasAnyMotion) {
      return;
    }
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const el = ref.current;
    if (!el) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        isIntersectingRef.current = entry.isIntersecting;
        // Continuously re-triggers smoothly as the guest scrolls into and out of focus
        setInView(entry.isIntersecting);
      },
      {
        threshold: 0,
        rootMargin: '0px 0px -24px 0px',
      },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [hasAnyMotion]);

  useEffect(() => {
    if (prevMotionKeyRef.current === motionKey) {
      return;
    }
    prevMotionKeyRef.current = motionKey;

    if (!hasAnyMotion) {
      return;
    }
    if (
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function' ||
      !isIntersectingRef.current
    ) {
      return;
    }

    let frame2 = 0;
    const frame1 = window.requestAnimationFrame(() => {
      setInView(false);
      frame2 = window.requestAnimationFrame(() => {
        if (isIntersectingRef.current) {
          setInView(true);
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(frame1);
      if (frame2) {
        window.cancelAnimationFrame(frame2);
      }
    };
  }, [motionKey, hasAnyMotion]);

  const effectiveInView = !hasAnyMotion || inView;

  return (
    <div
      ref={ref}
      className={className}
      data-section-type={sectionType}
      data-section-heading-scale={headingScale}
      data-section-body-scale={bodyScale}
      data-text-motion={textMotion}
      data-card-motion={cardMotion}
      data-feature-motion={featureMotion}
      data-card-border-style={cardBorderStyle}
      data-card-texture={cardTexture}
      data-in-view={String(effectiveInView)}
      style={style}
    >
      {children}
    </div>
  );
}
