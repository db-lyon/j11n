import React from "react";
import type { Example } from "./explain.ts";

export function Illustration({ example }: { example: Example }) {
  return (
    <svg
      viewBox="0 0 190 160"
      aria-hidden="true"
      fill="none"
      stroke="#282450"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <circle cx="96" cy="80" r="72" stroke="none" fill="#dbd7ff" />
      <path
        d="M23 22q0 12 10 12-10 0-10 12 0-12-10-12 10 0 10-12ZM162 94q0 14 12 14-12 0-12 14 0-14-12-14 12 0 12-14Z"
        fill="#ffdb71"
        strokeWidth="2"
      />
      {example === "upload" ? (
        <>
          <g transform="rotate(-10 87 85)">
            <rect x="36" y="37" width="105" height="99" rx="8" fill="#282450" />
            <rect x="33" y="32" width="105" height="99" rx="8" fill="white" />
            <rect x="43" y="42" width="85" height="70" rx="3" fill="#a7e4ff" />
            <circle cx="69" cy="63" r="11" fill="#ffda61" strokeWidth="2" />
            <path d="m43 96 19-12 12 5 28-27 26 29v21H43Z" fill="#8172f8" />
            <path d="m43 96 19-12 41 28H43Z" fill="#55d4ac" />
          </g>
          <circle cx="134" cy="43" r="26" fill="#282450" />
          <circle cx="132" cy="40" r="26" fill="#ff907c" />
          <path d="M132 52V28m-10 10 10-10 10 10" strokeWidth="5" />
        </>
      ) : example === "login" ? (
        <>
          <g transform="rotate(-8 93 90)">
            <rect x="36" y="56" width="112" height="73" rx="9" fill="#282450" />
            <rect x="33" y="51" width="112" height="73" rx="9" fill="white" />
            <path d="m36 119 53-43 53 43" fill="#c8c1ff" />
            <path d="m36 56 47 37q6 5 12 0l47-37" fill="#9485ff" />
          </g>
          <circle cx="128" cy="46" r="29" fill="#ffda61" />
          <path d="M128 29v18l13 6" strokeWidth="5" />
        </>
      ) : (
        <>
          <path
            d="M46 32h81q11 0 11 11v40q0 11-11 11H69l-22 17V94q-12 0-12-11V43q0-11 11-11Z"
            fill="white"
          />
          <path d="M54 52h62M54 67h34" stroke="#5544db" strokeWidth="6" />
          <path
            d="M83 78h60q10 0 10 10v25q0 10-10 10v14l-18-14H83q-10 0-10-10V88q0-10 10-10Z"
            fill="#ffda61"
          />
          <path d="m99 93-8 8 8 8m28-16 8 8-8 8m-10-20-8 24" />
        </>
      )}
    </svg>
  );
}
