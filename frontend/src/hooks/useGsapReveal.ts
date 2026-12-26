import { useEffect, useRef, type DependencyList, type RefObject } from 'react';
import { gsap, FG_EASE, FG_DURATION, prefersReducedMotion } from '@/utils/gsapConfig';

interface StaggerOptions {
  selector?: string;
  y?: number;
  stagger?: number;
  duration?: number;
  deps?: DependencyList;
}

/**
 * Animates matching children inside a container with a calm, executive entrance.
 * Automatically skips motion when `prefers-reduced-motion: reduce` is enabled.
 */
export function useGsapStagger<T extends HTMLElement = HTMLDivElement>(
  options: StaggerOptions = {}
): RefObject<T> {
  const containerRef = useRef<T>(null);
  const {
    selector = '[data-animate-card]',
    y = 14,
    stagger = 0.055,
    duration = FG_DURATION,
    deps = [],
  } = options;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || prefersReducedMotion()) return;

    const targets = el.querySelectorAll(selector);
    if (!targets.length) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        targets,
        { opacity: 0, y },
        {
          opacity: 1,
          y: 0,
          duration,
          stagger,
          ease: FG_EASE,
          clearProps: 'transform,opacity',
        }
      );
    }, el);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return containerRef;
}

/**
 * ScrollTrigger-powered reveal for timeline chapters, logbook milestones, and long-form pages.
 */
export function useGsapScrollReveal<T extends HTMLElement = HTMLDivElement>(
  selector = '[data-scroll-item]',
  deps: DependencyList = []
): RefObject<T> {
  const containerRef = useRef<T>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || prefersReducedMotion()) return;

    const items = el.querySelectorAll<HTMLElement>(selector);
    if (!items.length) return;

    const ctx = gsap.context(() => {
      items.forEach((item, index) => {
        gsap.fromTo(
          item,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            delay: Math.min(index * 0.04, 0.16),
            ease: FG_EASE,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: item,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });
    }, el);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return containerRef;
}

/**
 * Subtle parallax shift for hero backdrop or decorative layer elements.
 */
export function useGsapParallax<T extends HTMLElement = HTMLDivElement>(speed = -28): RefObject<T> {
  const targetRef = useRef<T>(null);

  useEffect(() => {
    const el = targetRef.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.to(el, {
        y: speed,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, [speed]);

  return targetRef;
}
