"use client";

import { useEffect } from "react";

let lockCount = 0;
let lockedScrollY = 0;
let prevHtmlOverflow = "";
let prevHtmlOverscroll = "";
let prevBodyOverflow = "";
let prevBodyPosition = "";
let prevBodyTop = "";
let prevBodyLeft = "";
let prevBodyRight = "";
let prevBodyWidth = "";

/**
 * Hard-locks the background page while any modal/drawer is open by fixing
 * <body> at its current scroll offset and restoring window.scrollY on close.
 * Prevents wheel/touch overscroll bleed on mobile browsers (iOS/Android/Brave)
 * and desktop alike.
 */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    if (lockCount === 0) {
      lockedScrollY = window.scrollY;
      prevHtmlOverflow = document.documentElement.style.overflow;
      prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
      prevBodyOverflow = document.body.style.overflow;
      prevBodyPosition = document.body.style.position;
      prevBodyTop = document.body.style.top;
      prevBodyLeft = document.body.style.left;
      prevBodyRight = document.body.style.right;
      prevBodyWidth = document.body.style.width;

      document.documentElement.style.overflow = "hidden";
      document.documentElement.style.overscrollBehavior = "none";
      document.body.style.overflow = "hidden";
      document.body.style.position = "fixed";
      document.body.style.top = `-${lockedScrollY}px`;
      document.body.style.left = "0";
      document.body.style.right = "0";
      document.body.style.width = "100%";
    }
    lockCount += 1;
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
        document.body.style.overflow = prevBodyOverflow;
        document.body.style.position = prevBodyPosition;
        document.body.style.top = prevBodyTop;
        document.body.style.left = prevBodyLeft;
        document.body.style.right = prevBodyRight;
        document.body.style.width = prevBodyWidth;
        window.scrollTo(0, lockedScrollY);
      }
    };
  }, [locked]);
}
