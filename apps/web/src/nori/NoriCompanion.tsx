'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '../components/AuthContext';
import { useShell } from '../components/ShellContext';
import { useTourOptional } from '../tours/TourContext';
import { useNori } from './NoriContext';
import { NoriFigure, type NoriMood } from './NoriFigure';
import {
  clampX,
  nextSpot,
  NORI_HEIGHT,
  NORI_TIPS,
  NORI_WIDTH,
  travelTime,
  type Spot,
} from '@daynori/domain';

const NAP_AFTER_MS = 90_000;

/**
 * Nori wanders the screen, and a tap opens the chat. It is decoration on top of the
 * permanent "Tell Nori" button, so it is hidden from assistive technology and the tab order,
 * and stands still when the person prefers reduced motion.
 */
export function NoriCompanion() {
  const { preferences } = useAuth();
  const { activeModal, isMobileDrawerOpen } = useShell();
  const nori = useNori();
  const tour = useTourOptional();
  const pathname = usePathname();
  const element = useRef<HTMLButtonElement>(null);
  const spot = useRef<Spot>({ x: 0, y: 0 });
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);
  const lastTouch = useRef(Date.now());
  const tipIndex = useRef(0);
  const [mood, setMood] = useState<NoriMood>('idle');
  const [facing, setFacing] = useState<1 | -1>(1);
  const [tip, setTip] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);

  const choice = preferences?.noriCompanion;
  const busy = activeModal !== null || isMobileDrawerOpen || Boolean(tour?.isPresenting) || typing;
  const shown = choice?.enabled !== false && !busy;

  const place = useCallback((next: Spot, duration: number) => {
    const node = element.current;
    spot.current = next;
    if (!node) return;
    node.style.transitionDuration = `${duration}ms`;
    node.style.transform = `translate(${next.x}px, ${-next.y}px)`;
  }, []);

  // Step aside while someone types: on a phone the keyboard leaves no room to share.
  useEffect(() => {
    const isField = (target: EventTarget | null) =>
      target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable]');
    const start = (event: FocusEvent) => isField(event.target) && setTyping(true);
    const stop = (event: FocusEvent) => !isField(event.relatedTarget) && setTyping(false);
    document.addEventListener('focusin', start);
    document.addEventListener('focusout', stop);
    return () => {
      document.removeEventListener('focusin', start);
      document.removeEventListener('focusout', stop);
    };
  }, []);

  useEffect(() => {
    if (!shown) return;
    const still =
      choice?.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    place({ x: clampX(window.innerWidth, window.innerWidth), y: 0 }, 0);
    setMood('idle');
    setTip(null);
    if (still) return;

    let timer: ReturnType<typeof setTimeout>;
    const later = (step: () => void, ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(step, ms);
    };
    const settle = () => {
      setMood('idle');
      later(act, 3500 + Math.random() * 5000);
    };
    const travel = (to: Spot) => {
      const from = spot.current;
      const ms = travelTime(from, to);
      setFacing(to.x < from.x ? -1 : 1);
      setMood(from.y === to.y ? 'walk' : 'happy');
      place(to, ms);
      later(settle, ms);
    };
    const act = () => {
      if (document.hidden || drag.current) return later(act, 4000);
      setTip(null);
      if (Date.now() - lastTouch.current > NAP_AFTER_MS && spot.current.y === 0) {
        setMood('sleep');
        return later(act, 12_000);
      }
      if (Math.random() < 0.16) {
        setMood('wave');
        setTip(NORI_TIPS[tipIndex.current++ % NORI_TIPS.length]!);
        return later(settle, 6000);
      }
      const node = element.current;
      if (!node) return;
      const floor = node.getBoundingClientRect().bottom + spot.current.y;
      const ledges = [...document.querySelectorAll('main .dn-surface, main .dn-ledge')].map((el) =>
        el.getBoundingClientRect()
      );
      travel(nextSpot(spot.current, { width: window.innerWidth, floor, ceiling: 64 }, ledges));
    };
    // The card Nori stood on has moved, so drop back to the floor.
    const fall = () => {
      lastTouch.current = Date.now();
      setTip(null);
      if (spot.current.y > 0 && !drag.current) travel({ x: spot.current.x, y: 0 });
    };
    const wake = () => {
      lastTouch.current = Date.now();
    };
    const resize = () => place({ x: clampX(spot.current.x, window.innerWidth), y: 0 }, 0);
    window.addEventListener('scroll', fall, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('resize', resize);
    later(act, 2500);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', fall);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('resize', resize);
    };
  }, [shown, pathname, choice?.reducedMotion, place]);

  if (!shown) return null;

  return (
    <button
      ref={element}
      type="button"
      className="nori-companion"
      data-testid="nori-companion"
      aria-hidden="true"
      tabIndex={-1}
      style={{ width: NORI_WIDTH, height: NORI_HEIGHT }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          dx: event.clientX - spot.current.x,
          dy: event.clientY + spot.current.y,
          moved: false,
        };
      }}
      onPointerMove={(event) => {
        const held = drag.current;
        if (!held) return;
        const next = {
          x: clampX(event.clientX - held.dx, window.innerWidth),
          y: Math.max(0, held.dy - event.clientY),
        };
        if (!held.moved && Math.hypot(next.x - spot.current.x, next.y - spot.current.y) < 6) return;
        held.moved = true;
        setTip(null);
        setMood('held');
        place(next, 0);
      }}
      onPointerCancel={() => {
        drag.current = null;
        place({ x: spot.current.x, y: 0 }, 720);
        setMood('idle');
      }}
      onPointerUp={() => {
        const held = drag.current;
        drag.current = null;
        if (!held?.moved) {
          nori.open();
          return;
        }
        place({ x: spot.current.x, y: 0 }, 720);
        setMood('happy');
      }}
    >
      {tip && (
        <span
          className="nori-tip"
          data-side={
            spot.current.x > (typeof window === 'undefined' ? 0 : window.innerWidth) / 2
              ? 'end'
              : 'start'
          }
        >
          {tip}
        </span>
      )}
      <span className="nori-facing" style={{ transform: `scaleX(${facing})` }}>
        <NoriFigure mood={mood} size={NORI_WIDTH} />
      </span>
    </button>
  );
}
