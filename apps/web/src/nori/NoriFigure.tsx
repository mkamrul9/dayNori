import React, { useId } from 'react';

export type NoriMood = 'idle' | 'walk' | 'wave' | 'sleep' | 'held' | 'happy';

/**
 * Nori, the little sun who files your day: round body, blue wrap, and the bar from the
 * Daynori mark standing up on top. Movement lives in nori.css, keyed on `data-mood`.
 */
export function NoriFigure({ mood = 'idle', size = 56 }: { mood?: NoriMood; size?: number }) {
  const clip = useId();
  const asleep = mood === 'sleep';
  const smiling = mood === 'happy' || mood === 'wave' || mood === 'held';
  return (
    <svg
      className="nori-figure"
      data-mood={mood}
      viewBox="0 0 64 72"
      width={size}
      height={(size * 72) / 64}
      aria-hidden="true"
      focusable="false"
    >
      <clipPath id={clip}>
        <rect x="8" y="9" width="48" height="53" rx="24" />
      </clipPath>
      <g className="nori-legs" fill="#17489F">
        <rect className="nori-leg-a" x="19" y="58" width="10" height="11" rx="5" />
        <rect className="nori-leg-b" x="35" y="58" width="10" height="11" rx="5" />
      </g>
      <g className="nori-torso">
        <rect className="nori-arm-a" x="2" y="37" width="13" height="8" rx="4" fill="#F2A90C" />
        <rect className="nori-arm-b" x="49" y="37" width="13" height="8" rx="4" fill="#F2A90C" />
        <rect
          className="nori-sprout"
          x="28.5"
          y="1"
          width="7"
          height="12"
          rx="3.5"
          fill="#1D5BD0"
        />
        <rect x="8" y="9" width="48" height="53" rx="24" fill="#FFC93C" />
        <g clipPath={`url(#${clip})`}>
          <rect x="8" y="45" width="48" height="18" fill="#1D5BD0" />
          <ellipse cx="22" cy="17" rx="9" ry="5" fill="#FFE08A" transform="rotate(-24 22 17)" />
        </g>
        <ellipse cx="17" cy="37" rx="4" ry="2.6" fill="#FF9A76" />
        <ellipse cx="47" cy="37" rx="4" ry="2.6" fill="#FF9A76" />
        {asleep ? (
          <g stroke="#16202E" strokeWidth="2.4" strokeLinecap="round" fill="none">
            <path d="M21 31q3.5 3 7 0" />
            <path d="M36 31q3.5 3 7 0" />
          </g>
        ) : (
          <g className="nori-eyes" fill="#16202E">
            <ellipse cx="24.5" cy="30" rx="3.2" ry="4.4" />
            <ellipse cx="39.5" cy="30" rx="3.2" ry="4.4" />
            <circle cx="25.7" cy="28.4" r="1.1" fill="#fff" />
            <circle cx="40.7" cy="28.4" r="1.1" fill="#fff" />
          </g>
        )}
        {smiling ? (
          <path d="M27 36h10a5 5 0 0 1-10 0z" fill="#8A2F1B" />
        ) : (
          <path
            d="M28.5 37q3.5 3 7 0"
            stroke="#16202E"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
        )}
      </g>
    </svg>
  );
}
