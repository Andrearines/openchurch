'use client';

import * as motion from 'motion/react-client';
import { useEffect, useRef, type ReactNode } from 'react';

const STEP_DISTANCE = 24;

type DirectionalVariant = (direction: number) => { opacity: number; x: number };

interface StepVariants {
  [key: string]: DirectionalVariant | { opacity: number; x: number };
  enter: DirectionalVariant;
  center: { opacity: number; x: number };
  exit: DirectionalVariant;
}

export function stepVariants(reduceMotion: boolean): StepVariants {
  const distance = reduceMotion ? 0 : STEP_DISTANCE;
  return {
    enter: (direction) => ({ opacity: 0, x: direction > 0 ? distance : -distance }),
    center: { opacity: 1, x: 0 },
    exit: (direction) => ({ opacity: 0, x: direction > 0 ? -distance : distance }),
  };
}

interface WizardStepPanelProps {
  headingId: string;
  label: string;
  direction: number;
  reduceMotion: boolean;
  onShow: (headingId: string) => void;
  children: ReactNode;
}

export function WizardStepPanel({
  headingId,
  label,
  direction,
  reduceMotion,
  onShow,
  children,
}: WizardStepPanelProps) {
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    onShow(headingId);
  }, [headingId, onShow]);

  return (
    <motion.section
      aria-label={label}
      custom={direction}
      variants={stepVariants(reduceMotion)}
      initial="enter"
      animate="center"
      exit="exit"
      transition={reduceMotion ? { duration: 0 } : { duration: 0.15, ease: 'easeOut' }}
      className="flex min-w-0 flex-col gap-gutter-md"
    >
      {children}
    </motion.section>
  );
}
