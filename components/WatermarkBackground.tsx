"use client";

import React from "react";

export function WatermarkBackground() {
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden print:hidden"
      aria-hidden="true"
    >
      <img
        src="/bg-watermark.png"
        alt=""
        draggable={false}
        className="w-[50vw] max-w-[230px] md:w-[460px] lg:w-[540px] md:max-w-none aspect-square object-contain opacity-[0.075] dark:opacity-[0.055] select-none"
      />
    </div>
  );
}
