"use client";

import React, { useState } from "react";

interface DishThumbProps {
  src?: string;
  alt: string;
  className?: string;
}

export function DishThumb({ src, alt, className = "" }: DishThumbProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-[#EFE8DC] ${className}`}
    />
  );
}
