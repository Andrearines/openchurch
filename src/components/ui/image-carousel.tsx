'use client';

import { ChevronLeft, ChevronRight, ImageOff, Pause, Play } from 'lucide-react';
import { AnimatePresence, motion, type Variants, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IconButton } from './icon-button';

export interface CarouselImage {
  id: string;
  url: string;
  alt: string;
  caption?: string;
}

type Direction = 'next' | 'prev';

interface ImageCarouselProps {
  images: readonly CarouselImage[];
  label: string;
  className?: string;
}

const AUTO_PLAY_INTERVAL_MS = 5000;

function frameClassName(className: string): string {
  return `min-w-0 overflow-hidden rounded-md border border-[#3A424B] bg-[#2A3037] ${className}`.trim();
}

/**
 * Carrusel accesible sin dependencia nueva.
 *
 * - Sin imágenes: placeholder honesto sin controles.
 * - Una imagen: estática, sin controles innecesarios.
 * - Varias: botones anterior/siguiente, indicadores, posición textual ("X de N"),
 *   navegación por teclado solo con foco dentro, autoplay pausable solo sin reduced motion,
 *   y AnimatePresence direccional solo con transform/opacity.
 */
export function ImageCarousel({ images, label, className = '' }: ImageCarouselProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const imagesCount = images.length;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState<Direction>('next');
  const [userPaused, setUserPaused] = useState(false);
  const [interactionPaused, setInteractionPaused] = useState(false);
  const [announcement, setAnnouncement] = useState(`Diapositiva ${currentIndex + 1} de ${imagesCount}`);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const manualChangeRef = useRef(false);

  if (currentIndex >= imagesCount && imagesCount > 0) {
    setCurrentIndex(imagesCount - 1);
  }

  const eligibleForAutoplay = imagesCount > 1 && !reduceMotion;
  const isPlaying = eligibleForAutoplay && !userPaused && !interactionPaused;

  const moveTo = useCallback(
    (nextIndex: number, nextDirection: Direction) => {
      setDirection(nextDirection);
      setCurrentIndex(nextIndex);
    },
    [],
  );

  const goNext = useCallback(() => {
    manualChangeRef.current = true;
    moveTo((currentIndex + 1) % imagesCount, 'next');
  }, [currentIndex, imagesCount, moveTo]);

  const goPrev = useCallback(() => {
    manualChangeRef.current = true;
    moveTo((currentIndex - 1 + imagesCount) % imagesCount, 'prev');
  }, [currentIndex, imagesCount, moveTo]);

  useEffect(() => {
    if (manualChangeRef.current) {
      setAnnouncement(`Diapositiva ${currentIndex + 1} de ${imagesCount}`);
      manualChangeRef.current = false;
    }
  }, [currentIndex, imagesCount]);

  useEffect(() => {
    if (!isPlaying) {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return undefined;
    }
    intervalRef.current = setInterval(
      () => moveTo((currentIndex + 1) % imagesCount, 'next'),
      AUTO_PLAY_INTERVAL_MS,
    );
    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isPlaying, currentIndex, imagesCount, moveTo]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      }
    },
    [goNext, goPrev],
  );

  const handleMouseEnter = useCallback(() => setInteractionPaused(true), []);
  const handleMouseLeave = useCallback(() => setInteractionPaused(false), []);
  const handleFocusIn = useCallback(() => setInteractionPaused(true), []);
  const handleFocusOut = useCallback(() => setInteractionPaused(false), []);

  if (imagesCount === 0) {
    return (
      <figure className={frameClassName(className)} aria-label={label}>
        <div className="flex min-h-40 min-w-0 flex-col items-center justify-center gap-gutter-sm p-gutter-lg text-center">
          <ImageOff aria-hidden="true" size={28} className="shrink-0 text-[#AAB4BF]" />
          <span className="min-w-0 break-words text-body-md text-[#F2F5F8]">{label}</span>
          <span className="min-w-0 break-words text-body-sm text-[#AAB4BF]">
            Sin imágenes todavía
          </span>
        </div>
      </figure>
    );
  }

  if (imagesCount === 1) {
    const image = images[0];
    return (
      <figure className={frameClassName(className)} aria-label={label}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.url} alt={image.alt} className="block h-full w-full min-w-0 object-cover" />
      </figure>
    );
  }

  const activeImage = images[Math.min(currentIndex, imagesCount - 1)];

  const slideVariants: Variants = {
    enter: (custom: Direction) => ({
      opacity: [0, 1],
      ...(reduceMotion ? {} : { x: custom === 'next' ? 20 : -20 }),
      transition: { duration: reduceMotion ? 0 : 0.3, ease: 'easeOut' },
    }),
    center: {
      opacity: 1,
      ...(reduceMotion ? {} : { x: 0 }),
      transition: { duration: reduceMotion ? 0 : 0.3 },
    },
    exit: (custom: Direction) => ({
      opacity: 0,
      ...(reduceMotion ? {} : { x: custom === 'next' ? -20 : 20 }),
      transition: { duration: reduceMotion ? 0 : 0.3, ease: 'easeIn' },
    }),
  };

  return (
    <figure className={`${frameClassName(className)} relative`}>
      <section
        aria-roledescription="carrusel"
        aria-label={label}
        className="relative min-w-0 h-full"
        onKeyDown={handleKeyDown}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocusIn}
        onBlur={handleFocusOut}
      >
        <div className="absolute inset-0 min-w-0">
          <AnimatePresence initial={false} mode="wait" custom={direction}>
            <motion.div
              key={activeImage.id}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="absolute inset-0 min-w-0 flex flex-col items-center justify-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeImage.url}
                alt={activeImage.alt}
                className="block h-full w-full min-w-0 object-cover"
              />
              {activeImage.caption ? (
                <p className="mt-gutter-sm min-w-0 break-words text-center text-body-sm text-ink-2">
                  {activeImage.caption}
                </p>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>

        <IconButton
          label="Diapositiva anterior"
          onClick={goPrev}
          className="absolute left-gutter-xs top-1/2 -translate-y-1/2 z-10 bg-[#2A3037]/80"
        >
          <ChevronLeft size={20} strokeWidth={1.6} />
        </IconButton>
        <IconButton
          label="Siguiente diapositiva"
          onClick={goNext}
          className="absolute right-gutter-xs top-1/2 -translate-y-1/2 z-10 bg-[#2A3037]/80"
        >
          <ChevronRight size={20} strokeWidth={1.6} />
        </IconButton>

        <div className="absolute left-0 bottom-0 right-0 p-gutter-md z-10 bg-[#2A3037]/80">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-sm">
            <p className="min-w-0 text-body-sm text-ink-2">
              {currentIndex + 1} de {imagesCount}
            </p>
            <div className="flex min-w-0 items-center gap-gutter-xs">
              {images.map((_image, index) => {
                const active = index === currentIndex;
                return (
                  <button
                    key={index}
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    aria-label={`Ir a la diapositiva ${index + 1}`}
                    onClick={() => {
                      manualChangeRef.current = true;
                      moveTo(index, index > currentIndex ? 'next' : 'prev');
                    }}
                    className={`min-h-11 min-w-11 shrink-0 rounded-full border border-line bg-surface-2 ${active
                      ? 'bg-primary text-on-primary'
                      : 'text-ink-2 hover:border-primary hover:text-ink'
                    } transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
                  >
                    <span className="sr-only">{index + 1}</span>
                  </button>
                );
              })}
            </div>
            {eligibleForAutoplay && (
              <IconButton
                label={userPaused ? 'Reproducir carrusel' : 'Pausar carrusel'}
                onClick={() => setUserPaused((previous) => !previous)}
                className="shrink-0"
              >
                {userPaused ? <Play size={20} strokeWidth={1.6} /> : <Pause size={20} strokeWidth={1.6} />}
              </IconButton>
            )}
          </div>
        </div>

        <span className="sr-only" role="status" aria-live="polite">
          {announcement}
        </span>
      </section>
    </figure>
  );
}
