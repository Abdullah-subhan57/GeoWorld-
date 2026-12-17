import React from 'react';
import type { FlagPattern } from '../data/types';

interface FlagBadgeProps {
  flag: FlagPattern;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  title?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-8 h-5',
  md: 'w-12 h-8',
  lg: 'w-16 h-11',
};

export const FlagBadge: React.FC<FlagBadgeProps> = ({ flag, size = 'md', className, title }) => {
  const sizeClass = className ?? SIZE_CLASSES[size];
  const [c1 = '#1e293b', c2 = '#f8fafc', c3 = '#0f172a', c4 = '#111827'] = flag.colors;

  const renderEmblem = (cx: number, cy: number, color: string) => {
    switch (flag.emblem) {
      case 'crescent':
        return (
          <g fill={color}>
            <circle cx={cx} cy={cy} r={6} />
            <circle cx={cx + 2.2} cy={cy} r={4.8} fill={c1 === color ? c2 : c1} />
            <polygon points={`${cx + 5},${cy - 2} ${cx + 6.2},${cy + 1.5} ${cx + 3},${cy - 0.5} ${cx + 7},${cy - 0.5} ${cx + 3.8},${cy + 1.5}`} />
          </g>
        );
      case 'sun':
        return (
          <g fill={color}>
            <circle cx={cx} cy={cy} r={4.5} />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line
                key={deg}
                x1={cx}
                y1={cy}
                x2={cx + Math.cos((deg * Math.PI) / 180) * 8}
                y2={cy + Math.sin((deg * Math.PI) / 180) * 8}
                stroke={color}
                strokeWidth="1.2"
              />
            ))}
          </g>
        );
      case 'star':
        return (
          <polygon
            fill={color}
            points={`${cx},${cy - 7} ${cx + 2},${cy - 2} ${cx + 7},${cy} ${cx + 2},${cy + 2} ${cx},${cy + 7} ${cx - 2},${cy + 2} ${cx - 7},${cy} ${cx - 2},${cy - 2}`}
          />
        );
      case 'wheel':
        return (
          <g stroke={color} strokeWidth="1.3" fill="none">
            <circle cx={cx} cy={cy} r={4.5} />
            <circle cx={cx} cy={cy} r={1.2} fill={color} />
            <line x1={cx - 4.5} y1={cy} x2={cx + 4.5} y2={cy} />
            <line x1={cx} y1={cy - 4.5} x2={cx} y2={cy + 4.5} />
          </g>
        );
      case 'eagle':
        return (
          <path
            d={`M${cx - 7},${cy - 2} L${cx - 2},${cy - 5} L${cx},${cy - 7} L${cx + 2},${cy - 5} L${cx + 7},${cy - 2} L${cx + 3},${cy + 2} L${cx + 4},${cy + 6} L${cx},${cy + 4} L${cx - 4},${cy + 6} L${cx - 3},${cy + 2} Z`}
            fill={color}
          />
        );
      case 'lotus':
        return (
          <path
            d={`M${cx},${cy - 7} C${cx + 4},${cy - 2} ${cx + 6},${cy + 4} ${cx},${cy + 6} C${cx - 6},${cy + 4} ${cx - 4},${cy - 2} ${cx},${cy - 7} Z M${cx - 6},${cy + 2} C${cx - 2},${cy} ${cx - 2},${cy + 5} ${cx},${cy + 6} M${cx + 6},${cy + 2} C${cx + 2},${cy} ${cx + 2},${cy + 5} ${cx},${cy + 6}`}
            fill={color}
          />
        );
      case 'owl':
        return (
          <g fill={color}>
            <ellipse cx={cx} cy={cy} rx={4.2} ry={5.5} />
            <circle cx={cx - 1.5} cy={cy - 2} r={1.1} fill={c1} />
            <circle cx={cx + 1.5} cy={cy - 2} r={1.1} fill={c1} />
          </g>
        );
      case 'anchor':
        return (
          <g stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round">
            <line x1={cx} y1={cy - 5} x2={cx} y2={cy + 5} />
            <line x1={cx - 3.5} y1={cy - 2.5} x2={cx + 3.5} y2={cy - 2.5} />
            <path d={`M${cx - 5},${cy + 2} Q${cx},${cy + 7} ${cx + 5},${cy + 2}`} />
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <svg
      viewBox="0 0 48 32"
      className={`${sizeClass} rounded-sm shadow-sm ring-1 ring-white/15 shrink-0`}
      role="img"
      aria-label={title ?? 'National banner'}
    >
      {flag.type === 'horizontal_tri' && (
        <>
          <rect width="48" height="10.7" y="0" fill={c1} />
          <rect width="48" height="10.7" y="10.65" fill={c2} />
          <rect width="48" height="10.7" y="21.3" fill={c3} />
          {flag.emblem && renderEmblem(24, 16, flag.emblemColor ?? '#ffffff')}
        </>
      )}
      {flag.type === 'vertical_tri' && (
        <>
          <rect width="16" height="32" x="0" fill={c1} />
          <rect width="16" height="32" x="16" fill={c2} />
          <rect width="16" height="32" x="32" fill={c3} />
        </>
      )}
      {flag.type === 'horizontal_bi' && (
        <>
          <rect width="48" height="16" y="0" fill={c1} />
          <rect width="48" height="16" y="16" fill={c2} />
          {flag.emblem && renderEmblem(24, 16, flag.emblemColor ?? '#ffffff')}
        </>
      )}
      {flag.type === 'disc' && (
        <>
          <rect width="48" height="32" fill={c1} />
          <circle cx="24" cy="16" r="8" fill={c2} />
        </>
      )}
      {flag.type === 'cross' && (
        <>
          <rect width="48" height="32" fill={c1} />
          <path d="M0,0 L48,32 M48,0 L0,32" stroke={c2} strokeWidth="5" />
          <path d="M0,0 L48,32 M48,0 L0,32" stroke={c3} strokeWidth="2.2" />
          <rect x="20" y="0" width="8" height="32" fill={c2} />
          <rect x="0" y="12" width="48" height="8" fill={c2} />
          <rect x="21.5" y="0" width="5" height="32" fill={c3} />
          <rect x="0" y="13.5" width="48" height="5" fill={c3} />
        </>
      )}
      {flag.type === 'canton_stripes' && (
        <>
          <rect width="48" height="32" fill={c2} />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} width="48" height="2.46" y={i * 2.46} fill={c1} />
          ))}
          <rect width="20" height="17" fill={c3} />
          {[4, 10, 16].map((x) =>
            [4, 8.5, 13].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill="#ffffff" />)
          )}
        </>
      )}
      {flag.type === 'crescent_star' && (
        <>
          <rect width="48" height="32" fill={c1} />
          <circle cx="20" cy="16" r="7.5" fill={c2} />
          <circle cx="22.2" cy="16" r="6" fill={c1} />
          <polygon points="29,13 30.2,16.5 27,14.5 31,14.5 27.8,16.5" fill={c2} />
        </>
      )}
      {flag.type === 'bicolor_emblem' && (
        <>
          <rect width="12" height="32" x="0" fill={c1} />
          <rect width="36" height="32" x="12" fill={c2} />
          <circle cx="30" cy="16" r="6.5" fill={flag.emblemColor ?? '#ffffff'} />
          <circle cx="32.2" cy="14.5" r="5.5" fill={c2} />
          <polygon points="33.5,12 34.4,14.6 32,13 35,13 32.6,14.6" fill={flag.emblemColor ?? '#ffffff'} />
        </>
      )}
      {flag.type === 'diamond_globe' && (
        <>
          <rect width="48" height="32" fill={c1} />
          <polygon points="24,4 43,16 24,28 5,16" fill={c2} />
          <circle cx="24" cy="16" r="5.5" fill={c3} />
          <path d="M19,15 Q24,13.5 29,17" stroke="#ffffff" strokeWidth="1.2" fill="none" />
        </>
      )}
      {flag.type === 'taegeuk' && (
        <>
          <rect width="48" height="32" fill={c1} />
          <circle cx="24" cy="16" r="6.5" fill={c2} />
          <path d="M17.5,16 A6.5,6.5 0 0,0 30.5,16 A3.25,3.25 0 0,0 24,16 A3.25,3.25 0 0,1 17.5,16 Z" fill={c3} />
          <rect x="8" y="6" width="5" height="1.5" transform="rotate(-35 10.5 6.75)" fill={c4} />
          <rect x="35" y="6" width="5" height="1.5" transform="rotate(35 37.5 6.75)" fill={c4} />
          <rect x="8" y="24" width="5" height="1.5" transform="rotate(35 10.5 24.75)" fill={c4} />
          <rect x="35" y="24" width="5" height="1.5" transform="rotate(-35 37.5 24.75)" fill={c4} />
        </>
      )}
      {flag.type === 'imperial_emblem' && (
        <>
          <rect width="48" height="32" fill={c1} />
          <rect x="2" y="2" width="44" height="28" fill="none" stroke={c2} strokeWidth="1.2" opacity="0.65" />
          {renderEmblem(24, 16, flag.emblemColor ?? c2)}
        </>
      )}
    </svg>
  );
};
