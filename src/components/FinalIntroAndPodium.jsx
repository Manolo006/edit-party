import React from 'react';
import { Trophy, Sparkles, Flame, RotateCcw, Award, Zap } from 'lucide-react';
import { Stats } from './Profile.jsx';
import { PlayerAvatar } from './PlayerAvatar.jsx';
import { FilmReelSVG } from './FilmReelSVG.jsx';

export function FinalIntroScreen({ room }) {
  const winners = room.players.filter((p) => p.qualificationReason === 'group_winner');
  const wildcard = room.players.find((p) => p.qualificationReason === 'wildcard');

  return (
    <main
      style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
    >
      <div className="cine-panel enter-card" style={{ maxWidth: 580, width: '100%', textAlign: 'center' }}>
        <div className="clapper-stripes" />
        <div style={{ padding: '24px 20px' }}>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.76rem',
              letterSpacing: '0.16em',
              color: 'var(--cine-red)',
              marginBottom: 6,
            }}
          >
            GIRONI CONCLUSI • INIZIA LA SFIDA DECISIVA
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2.1rem',
              margin: '0 0 18px',
            }}
          >
            🎬 QUALIFICATI AL <span style={{ color: 'var(--cine-amber)' }}>FINAL CUT</span>
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 10,
              marginBottom: 16,
            }}
          >
            {winners.map((p) => (
              <div
                key={p.id}
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid rgba(52, 211, 153, 0.45)',
                  borderRadius: 8,
                  padding: '12px 10px',
                }}
              >
                <div style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--cine-green)' }}>
                  🏆 VINCITORE GIRONE
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: 4 }}>{p.name}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  {p.score} pt qualità
                </div>
              </div>
            ))}
          </div>

          {wildcard && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(251,191,36,0.18), rgba(255,77,41,0.15))',
                border: '1px solid rgba(251,191,36,0.65)',
                borderRadius: 10,
                padding: '14px 16px',
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.74rem',
                  color: 'var(--cine-amber)',
                  fontWeight: 700,
                }}
              >
                ⭐ RIPESCATO D&apos;ORO (MIGLIOR PUNTEGGIO RARITÀ / QUALITÀ!)
              </div>
              <div style={{ fontSize: '1.3rem', fontWeight: 700, marginTop: 4 }}>
                {wildcard.name} — <span style={{ color: 'var(--cine-amber)' }}>{wildcard.score} pt</span>
              </div>
            </div>
          )}

          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Tutti gli altri entrano in <strong>Sala Regia</strong> per seguire il Final Cut in diretta...
          </div>
        </div>
        <div className="sprocket-strip" />
      </div>
    </main>
  );
}

export function PodiumScreen({ room, onSend, result }) {
  const podium = room.podium;
  if (!podium) return null;

  return (
    <main
      style={{
        flex: 1,
        maxWidth: 760,
        width: '100%',
        margin: '0 auto',
        padding: '20px 14px 36px',
      }}
    >
      <div className="cine-panel enter-card" style={{ marginBottom: 16, textAlign: 'center' }}>
        <div className="clapper-stripes" />
        <div style={{ padding: '24px 18px' }}>
          <div style={{ marginBottom: 8 }}>
            <FilmReelSVG heatLevel={1} size={68} />
          </div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.75rem',
              letterSpacing: '0.15em',
              color: 'var(--cine-amber)',
            }}
          >
            TITOLI DI CODA • PREMIO MIGLIOR REGIA
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2.2rem',
              margin: '6px 0 4px',
            }}
          >
            🏆 {podium.champion?.name || 'CAMPIONE'}
          </h1>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: 18 }}>
            Ultimo sopravvissuto del <strong>Final Cut</strong> con{' '}
            <strong style={{ color: '#fff' }}>{podium.champion?.score || 0} punti qualità</strong>!
          </div>

          {/* Special Cinema Awards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 10,
              textAlign: 'left',
              marginBottom: 18,
            }}
          >
            {podium.bestQuality && (
              <div
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  padding: '10px 12px',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: 'var(--cine-amber)', fontFamily: 'var(--font-mono)' }}>
                  <Sparkles size={12} style={{ verticalAlign: 'middle' }} /> MAESTRO 8K QUALITÀ
                </div>
                <div style={{ fontWeight: 700, marginTop: 3 }}>{podium.bestQuality.name}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {podium.bestQuality.score} pt ({podium.bestQuality.wowCount} risposte WOW)
                </div>
              </div>
            )}

            {podium.fastestEditor && (
              <div
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  padding: '10px 12px',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: 'var(--cine-cyan)', fontFamily: 'var(--font-mono)' }}>
                  <Zap size={12} style={{ verticalAlign: 'middle' }} /> PIÙ TAGLI VALIDI
                </div>
                <div style={{ fontWeight: 700, marginTop: 3 }}>{podium.fastestEditor.name}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {podium.fastestEditor.acceptedCount} risposte centrate
                </div>
              </div>
            )}

            {podium.wildcard && (
              <div
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  padding: '10px 12px',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: 'var(--cine-violet)', fontFamily: 'var(--font-mono)' }}>
                  <Award size={12} style={{ verticalAlign: 'middle' }} /> RIPESCATO WILDCARD
                </div>
                <div style={{ fontWeight: 700, marginTop: 3 }}>{podium.wildcard.name}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {podium.wildcard.score} pt nei gironi
                </div>
              </div>
            )}
          </div>

          {room.isHost ? (
            <button
              type="button"
              onClick={() => onSend({ type: 'game:back_to_lobby' })}
              className="btn-cine btn-cine-primary"
              style={{ padding: '12px 22px' }}
            >
              <RotateCcw size={17} /> NUOVO CIAK (TORNA IN SALA)
            </button>
          ) : (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              In attesa che l&apos;Host avvii una nuova ripresa...
            </div>
          )}
        </div>
        <div className="sprocket-strip" />
      </div>

      {result?.unsaved && <p role="alert">Il browser non ha potuto salvare le statistiche.</p>}
      <Stats practice={room.practice} result={result} />
      {/* Full Leaderboard */}
      <div className="cine-panel">
        <div
          style={{
            padding: '11px 14px',
            borderBottom: '1px solid var(--border-subtle)',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
          }}
        >
          CLASSIFICA GENERALE QUALITÀ ({podium.leaderboard.length} GIOCATORI)
        </div>
        <div style={{ maxHeight: 340, overflowY: 'auto' }}>
          {podium.leaderboard.map((row) => {
            const player = room.players.find(p => p.id === row.id);
            return (
            <div
              key={row.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 14px',
                borderBottom: '1px solid var(--border-subtle)',
                background: row.isChampion ? 'rgba(251, 191, 36, 0.08)' : 'transparent',
                fontSize: '0.86rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    width: 24,
                    color: row.rank <= 3 ? 'var(--cine-amber)' : 'var(--text-muted)',
                    fontWeight: 700,
                  }}
                >
                  #{row.rank}
                </span>
                {player && <PlayerAvatar avatarId={player.avatarId} pin={player.pin} isBot={player.isBot} size={25} />}
                <span style={{ fontWeight: row.isChampion ? 700 : 500 }}>
                  {row.name} {row.isChampion ? '🏆' : ''}{' '}
                  {row.qualificationReason === 'wildcard' ? '⭐' : ''}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem',
                }}
              >
                <span style={{ color: 'var(--text-muted)' }}>{row.acceptedCount} clip</span>
                {row.wowCount > 0 && <span className="q-badge q-tier-4">{row.wowCount}× 8K</span>}
                <strong style={{ color: '#fff', minWidth: 62, textAlign: 'right' }}>
                  {row.score} pt
                </strong>
              </div>
            </div>
          ); })}
        </div>
      </div>
    </main>
  );
}
