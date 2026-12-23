"use client";

import React from "react";

// Deterministic gentle snowflakes (no hydration mismatch)
const SNOWFLAKES = [
  { left: "4%", size: 5, duration: 18, delay: -2, opacity: 0.35 },
  { left: "11%", size: 4, duration: 23, delay: -9, opacity: 0.28 },
  { left: "18%", size: 6, duration: 20, delay: -5, opacity: 0.32 },
  { left: "26%", size: 4, duration: 26, delay: -14, opacity: 0.25 },
  { left: "34%", size: 5, duration: 19, delay: -7, opacity: 0.34 },
  { left: "42%", size: 3.5, duration: 24, delay: -16, opacity: 0.26 },
  { left: "51%", size: 6, duration: 21, delay: -3, opacity: 0.32 },
  { left: "59%", size: 4, duration: 25, delay: -11, opacity: 0.27 },
  { left: "67%", size: 5, duration: 17, delay: -6, opacity: 0.35 },
  { left: "75%", size: 4, duration: 22, delay: -13, opacity: 0.28 },
  { left: "83%", size: 6, duration: 20, delay: -4, opacity: 0.31 },
  { left: "91%", size: 4.5, duration: 24, delay: -10, opacity: 0.3 },
  { left: "96%", size: 3.5, duration: 19, delay: -15, opacity: 0.24 },
];

const FAIRY_LIGHTS = [
  { left: "6%", color: "#E5C17B", duration: "3.4s", delay: "0s" },
  { left: "16%", color: "#F6E2B3", duration: "4.1s", delay: "0.8s" },
  { left: "27%", color: "#C95B6B", duration: "3.8s", delay: "1.4s" },
  { left: "38%", color: "#E5C17B", duration: "4.4s", delay: "0.3s" },
  { left: "50%", color: "#F6E2B3", duration: "3.2s", delay: "1.1s" },
  { left: "62%", color: "#E5C17B", duration: "4.0s", delay: "0.6s" },
  { left: "73%", color: "#C95B6B", duration: "3.6s", delay: "1.7s" },
  { left: "84%", color: "#F6E2B3", duration: "4.3s", delay: "0.4s" },
  { left: "94%", color: "#E5C17B", duration: "3.5s", delay: "1.2s" },
];

/**
 * Razor-thin festive garland & warm fairy-light dots at the top edge of the header.
 */
export function FestiveHeaderGarland() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-[3px] w-full overflow-visible bg-gradient-to-r from-[#1B3A2D] via-[#B88A38] to-[#7C2332]"
    >
      {FAIRY_LIGHTS.map((light, idx) => (
        <span
          key={idx}
          className="kerst-twinkle absolute top-[1px] h-[5px] w-[5px] -translate-x-1/2 rounded-full"
          style={{
            left: light.left,
            backgroundColor: light.color,
            boxShadow: `0 0 6px 1px ${light.color}`,
            animationDuration: light.duration,
            animationDelay: light.delay,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Whisper-soft botanical pine/holly corner watermarks + optional gentle snowfall.
 */
export function FestiveBackdrop({ snowEnabled }: { snowEnabled: boolean }) {
  return (
    <>
      {/* Subtle botanical pine & holly corner watermarks (like a printed menu card) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      >
        <svg
          viewBox="0 0 220 220"
          fill="none"
          className="absolute -left-8 top-14 h-52 w-52 text-[#1B3A2D] opacity-[0.055]"
        >
          <path
            d="M12 18C55 48 92 92 142 152"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M42 42C72 34 94 26 116 14M60 62C46 86 34 108 24 134M84 88C116 78 140 70 168 58M104 112C88 140 76 164 68 192M124 134C152 126 176 120 202 114"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="56" cy="54" r="5" fill="#7C2332" />
          <circle cx="67" cy="48" r="4.5" fill="#7C2332" />
          <circle cx="64" cy="60" r="4" fill="#7C2332" />
          <circle cx="116" cy="124" r="4.5" fill="#B88A38" />
        </svg>

        <svg
          viewBox="0 0 220 220"
          fill="none"
          className="absolute -right-8 top-14 h-52 w-52 -scale-x-100 text-[#1B3A2D] opacity-[0.055]"
        >
          <path
            d="M12 18C55 48 92 92 142 152"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M42 42C72 34 94 26 116 14M60 62C46 86 34 108 24 134M84 88C116 78 140 70 168 58M104 112C88 140 76 164 68 192M124 134C152 126 176 120 202 114"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="56" cy="54" r="5" fill="#7C2332" />
          <circle cx="67" cy="48" r="4.5" fill="#7C2332" />
          <circle cx="64" cy="60" r="4" fill="#7C2332" />
          <circle cx="116" cy="124" r="4.5" fill="#B88A38" />
        </svg>
      </div>

      {/* Gentle slow snowfall overlay */}
      {snowEnabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none"
        >
          {SNOWFLAKES.map((f, idx) => (
            <span
              key={idx}
              className="kerst-snowflake absolute top-0 rounded-full"
              style={{
                left: f.left,
                width: `${f.size}px`,
                height: `${f.size}px`,
                backgroundColor: idx % 3 === 0 ? "#E5C17B" : "#D6CCBC",
                opacity: f.opacity,
                animationDuration: `${f.duration}s`,
                animationDelay: `${f.delay}s`,
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
