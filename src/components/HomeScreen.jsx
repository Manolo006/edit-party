import React, { useState } from 'react';
import { Clapperboard, Film, Users, Zap, Sparkles, ArrowRight } from 'lucide-react';
import { FilmReelSVG } from './FilmReelSVG.jsx';

export function HomeScreen({ initialRoomCode = '', connected, errorMsg, onCreateRoom, onJoinRoom }) {
  const [name, setName] = useState(() => localStorage.getItem('editparty_name') || '');
  const [joinCode, setJoinCode] = useState(initialRoomCode.toUpperCase());
  const [mode, setMode] = useState(initialRoomCode ? 'join' : 'join');

  const saveName = (val) => {
    setName(val);
    localStorage.setItem('editparty_name', val);
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (!name.trim() || joinCode.trim().length < 3) return;
    onJoinRoom({ name: name.trim(), code: joinCode.trim().toUpperCase() });
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateRoom({ name: name.trim() });
  };

  return (
    <main
      style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px 14px 36px',
      }}
    >
      <div style={{ width: '100%', maxWidth: 480 }} className="enter-card">
        {/* Hero Cinema Header */}
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ display: 'inline-block', marginBottom: 10 }}>
            <FilmReelSVG heatLevel={1} size={76} />
          </div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.73rem',
              letterSpacing: '0.16em',
              color: 'var(--cine-amber)',
              textTransform: 'uppercase',
              marginBottom: 4,
            }}
          >
            STUDIO 35MM • MULTIPLAYER FINO A 30 GIOCATORI
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2.5rem',
              margin: '0 0 8px',
              letterSpacing: '0.04em',
              lineHeight: 1,
            }}
          >
            EDIT <span style={{ color: 'var(--cine-red)' }}>PARTY</span>
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.93rem', lineHeight: 1.45 }}>
            Rispondi prima che la <strong>bobina bruci</strong>! Gironi rapidi da 2 vite, risposte rare fino a{' '}
            <span className="q-badge q-tier-4">8K WOW!</span> e Final Cut dal vivo.
          </p>
        </div>

        {/* Main Clapperboard Card */}
        <div className="cine-panel" style={{ boxShadow: '0 20px 50px rgba(0,0,0,0.55)' }}>
          <div className="clapper-stripes" />
          <div style={{ padding: '18px 18px 20px' }}>
            {/* Mode Switcher */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 8,
                background: 'var(--bg-input)',
                padding: 4,
                borderRadius: 8,
                marginBottom: 18,
                border: '1px solid var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setMode('join')}
                className="btn-cine btn-cine-sm"
                style={{
                  background: mode === 'join' ? 'var(--bg-elevated)' : 'transparent',
                  borderColor: mode === 'join' ? 'var(--cine-cyan)' : 'transparent',
                  color: mode === 'join' ? '#fff' : 'var(--text-secondary)',
                }}
              >
                <Users size={15} /> ENTRA IN SALA
              </button>
              <button
                type="button"
                onClick={() => setMode('create')}
                className="btn-cine btn-cine-sm"
                style={{
                  background: mode === 'create' ? 'var(--bg-elevated)' : 'transparent',
                  borderColor: mode === 'create' ? 'var(--cine-red)' : 'transparent',
                  color: mode === 'create' ? '#fff' : 'var(--text-secondary)',
                }}
              >
                <Clapperboard size={15} /> CREA NUOVO SET
              </button>
            </div>

            {errorMsg && (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.14)',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  color: '#fca5a5',
                  padding: '9px 12px',
                  borderRadius: 7,
                  fontSize: '0.86rem',
                  marginBottom: 14,
                }}
              >
                ⚠️ {errorMsg}
              </div>
            )}

            <form onSubmit={mode === 'join' ? handleJoin : handleCreate}>
              <div style={{ marginBottom: 14 }}>
                <label
                  style={{
                    display: 'block',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.73rem',
                    color: 'var(--text-secondary)',
                    marginBottom: 6,
                    textTransform: 'uppercase',
                  }}
                >
                  IL TUO NOME IN TIMELINE
                </label>
                <input
                  type="text"
                  className="cine-input"
                  placeholder="Es. Marco, Giulia, Regista..."
                  maxLength={16}
                  value={name}
                  onChange={(e) => saveName(e.target.value)}
                  required
                />
              </div>

              {mode === 'join' && (
                <div style={{ marginBottom: 16 }}>
                  <label
                    style={{
                      display: 'block',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.73rem',
                      color: 'var(--text-secondary)',
                      marginBottom: 6,
                      textTransform: 'uppercase',
                    }}
                  >
                    CODICE CIAK (4 CARATTERI)
                  </label>
                  <input
                    type="text"
                    className="cine-input"
                    placeholder="ABCD"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '1.35rem',
                      fontWeight: 700,
                      letterSpacing: '0.28em',
                      textAlign: 'center',
                      textTransform: 'uppercase',
                    }}
                    required
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={!connected || !name.trim() || (mode === 'join' && joinCode.trim().length < 4)}
                className="btn-cine btn-cine-primary"
                style={{ width: '100%', padding: '13px 18px', fontSize: '1.02rem' }}
              >
                {mode === 'join' ? (
                  <>
                    ENTRA NEL SET <ArrowRight size={18} />
                  </>
                ) : (
                  <>
                    APRI STANZA FINO A 30 GIOCATORI <Film size={18} />
                  </>
                )}
              </button>
            </form>
          </div>
          <div className="sprocket-strip" />
        </div>

        {/* Quick Mechanics Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 8,
            marginTop: 14,
          }}
        >
          <div className="cine-panel" style={{ padding: '10px', textAlign: 'center' }}>
            <Zap size={16} color="var(--cine-red)" style={{ marginBottom: 4 }} />
            <div style={{ fontSize: '0.76rem', fontWeight: 600 }}>Auto-Sigle</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>r6 → Rainbow Six</div>
          </div>
          <div className="cine-panel" style={{ padding: '10px', textAlign: 'center' }}>
            <Sparkles size={16} color="var(--cine-amber)" style={{ marginBottom: 4 }} />
            <div style={{ fontSize: '0.76rem', fontWeight: 600 }}>8K WOW = +1 Vita</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Risposte rare premiano</div>
          </div>
          <div className="cine-panel" style={{ padding: '10px', textAlign: 'center' }}>
            <Users size={16} color="var(--cine-cyan)" style={{ marginBottom: 4 }} />
            <div style={{ fontSize: '0.76rem', fontWeight: 600 }}>Gironi + Wildcard</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>2 vite, zero attese</div>
          </div>
        </div>
      </div>
    </main>
  );
}
