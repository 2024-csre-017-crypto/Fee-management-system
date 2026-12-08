import React from 'react';

export function MonarchCrest({
  className = 'w-10 h-10',
  variant = 'maroon',
}: {
  className?: string;
  variant?: 'maroon' | 'white';
}) {
  const bgFill = variant === 'maroon' ? '#6D0F24' : '#FFFFFF';
  const strokeRing = variant === 'maroon' ? '#F5C542' : '#6D0F24';
  const gold = variant === 'maroon' ? '#F5C542' : '#B45309';

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label="Monarch Academy Crest"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="3" y="3" width="94" height="94" rx="18" fill={bgFill} stroke={strokeRing} strokeWidth="3.5" />
      <rect x="8" y="8" width="84" height="84" rx="14" fill="none" stroke={gold} strokeOpacity="0.45" strokeWidth="1.2" />

      {/* Left Laurel Branch */}
      <path
        d="M36 78 C20 68, 15 48, 22 30 C25 22, 31 17, 36 14"
        fill="none"
        stroke={gold}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <g fill={gold}>
        <ellipse cx="29" cy="72" rx="4.5" ry="2.2" transform="rotate(-30 29 72)" />
        <ellipse cx="23" cy="63" rx="4.8" ry="2.3" transform="rotate(-15 23 63)" />
        <ellipse cx="20" cy="53" rx="4.8" ry="2.3" transform="rotate(5 20 53)" />
        <ellipse cx="20" cy="43" rx="4.8" ry="2.3" transform="rotate(22 20 43)" />
        <ellipse cx="23" cy="33" rx="4.6" ry="2.2" transform="rotate(38 23 33)" />
        <ellipse cx="28" cy="24" rx="4.4" ry="2.1" transform="rotate(52 28 24)" />
        <ellipse cx="34" cy="17" rx="4" ry="2" transform="rotate(64 34 17)" />
      </g>

      {/* Right Laurel Branch */}
      <path
        d="M64 78 C80 68, 85 48, 78 30 C75 22, 69 17, 64 14"
        fill="none"
        stroke={gold}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <g fill={gold}>
        <ellipse cx="71" cy="72" rx="4.5" ry="2.2" transform="rotate(30 71 72)" />
        <ellipse cx="77" cy="63" rx="4.8" ry="2.3" transform="rotate(15 77 63)" />
        <ellipse cx="80" cy="53" rx="4.8" ry="2.3" transform="rotate(-5 80 53)" />
        <ellipse cx="80" cy="43" rx="4.8" ry="2.3" transform="rotate(-22 80 43)" />
        <ellipse cx="77" cy="33" rx="4.6" ry="2.2" transform="rotate(-38 77 33)" />
        <ellipse cx="72" cy="24" rx="4.4" ry="2.1" transform="rotate(-52 72 24)" />
        <ellipse cx="66" cy="17" rx="4" ry="2" transform="rotate(-64 66 17)" />
      </g>

      {/* 3-Point Monarch Crown */}
      <path
        d="M31 54 L27 34 L41 44 L50 29 L59 44 L73 34 L69 54 Z"
        fill={gold}
        stroke={gold}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="31" y="57" width="38" height="4.5" rx="2" fill={gold} />

      {/* Monarch Butterfly Emblem */}
      <g transform="translate(50 76)">
        <path d="M0 -3 C-7 -9, -11 -4, -6 2 C-9 5, -5 9, 0 4 Z" fill={gold} />
        <path d="M0 -3 C7 -9, 11 -4, 6 2 C9 5, 5 9, 0 4 Z" fill={gold} />
        <line x1="0" y1="-5" x2="0" y2="5" stroke={bgFill} strokeWidth="1.3" />
      </g>
    </svg>
  );
}
