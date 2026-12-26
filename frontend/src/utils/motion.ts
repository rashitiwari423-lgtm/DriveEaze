import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.config({ nullTargetWarn: false });

/**
 * Unified DriveEaze GSAP motion tokens.
 * Tuned for calm, premium SaaS responsiveness: never abrupt, never sluggish.
 */
export const FG_MOTION = {
  page: { y: 8, duration: 0.34, ease: 'power2.out' },
  section: { y: 12, duration: 0.44, stagger: 0.055, ease: 'power2.out' },
  card: { y: 10, duration: 0.4, stagger: 0.045, ease: 'power2.out' },
  viewSwap: { y: 6, duration: 0.28, ease: 'power2.out' },
  modal: { y: 12, scale: 0.988, duration: 0.32, ease: 'power2.out' },
  backdrop: { duration: 0.22, ease: 'power2.out' },
  popover: { y: 6, scale: 0.988, duration: 0.22, ease: 'power2.out' },
  drawer: { duration: 0.32, ease: 'power2.out' },
  toast: { y: 10, duration: 0.28, ease: 'power2.out' },
  counter: { duration: 0.72, ease: 'power2.out' },
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Smooth page-level entrance on route changes.
 */
export function animatePageEnter(container: HTMLElement | null): gsap.Context | null {
  if (!container) return null;
  if (prefersReducedMotion()) {
    gsap.set(container, { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }
  return gsap.context(() => {
    gsap.fromTo(
      container,
      { opacity: 0.01, y: FG_MOTION.page.y },
      {
        opacity: 1,
        y: 0,
        duration: FG_MOTION.page.duration,
        ease: FG_MOTION.page.ease,
        overwrite: 'auto',
        clearProps: 'transform,opacity',
      },
    );
  }, container);
}

/**
 * Staggers children matching selector cleanly on mount/view transitions.
 * Guarantees elements settle at opacity: 1 and clean transform even on reduced motion.
 */
export function animateStaggerIn(
  container: HTMLElement | null,
  selector = '[data-fg-reveal]',
  options?: { y?: number; stagger?: number; duration?: number; delay?: number; ease?: string },
): gsap.Context | null {
  if (!container) return null;
  const targets = container.querySelectorAll(selector);
  if (!targets.length) return null;

  if (prefersReducedMotion()) {
    gsap.set(targets, { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }

  return gsap.context(() => {
    gsap.fromTo(
      targets,
      { opacity: 0.01, y: options?.y ?? FG_MOTION.section.y },
      {
        opacity: 1,
        y: 0,
        duration: options?.duration ?? FG_MOTION.section.duration,
        stagger: Math.min(options?.stagger ?? FG_MOTION.section.stagger, 0.08),
        delay: options?.delay ?? 0,
        ease: options?.ease ?? FG_MOTION.section.ease,
        overwrite: 'auto',
        clearProps: 'transform,opacity',
      },
    );
  }, container);
}

/**
 * Smooth fade-lift transition when switching tabs, calendar views, or filter views.
 */
export function animateViewSwap(
  el: HTMLElement | null,
  options?: { y?: number; duration?: number },
): gsap.core.Tween | null {
  if (!el) return null;
  if (prefersReducedMotion()) {
    gsap.set(el, { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }
  gsap.killTweensOf(el);
  return gsap.fromTo(
    el,
    { opacity: 0, y: options?.y ?? FG_MOTION.viewSwap.y },
    {
      opacity: 1,
      y: 0,
      duration: options?.duration ?? FG_MOTION.viewSwap.duration,
      ease: FG_MOTION.viewSwap.ease,
      clearProps: 'transform,opacity',
    },
  );
}

/**
 * Controlled modal entrance combining backdrop fade and subtle panel lift/scale.
 */
export function animateModalEnter(
  backdrop: HTMLElement | null,
  panel: HTMLElement | null,
): gsap.core.Timeline | null {
  if (!backdrop && !panel) return null;
  if (prefersReducedMotion()) {
    if (backdrop) gsap.set(backdrop, { opacity: 1 });
    if (panel) gsap.set(panel, { opacity: 1, y: 0, scale: 1, clearProps: 'transform,opacity' });
    return null;
  }
  const tl = gsap.timeline();
  if (backdrop) {
    tl.fromTo(
      backdrop,
      { opacity: 0 },
      { opacity: 1, duration: FG_MOTION.backdrop.duration, ease: FG_MOTION.backdrop.ease },
      0,
    );
  }
  if (panel) {
    tl.fromTo(
      panel,
      { opacity: 0, y: FG_MOTION.modal.y, scale: FG_MOTION.modal.scale },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: FG_MOTION.modal.duration,
        ease: FG_MOTION.modal.ease,
        clearProps: 'transform,opacity',
      },
      0.03,
    );
  }
  return tl;
}

/**
 * Smooth entrance for dropdowns, search popovers, and notification menus.
 */
export function animatePopoverEnter(el: HTMLElement | null): gsap.core.Tween | null {
  if (!el) return null;
  if (prefersReducedMotion()) {
    gsap.set(el, { opacity: 1, y: 0, scale: 1, clearProps: 'transform,opacity' });
    return null;
  }
  return gsap.fromTo(
    el,
    { opacity: 0, y: FG_MOTION.popover.y, scale: FG_MOTION.popover.scale },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: FG_MOTION.popover.duration,
      ease: FG_MOTION.popover.ease,
      clearProps: 'transform,opacity',
    },
  );
}

/**
 * Smooth slide-in for mobile navigation drawers and side panels.
 */
export function animateDrawerEnter(
  backdrop: HTMLElement | null,
  panel: HTMLElement | null,
): gsap.core.Timeline | null {
  if (!backdrop && !panel) return null;
  if (prefersReducedMotion()) {
    if (backdrop) gsap.set(backdrop, { opacity: 1 });
    if (panel) gsap.set(panel, { x: 0, clearProps: 'transform' });
    return null;
  }
  const tl = gsap.timeline();
  if (backdrop) {
    tl.fromTo(
      backdrop,
      { opacity: 0 },
      { opacity: 1, duration: FG_MOTION.backdrop.duration, ease: FG_MOTION.backdrop.ease },
      0,
    );
  }
  if (panel) {
    tl.fromTo(
      panel,
      { x: '-100%' },
      { x: '0%', duration: FG_MOTION.drawer.duration, ease: FG_MOTION.drawer.ease, clearProps: 'transform' },
      0,
    );
  }
  return tl;
}

/**
 * Subtle toast entrance from below without snapping or overshooting.
 */
export function animateToastEnter(el: HTMLElement | null): gsap.core.Tween | null {
  if (!el) return null;
  if (prefersReducedMotion()) {
    gsap.set(el, { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }
  return gsap.fromTo(
    el,
    { opacity: 0, y: FG_MOTION.toast.y },
    {
      opacity: 1,
      y: 0,
      duration: FG_MOTION.toast.duration,
      ease: FG_MOTION.toast.ease,
      clearProps: 'transform,opacity',
    },
  );
}

/**
 * Adds scroll-triggered subtle reveal & optional depth parallax on long operational pages.
 */
export function animateScrollSections(
  container: HTMLElement | null,
  selector = '[data-fg-scroll]',
): gsap.Context | null {
  if (!container) return null;
  if (prefersReducedMotion()) {
    gsap.set(container.querySelectorAll(selector), { opacity: 1, y: 0, clearProps: 'transform,opacity' });
    return null;
  }

  return gsap.context(() => {
    const elements = gsap.utils.toArray<HTMLElement>(selector);
    elements.forEach((el) => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.52,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true,
          },
        },
      );
    });

    const parallaxEls = gsap.utils.toArray<HTMLElement>('[data-fg-parallax]');
    parallaxEls.forEach((el) => {
      const speed = Number(el.dataset.fgParallax || 16);
      gsap.to(el, {
        y: -speed,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      });
    });
  }, container);
}

/**
 * Animates a numeric value smoothly for KPI counters.
 */
export function animateCounter(
  el: HTMLElement | null,
  target: number,
  format: (n: number) => string,
  duration = FG_MOTION.counter.duration,
  fromValue = 0,
): gsap.core.Tween | null {
  if (!el) return null;
  if (prefersReducedMotion()) {
    el.textContent = format(target);
    return null;
  }
  const obj = { value: fromValue };
  return gsap.to(obj, {
    value: target,
    duration,
    ease: FG_MOTION.counter.ease,
    onUpdate: () => {
      el.textContent = format(obj.value);
    },
    onComplete: () => {
      el.textContent = format(target);
    },
  });
}

/**
 * Sequenced hero entrance for the public landing page.
 * Ensures calm, staggered reveal with zero abrupt pops and full reduced-motion support.
 */
export function animateHeroSequence(container: HTMLElement | null): gsap.Context | null {
  if (!container) return null;
  const targets = container.querySelectorAll('[data-fg-hero]');
  if (!targets.length) return null;

  if (prefersReducedMotion()) {
    gsap.set(targets, { opacity: 1, y: 0, scale: 1, clearProps: 'transform,opacity' });
    return null;
  }

  return gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: 'power2.out', clearProps: 'transform,opacity' } });

    const nav = container.querySelector('[data-fg-hero="nav"]');
    const eyebrow = container.querySelector('[data-fg-hero="eyebrow"]');
    const title = container.querySelector('[data-fg-hero="title"]');
    const subtitle = container.querySelector('[data-fg-hero="subtitle"]');
    const copy = container.querySelector('[data-fg-hero="copy"]');
    const actions = container.querySelector('[data-fg-hero="actions"]');
    const media = container.querySelector('[data-fg-hero="media"]');

    if (nav) tl.fromTo(nav, { opacity: 0.01, y: -6 }, { opacity: 1, y: 0, duration: 0.45 }, 0);
    if (eyebrow) tl.fromTo(eyebrow, { opacity: 0.01, y: 10 }, { opacity: 1, y: 0, duration: 0.48 }, 0.08);
    if (title) tl.fromTo(title, { opacity: 0.01, y: 16 }, { opacity: 1, y: 0, duration: 0.62 }, 0.14);
    if (subtitle) tl.fromTo(subtitle, { opacity: 0.01, y: 12 }, { opacity: 1, y: 0, duration: 0.52 }, 0.24);
    if (copy) tl.fromTo(copy, { opacity: 0.01, y: 10 }, { opacity: 1, y: 0, duration: 0.52 }, 0.32);
    if (actions) tl.fromTo(actions, { opacity: 0.01, y: 10 }, { opacity: 1, y: 0, duration: 0.48 }, 0.4);
    if (media) {
      tl.fromTo(
        media,
        { opacity: 0.01, y: 18, scale: 0.985 },
        { opacity: 1, y: 0, scale: 1, duration: 0.72 },
        0.26,
      );
    }
  }, container);
}

/**
 * Scroll-triggered subtle reveal, scrubbed parallax, and timeline progress fill
 * tailored for editorial landing pages. Always cleans up cleanly via ctx.revert().
 */
export function animateLandingScroll(container: HTMLElement | null): gsap.Context | null {
  if (!container) return null;
  if (prefersReducedMotion()) {
    gsap.set(
      container.querySelectorAll('[data-fg-reveal-section], [data-fg-reveal-item], [data-fg-progress-line]'),
      { opacity: 1, y: 0, scaleX: 1, clearProps: 'transform,opacity' },
    );
    return null;
  }

  return gsap.context(() => {
    // 1. Staggered section & item reveals
    const sections = gsap.utils.toArray<HTMLElement>('[data-fg-reveal-section]');
    sections.forEach((section) => {
      const items = section.querySelectorAll('[data-fg-reveal-item]');
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { opacity: 0.01, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.62,
            stagger: 0.065,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: section,
              start: 'top 86%',
              once: true,
            },
          },
        );
      } else {
        gsap.fromTo(
          section,
          { opacity: 0.01, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.64,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: section,
              start: 'top 88%',
              once: true,
            },
          },
        );
      }
    });

    // 2. Scrubbed hero background depth drift
    const heroBg = container.querySelector<HTMLElement>('[data-fg-hero-bg]');
    const heroSection = container.querySelector<HTMLElement>('#home');
    if (heroBg && heroSection) {
      gsap.fromTo(
        heroBg,
        { yPercent: 0, scale: 1 },
        {
          yPercent: 12,
          scale: 1.07,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSection,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.6,
          },
        },
      );
    }

    // 3. Scrubbed dual-speed editorial photo parallax
    const parallaxNodes = gsap.utils.toArray<HTMLElement>('[data-fg-parallax-y]');
    parallaxNodes.forEach((el) => {
      const distance = Number(el.dataset.fgParallaxY || 32);
      const triggerEl = el.closest<HTMLElement>('[data-fg-parallax-wrap]') ?? el;
      gsap.fromTo(
        el,
        { y: -distance },
        {
          y: distance,
          ease: 'none',
          scrollTrigger: {
            trigger: triggerEl,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.55,
          },
        },
      );
    });

    // 4. Scrubbed timeline progress rail
    const progressLines = gsap.utils.toArray<HTMLElement>('[data-fg-progress-line]');
    progressLines.forEach((line) => {
      const wrap = line.closest<HTMLElement>('[data-fg-timeline]') ?? line;
      gsap.fromTo(
        line,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          transformOrigin: '0% 50%',
          scrollTrigger: {
            trigger: wrap,
            start: 'top 80%',
            end: 'bottom 58%',
            scrub: 0.5,
          },
        },
      );
    });
  }, container);
}

/**
 * Scrubs a sticky hairline progress rail smoothly across full page scroll.
 */
export function animateScrollProgressBar(el: HTMLElement | null): gsap.Context | null {
  if (!el) return null;
  if (prefersReducedMotion()) {
    gsap.set(el, { scaleX: 1 });
    return null;
  }
  return gsap.context(() => {
    gsap.fromTo(
      el,
      { scaleX: 0 },
      {
        scaleX: 1,
        ease: 'none',
        transformOrigin: '0% 50%',
        scrollTrigger: {
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.25,
        },
      },
    );
  });
}

export { gsap, ScrollTrigger };
