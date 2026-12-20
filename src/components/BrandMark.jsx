import React from 'react';

export default function BrandMark({ className = 'w-8 h-8' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="16" fill="#171717" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="#FFFFFF"
        strokeOpacity="0.16"
        strokeWidth="2"
      />
      <path
        d="M14 25V16C14 14.8954 14.8954 14 16 14H25"
        stroke="#DC2626"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M50 39V48C50 49.1046 49.1046 50 48 50H39"
        stroke="#DC2626"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <rect x="22" y="22" width="20" height="20" rx="5" fill="#FFFFFF" />
      <circle cx="45" cy="19" r="3.5" fill="#DC2626" />
    </svg>
  );
}
