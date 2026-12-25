import React, { useId } from 'react';
import { PINS, validAvatar } from '../shared/roomOptions.js';

const looks = [
  ['#ff7848','#ffdbb6','#542d20'], ['#38d5e9','#af6948','#211814'],
  ['#d29aff','#f2bb91','#963d25'], ['#72e5ae','#81442e','#2a1c24'],
  ['#ffd66e','#edac79','#593f6b'],
];

function hashStr(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

/**
 * Custom illustrated Cinema Studio avatars (6 crew archetypes in 5 palettes + numbered Cinema Bots).
 */
export function PlayerAvatar({
  name = 'Player',
  color = '#ff4d29',
  avatarId, pin = 0,
  isBot = false,
  isActive = false,
  isEliminated = false,
  isBurnedNow = false,
  heatLevel = 0,
  lifeProgressPct = 0,
  size = 56,
}) {
  const portrait = validAvatar(avatarId) ? avatarId : hashStr(name) % 6;
  const variant = portrait % 6;
  const [accent, skin, hair] = looks[Math.floor(portrait / 6)];
  const gradient = useId();
  if (validAvatar(avatarId)) color = accent;
  const ringColor = isBurnedNow
    ? '#ef4444'
    : isActive
    ? heatLevel >= 3
      ? '#ff3b14'
      : heatLevel === 2
      ? '#fb923c'
      : heatLevel === 1
      ? '#fbbf24'
      : '#38bdf8'
    : 'rgba(255,255,255,0.16)';

  const r = 25;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - Math.min(100, Math.max(0, lifeProgressPct)) / 100);

  return (
    <div
      className={`avatar-medallion ${isActive ? `avatar-active heat-ring-${heatLevel}` : ''} ${
        isEliminated ? 'avatar-eliminated' : ''
      } ${isBurnedNow ? 'avatar-burned' : ''}`}
      style={{
        width: size,
        height: size,
        '--player-color': color,
        '--ring-color': ringColor,
      }}
    >
      {/* Outer SVG Progress & Active Glow Ring */}
      <svg
        width={size + 10}
        height={size + 10}
        viewBox="0 0 60 60"
        style={{
          position: 'absolute',
          top: -5,
          left: -5,
          pointerEvents: 'none',
          transform: 'rotate(-90deg)',
        }}
      >
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={isActive ? ringColor : 'rgba(255,255,255,0.1)'}
          strokeWidth={isActive ? '3' : '1.5'}
        />
        {!isEliminated && lifeProgressPct > 0 && (
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2.4"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />
        )}
      </svg>

      {/* Character Portrait SVG */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        style={{ borderRadius: '50%', display: 'block', background: '#13161e' }}
      >
        <defs>
          <radialGradient id={gradient} cx="50%" cy="35%" r="70%">
            <stop offset="0%" stopColor={color} stopOpacity="0.38" />
            <stop offset="100%" stopColor="#10131a" stopOpacity="1" />
          </radialGradient>
        </defs>

        <circle cx="32" cy="32" r="32" fill={`url(#${gradient})`} />

        {isBot ? (
          /* Cute Cinema Camera-Bot Avatar */
          <g>
            {/* Shoulders */}
            <path d="M14 60 C14 47, 50 47, 50 60" fill="#252b38" stroke={color} strokeWidth="1.5" />
            {/* Antenna */}
            <line x1="32" y1="10" x2="32" y2="17" stroke={color} strokeWidth="2.2" />
            <circle cx="32" cy="9" r="3" fill={color} />
            {/* Robot Head */}
            <rect x="17" y="17" width="30" height="24" rx="7" fill="#1e2430" stroke={color} strokeWidth="2" />
            {/* Glowing Visor Eyes */}
            <rect x="21" y="23" width="22" height="9" rx="4" fill="#0b0d12" />
            <circle cx="27" cy="27.5" r="2.8" fill={color} />
            <circle cx="37" cy="27.5" r="2.8" fill={color} />
            <text x="32" y="39" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="bold">{portrait + 1}</text>

          </g>
        ) : (
          /* Stylized Cinema Crew Human Portrait */
          <g>
            {/* Shoulders / Hoodie */}
            <path d="M12 62 C12 46, 52 46, 52 62" fill={color} fillOpacity="0.85" />
            <path d="M22 48 L32 56 L42 48" fill="none" stroke="#0d0f14" strokeWidth="2" strokeOpacity="0.45" />
            {/* Head */}
            <circle cx="32" cy="29" r="12.5" fill={skin} />

            {/* Accessories / Hair by variant */}
            {variant === 0 && (
              /* Director Cap */
              <g>
                <path d="M18 24 C19 14, 45 14, 46 24 Z" fill="#1f242d" stroke={color} strokeWidth="1.5" />
                <path d="M17 24 L48 24 L45 27 L19 27 Z" fill={color} />
              </g>
            )}
            {variant === 1 && (
              /* Sound Mixer Headphones + Spiky Hair */
              <g>
                <path d="M17 29 C17 15, 47 15, 47 29" fill="none" stroke={color} strokeWidth="3.2" />
                <rect x="14" y="25" width="5" height="10" rx="2.5" fill={color} />
                <rect x="45" y="25" width="5" height="10" rx="2.5" fill={color} />
                <path d="M21 21 Q32 13 43 21 Q37 18 32 19 Q26 18 21 21 Z" fill="#27272a" />
              </g>
            )}
            {variant === 2 && (
              /* Cinema Star Shades + Wavy Hair */
              <g>
                <path d="M19 25 C19 13, 45 13, 45 25 C41 20, 23 20, 19 25 Z" fill={hair} />
                <rect x="21" y="26" width="9" height="6" rx="2" fill="#090b10" stroke={color} strokeWidth="1.4" />
                <rect x="34" y="26" width="9" height="6" rx="2" fill="#090b10" stroke={color} strokeWidth="1.4" />
                <line x1="30" y1="28" x2="34" y2="28" stroke={color} strokeWidth="1.4" />
              </g>
            )}
            {variant === 3 && (
              /* Colorist Beanie */
              <g>
                <path d="M19 25 C20 12, 44 12, 45 25 Z" fill={color} />
                <rect x="18" y="22" width="28" height="4.5" rx="2" fill="#181b22" />
              </g>
            )}
            {variant === 4 && (
              /* VFX Cyber Visor */
              <g>
                <path d="M19 24 C21 13, 43 13, 45 24 Z" fill="#18181b" />
                <rect x="21" y="26" width="22" height="6" rx="3" fill={color} fillOpacity="0.85" />
              </g>
            )}
            {variant === 5 && (
              /* Classic Curly / Editorial Hair */
              <g>
                <circle cx="22" cy="21" r="5" fill={hair} />
                <circle cx="32" cy="18" r="5.5" fill={hair} />
                <circle cx="42" cy="21" r="5" fill={hair} />
              </g>
            )}

            {/* Eyes (if not covered by shades/visor) */}
            {variant !== 2 && variant !== 4 && (
              <g>
                <circle cx="27.5" cy="29.5" r="1.7" fill="#18181b" />
                <circle cx="36.5" cy="29.5" r="1.7" fill="#18181b" />
              </g>
            )}

            {/* Expression (panicked O-mouth when active & hot, smile otherwise!) */}
            {isActive && heatLevel >= 2 ? (
              <circle cx="32" cy="35.5" r="2.6" fill="#7f1d1d" />
            ) : (
              <path
                d="M28.5 35 Q32 38 35.5 35"
                fill="none"
                stroke="#573b26"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            )}
          </g>
        )}

        {/* Eliminated "CUT" Overlay */}
        {isEliminated && (
          <g>
            <rect x="0" y="0" width="64" height="64" fill="rgba(10,11,14,0.62)" />
            <line x1="16" y1="16" x2="48" y2="48" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="48" y1="16" x2="16" y2="48" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        )}
      </svg>

      {PINS[pin] && <span className="pin-badge" style={{ fontSize: Math.round(size * .34) }}>{PINS[pin]}</span>}
      {isBurnedNow && (
        <span className="avatar-explosion-badge" aria-hidden="true">
          💥
        </span>
      )}
    </div>
  );
}
