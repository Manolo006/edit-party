import React from 'react';

export function FilmReelSVG({ heatLevel = 0, burned = false, size = 92 }) {
  const colors = burned
    ? { rim: '#ef4444', core: '#7f1d1d', glow: '#ff2e00' }
    : heatLevel === 3
    ? { rim: '#ff4d29', core: '#f97316', glow: '#ff3b14' }
    : heatLevel === 2
    ? { rim: '#fb923c', core: '#f59e0b', glow: '#fb923c' }
    : heatLevel === 1
    ? { rim: '#fbbf24', core: '#eab308', glow: '#fbbf24' }
    : { rim: '#94a3b8', core: '#38bdf8', glow: '#38bdf8' };

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      className={burned ? '' : `heat-aura-${heatLevel}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className={burned ? '' : `reel-spin-${heatLevel}`}
        style={{ overflow: 'visible' }}
      >
        <defs>
          <radialGradient id="reelGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#262b36" />
            <stop offset="75%" stopColor="#151821" />
            <stop offset="100%" stopColor={colors.rim} stopOpacity="0.85" />
          </radialGradient>
        </defs>

        {/* Outer 35mm metallic rim */}
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="url(#reelGrad)"
          stroke={colors.rim}
          strokeWidth="3.5"
        />
        <circle
          cx="50"
          cy="50"
          r="39"
          fill="none"
          stroke={colors.glow}
          strokeOpacity={burned || heatLevel >= 2 ? 0.65 : 0.22}
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* 5 Classic Cinema Reel Cutouts */}
        {[0, 72, 144, 216, 288].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 50 50)`}>
            <circle
              cx="50"
              cy="24"
              r="9.5"
              fill="#0a0b0e"
              stroke={colors.rim}
              strokeWidth="1.6"
              strokeOpacity="0.65"
            />
          </g>
        ))}

        {/* Center Spindle */}
        <circle
          cx="50"
          cy="50"
          r="10"
          fill={colors.core}
          stroke="#0a0b0e"
          strokeWidth="2.5"
        />
        <circle cx="50" cy="50" r="3.5" fill="#0a0b0e" />
      </svg>

      {burned && (
        <span
          style={{
            position: 'absolute',
            fontSize: '1.8rem',
            filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.8))',
          }}
          aria-hidden="true"
        >
          🔥
        </span>
      )}
    </div>
  );
}

export function ReelLivesBadges({ lives = 2, maxLives = 3 }) {
  return (
    <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center' }} title={`${lives} bobine rimaste`}>
      {Array.from({ length: maxLives }).map((_, idx) => {
        const active = idx < lives;
        const isBonus = idx === 2;
        if (!active && isBonus) return null; // Only show 3rd slot when earned!
        return (
          <span
            key={idx}
            style={{
              display: 'inline-block',
              width: 11,
              height: 11,
              borderRadius: '50%',
              background: active
                ? isBonus
                  ? '#fbbf24'
                  : '#ff4d29'
                : 'rgba(255,255,255,0.12)',
              border: active
                ? isBonus
                  ? '1.5px solid #fde68a'
                  : '1.5px solid #ff9478'
                : '1px solid rgba(255,255,255,0.2)',
              boxShadow: active ? `0 0 7px ${isBonus ? '#fbbf24' : '#ff4d29'}` : 'none',
            }}
          />
        );
      })}
    </span>
  );
}
