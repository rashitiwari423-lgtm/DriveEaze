import React, { useRef } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

/**
 * Shared deceleration curve inspired by precision automotive dampers.
 */
export const CRAFT_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * React Bits (SplitText)-inspired masked word-by-word headline reveal.
 */
export const SplitHeadline: React.FC<{
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3';
  delay?: number;
  style?: React.CSSProperties;
  immediate?: boolean;
}> = ({ text, className = '', as = 'h1', delay = 0, style, immediate = false }) => {
  const prefersReduced = useReducedMotion();
  const words = text.split(' ');
  const Tag = as;

  if (prefersReduced) {
    return (
      <Tag className={className} style={style}>
        {text}
      </Tag>
    );
  }

  return (
    <Tag className={className} style={style} aria-label={text}>
      {words.map((word, index) => (
        <span
          key={`${word}-${index}`}
          className="inline-block overflow-hidden align-top pb-[0.06em] -mb-[0.06em]"
          aria-hidden="true"
        >
          <motion.span
            className="inline-block mr-[0.26em] last:mr-0"
            initial={{ y: '108%', opacity: 0 }}
            {...(immediate
              ? { animate: { y: '0%', opacity: 1 } }
              : {
                  whileInView: { y: '0%', opacity: 1 },
                  viewport: { once: true, amount: 'some' },
                })}
            transition={{
              duration: 0.68,
              delay: delay + index * 0.055,
              ease: CRAFT_EASE,
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
};

/**
 * React Bits (BlurText)-inspired subtle blur-to-sharp entrance for supporting prose.
 */
export const BlurReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  immediate?: boolean;
}> = ({ children, className = '', delay = 0, y = 14, immediate = false }) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: 'blur(6px)' }}
      {...(immediate
        ? { animate: { opacity: 1, y: 0, filter: 'blur(0px)' } }
        : {
            whileInView: { opacity: 1, y: 0, filter: 'blur(0px)' },
            viewport: { once: true, amount: 'some' },
          })}
      transition={{ duration: 0.62, delay, ease: CRAFT_EASE }}
    >
      {children}
    </motion.div>
  );
};

/**
 * React Bits (SpotlightCard)-inspired subtle cursor-tracking glow surface.
 * Uses restrained warm gold / plum highlights — never neon.
 */
export const SpotlightSurface: React.FC<{
  children: React.ReactNode;
  className?: string;
  tone?: 'dark' | 'light';
}> = ({ children, className = '', tone = 'light' }) => {
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const prefersReduced = useReducedMotion();

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const handleMouseLeave = () => {
    mouseX.set(-300);
    mouseY.set(-300);
  };

  const spotlightColor =
    tone === 'dark' ? 'rgba(232, 185, 79, 0.14)' : 'rgba(73, 54, 95, 0.065)';

  const background = useMotionTemplate`radial-gradient(360px circle at ${mouseX}px ${mouseY}px, ${spotlightColor}, transparent 70%)`;

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`group relative overflow-hidden ${className}`}
    >
      {!prefersReduced && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background }}
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
};

/**
 * React Bits (Magnet)-inspired spring magnetic pull on key interactive buttons.
 */
export const MagneticWrapper: React.FC<{
  children: React.ReactNode;
  className?: string;
  strength?: number;
}> = ({ children, className = '', strength = 0.18 }) => {
  const prefersReduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 20, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 260, damping: 20, mass: 0.4 });

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={`inline-block ${className}`}
      style={{ x: springX, y: springY }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const offsetX = e.clientX - (rect.left + rect.width / 2);
        const offsetY = e.clientY - (rect.top + rect.height / 2);
        x.set(offsetX * strength);
        y.set(offsetY * strength);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
};

/**
 * Magic UI-style razor-thin gold scroll progress hairline.
 */
export const ScrollProgressRail: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#E8B94F]/80 via-[#F8EBC7] to-[#E8B94F]"
    />
  );
};

/**
 * Scroll-linked vertical parallax frame for editorial automotive photography.
 */
export const DepthParallaxFrame: React.FC<{
  children: React.ReactNode;
  className?: string;
  range?: number;
}> = ({ children, className = '', range = 34 }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-range, range]);

  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      {prefersReduced ? (
        <div className="h-full w-full">{children}</div>
      ) : (
        <motion.div style={{ y }} className="h-[112%] -mt-[6%] w-full">
          {children}
        </motion.div>
      )}
    </div>
  );
};

/**
 * Magic UI (Marquee)-inspired seamless architectural capability ticker.
 */
export const ArchitecturalMarquee: React.FC<{
  items: readonly string[];
  className?: string;
}> = ({ items, className = '' }) => {
  const renderSet = (prefix: string) =>
    items.map((item) => (
      <span
        key={`${prefix}-${item}`}
        className="inline-flex items-center gap-8 whitespace-nowrap pr-8 text-[13px] font-medium tracking-[0.01em] text-[#49365F]"
      >
        <span>{item}</span>
        <span aria-hidden="true" className="text-[#E8B94F]">
          /
        </span>
      </span>
    ));

  return (
    <div
      className={`fg-marquee-wrap overflow-hidden border-y border-[#E6DFD2] bg-[#F4EFE0] py-4 select-none ${className}`}
      aria-label="Platform capabilities overview"
    >
      <div className="fg-marquee-track">
        <div className="flex items-center">{renderSet('a')}</div>
        <div className="flex items-center" aria-hidden="true">
          {renderSet('b')}
        </div>
      </div>
    </div>
  );
};
