import React from 'react';
import { CritterInfo, PatternToken } from '../game/types';

export const StarseedLogo: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 460 112"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Starseed Valley"
  >
    {/* Sprouting Star Emblem */}
    <g transform="translate(8, 12)">
      <circle cx="44" cy="44" r="42" fill="#0F2E24" stroke="#FBBF24" strokeWidth="4" />
      <path
        d="M44 13L51.5 31.5L71 33.5L56 46.5L60.5 66L44 55.5L27.5 66L32 46.5L17 33.5L36.5 31.5L44 13Z"
        fill="#FBBF24"
        stroke="#78350F"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Little sprout leaf */}
      <path
        d="M44 13C44 5 55 1 62 6C56 13 48 15 44 13Z"
        fill="#4ADE80"
        stroke="#14532D"
        strokeWidth="2"
      />
      <circle cx="38" cy="42" r="2.5" fill="#1E293B" />
      <circle cx="50" cy="42" r="2.5" fill="#1E293B" />
      <path
        d="M41 47C42.5 49 45.5 49 47 47"
        stroke="#1E293B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </g>

    {/* Storybook Typography Lockup */}
    <text
      x="110"
      y="56"
      fill="#FFFDF7"
      fontFamily="Outfit, sans-serif"
      fontWeight="800"
      fontSize="44"
      letterSpacing="-0.02em"
    >
      Starseed
    </text>
    <text
      x="112"
      y="92"
      fill="#FCD34D"
      fontFamily="Outfit, sans-serif"
      fontWeight="700"
      fontSize="28"
      letterSpacing="0.06em"
    >
      VALLEY
    </text>
  </svg>
);

export const CritterPortrait: React.FC<{ critter: CritterInfo; size?: number }> = ({
  critter,
  size = 84,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label={critter.name}
  >
    <circle cx="50" cy="50" r="46" fill={critter.accentColor} stroke={critter.color} strokeWidth="4" />
    {/* Ears */}
    <circle cx="29" cy="30" r="12" fill={critter.color} />
    <circle cx="71" cy="30" r="12" fill={critter.color} />
    {/* Head */}
    <circle cx="50" cy="54" r="27" fill={critter.color} />
    {/* Face muzzle */}
    <ellipse cx="50" cy="61" rx="18" ry="14" fill={critter.accentColor} />
    {/* Eyes */}
    <circle cx="40" cy="50" r="4.2" fill="#0F172A" />
    <circle cx="60" cy="50" r="4.2" fill="#0F172A" />
    <circle cx="38.5" cy="48.5" r="1.5" fill="#FFFFFF" />
    <circle cx="58.5" cy="48.5" r="1.5" fill="#FFFFFF" />
    {/* Cute smile & nose */}
    <ellipse cx="50" cy="57" rx="4" ry="2.6" fill="#0F172A" />
    <path
      d="M44 63C46 66 54 66 56 63"
      stroke="#0F172A"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    {/* Rosy cheeks */}
    <circle cx="32" cy="58" r="4.2" fill="#FB7185" fillOpacity="0.45" />
    <circle cx="68" cy="58" r="4.2" fill="#FB7185" fillOpacity="0.45" />
  </svg>
);

export const PatternShapeSvg: React.FC<{ token: PatternToken; size?: number }> = ({
  token,
  size = 44,
}) => {
  const stroke = '#0F172A';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label={token.label}
    >
      {token.shape === 'circle' && (
        <circle cx="24" cy="24" r="17" fill={token.color} stroke={stroke} strokeWidth="2.5" />
      )}
      {token.shape === 'triangle' && (
        <path
          d="M24 7L42 39H6L24 7Z"
          fill={token.color}
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
      {token.shape === 'star' && (
        <path
          d="M24 5L29.2 16.8L42 18.2L32.4 26.8L35 39.5L24 33L13 39.5L15.6 26.8L6 18.2L18.8 16.8L24 5Z"
          fill={token.color}
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
      {token.shape === 'diamond' && (
        <path
          d="M24 5L42 24L24 43L6 24L24 5Z"
          fill={token.color}
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
      {token.shape === 'hexagon' && (
        <path
          d="M24 5L40 14.5V33.5L24 43L8 33.5V14.5L24 5Z"
          fill={token.color}
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};
