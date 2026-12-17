import React from 'react';
import type { EraId, FlagPattern } from '../data/types';

interface CrestProps {
  className?: string;
}

/**
 * Bespoke multi-ring strategic astrolabe & laurel crest for the Imperia Tactical AI.
 */
export function ImperiaAiCrest({ className = 'w-6 h-6' }: CrestProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="impAiGold" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <radialGradient id="impAiCore" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#090D16" />
        </radialGradient>
      </defs>

      {/* Outer armored ring */}
      <circle cx="32" cy="32" r="29" fill="url(#impAiCore)" stroke="url(#impAiGold)" strokeWidth="2.2" />
      <circle cx="32" cy="32" r="24.5" stroke="#F59E0B" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 2.5" />

      {/* Cardinal compass ticks */}
      <path d="M32 3V9M32 55V61M3 32H9M55 32H61" stroke="url(#impAiGold)" strokeWidth="2" strokeLinecap="round" />

      {/* Imperial laurel arcs */}
      <path
        d="M14.5 42C11.5 36.5 11.5 27.5 15 21.5M49.5 42C52.5 36.5 52.5 27.5 49 21.5"
        stroke="#FCD34D"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      <path
        d="M16.5 44.5C19 47.5 23 49.5 27 50M47.5 44.5C45 47.5 41 49.5 37 50"
        stroke="#F59E0B"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Strategic globe meridians */}
      <circle cx="32" cy="32" r="14" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="1.4" />
      <ellipse cx="32" cy="32" rx="6.8" ry="14" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="1.1" />
      <path d="M18.5 32H45.5M20.5 25.5H43.5M20.5 38.5H43.5" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1" />

      {/* Sovereign command star */}
      <path
        d="M32 19L34.7 27.3L43.2 27.3L36.3 32.3L38.9 40.6L32 35.6L25.1 40.6L27.7 32.3L20.8 27.3L29.3 27.3L32 19Z"
        fill="url(#impAiGold)"
        stroke="#0F172A"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="31.5" r="2.3" fill="#0F172A" stroke="#FEF3C7" strokeWidth="1" />
    </svg>
  );
}

interface LeaderPortraitProps {
  name: string;
  title?: string;
  eraId?: EraId;
  flag?: FlagPattern;
  className?: string;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getInitials(name: string): string {
  const words = name
    .replace(/\b(of|the|al|el|ibn|de|von|and)\b/gi, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'IM';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

/**
 * Era-styled bespoke SVG sovereign portrait medallion with crown/laurel/uniform silhouette
 * and heraldic monogram, replacing fragile external image URLs.
 */
export function LeaderPortrait({
  name,
  title,
  eraId = 'early_modern',
  flag,
  className = 'w-16 h-16',
}: LeaderPortraitProps) {
  const seed = hashSeed(`${name}:${title ?? ''}`);
  const primary = flag?.colors?.[0] ?? '#1E293B';
  const secondary = flag?.colors?.[1] ?? '#F59E0B';
  const accent = flag?.emblemColor ?? flag?.colors?.[2] ?? '#FDE68A';
  const initials = getInitials(name);
  const gradId = `impPortBg-${seed % 100000}`;
  const metalId = `impPortMetal-${seed % 100000}`;

  const isAncient = eraId === 'ancient' || eraId === 'classical';
  const isMedieval = eraId === 'medieval';
  const isModern =
    eraId === 'ww1' ||
    eraId === 'interwar' ||
    eraId === 'ww2' ||
    eraId === 'cold_war' ||
    eraId === 'decolonization' ||
    eraId === 'modern';

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={`${name}${title ? `, ${title}` : ''}`}
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor={primary} stopOpacity="0.95" />
          <stop offset="65%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#060911" />
        </radialGradient>
        <linearGradient id={metalId} x1="10" y1="8" x2="70" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>

      {/* Outer medallion frame */}
      <rect x="3" y="3" width="74" height="74" rx="14" fill={`url(#${gradId})`} stroke={`url(#${metalId})`} strokeWidth="2.4" />
      <rect x="7" y="7" width="66" height="66" rx="10" stroke={secondary} strokeOpacity="0.32" strokeWidth="1" />

      {/* Subtle heraldic sunbeams */}
      <path
        d="M40 12V24M24 18L31 27M56 18L49 27"
        stroke={accent}
        strokeOpacity="0.22"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Sovereign bust silhouette */}
      <path
        d="M17 69C18.5 55.5 27.2 49.5 40 49.5C52.8 49.5 61.5 55.5 63 69H17Z"
        fill="#1E293B"
        stroke={`url(#${metalId})`}
        strokeWidth="1.5"
      />
      {/* Sash / Epaulettes */}
      {isModern ? (
        <>
          <path d="M22 57H31M49 57H58" stroke={`url(#${metalId})`} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M35 50L40 60L45 50" stroke={accent} strokeWidth="1.5" fill="none" />
        </>
      ) : (
        <path
          d="M25 54L40 64L55 54"
          stroke={`url(#${metalId})`}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Head medallion */}
      <circle cx="40" cy="36" r="11.5" fill="#0F172A" stroke={`url(#${metalId})`} strokeWidth="1.8" />

      {/* Era headwear / regalia */}
      {isAncient && (
        <path
          d="M27 33C27 25.5 32.5 21 40 21C47.5 21 53 25.5 53 33"
          stroke="#FDE68A"
          strokeWidth="2.2"
          strokeDasharray="3 2"
          strokeLinecap="round"
        />
      )}
      {isMedieval && (
        <path
          d="M29 26L33 19L40 23.5L47 19L51 26H29Z"
          fill={`url(#${metalId})`}
          stroke="#0F172A"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}
      {!isAncient && !isMedieval && !isModern && (
        <path
          d="M28 27C31.5 21.5 48.5 21.5 52 27L49 23.5L40 20.5L31 23.5L28 27Z"
          fill={`url(#${metalId})`}
        />
      )}
      {isModern && (
        <path
          d="M30 25.5C33 22 47 22 50 25.5H30Z"
          fill={secondary}
          fillOpacity="0.85"
          stroke={`url(#${metalId})`}
          strokeWidth="1"
        />
      )}

      {/* Monogram inside portrait core */}
      <text
        x="40"
        y="39.5"
        textAnchor="middle"
        fill="#FEF3C7"
        fontSize="9.5"
        fontWeight="700"
        fontFamily="ui-serif, Georgia, serif"
        letterSpacing="0.8"
      >
        {initials}
      </text>

      {/* Bottom nameplate ribbon */}
      <rect x="13" y="62.5" width="54" height="10.5" rx="3" fill="#090D16" stroke={`url(#${metalId})`} strokeWidth="1" />
      <text
        x="40"
        y="69.8"
        textAnchor="middle"
        fill="#FDE68A"
        fontSize="6.4"
        fontWeight="700"
        fontFamily="ui-monospace, monospace"
        letterSpacing="1.1"
      >
        {eraId.replace('_', ' ').toUpperCase().slice(0, 11)}
      </text>
    </svg>
  );
}
