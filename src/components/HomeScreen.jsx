import React, { useRef, useState } from 'react';
import {
  Clapperboard,
  Film,
  Users,
  Zap,
  Sparkles,
  ArrowRight,
  Lock,
  LockOpen,
  Radio,
} from 'lucide-react';
import { validCode } from '../shared/roomOptions.js';
import { Stats } from './Profile.jsx';
import { FilmReelSVG } from './FilmReelSVG.jsx';

export function HomeScreen({
  initialRoomCode = '',
  connected,
  busy,
  activeLobbies = [],
  errorMsg,
  onPractice,
  onCreateRoom,
  onJoinRoom,
}) {
  const [name, setName] = useState(() => localStorage.getItem('editparty_name') || '');
  const [joinCode, setJoinCode] = useState(initialRoomCode.toUpperCase());
  const [mode, setMode] = useState('join');
  const [createLobbyOpen, setCreateLobbyOpen] = useState(true);
  const [privateRoom, setPrivateRoom] = useState(false);
  const [localHint, setLocalHint] = useState('');

  const nameInputRef = useRef(null);

  const saveName = (val) => {
    setName(val);
    if (val.trim()) setLocalHint('');
    localStorage.setItem('editparty_name', val);
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setLocalHint('Scrivi prima il tuo nome qui sopra!');
      nameInputRef.current?.focus();
      return;
    }
    if (!validCode(joinCode.trim())) return;
    onJoinRoom({ name: name.trim(), code: joinCode.trim().toUpperCase() });
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setLocalHint('Scrivi prima il tuo nome da Regista!');
      nameInputRef.current?.focus();
      return;
    }
    onCreateRoom({ name: name.trim(), isLobbyOpen: createLobbyOpen, privateRoom });
  };

  const handleQuickJoinLobby = (lobby) => {
    if (!lobby.isOpen || !connected) return;
    if (!name.trim()) {
      setMode('join');
      setJoinCode(lobby.code);
      setLocalHint(`Inserisci il tuo nome qui sopra per entrare nella sala ${lobby.code} di ${lobby.hostName}!`);
      nameInputRef.current?.focus();
      return;
    }
    setLocalHint('');
    onJoinRoom({ name: name.trim(), code: lobby.code });
  };

  if (import.meta.env.MODE === 'offline') {
    return (
      <main className="offline-home">
        <div className="cine-panel">
          <div className="clapper-stripes" />
          <form onSubmit={e => { e.preventDefault(); onPractice(name.trim() || 'Editor'); }}>
            <FilmReelSVG heatLevel={1} size={80} />
            <h1>EDIT <span style={{ color: 'var(--cine-red)' }}>PARTY</span></h1>
            <p>Allenamento offline · 110 categorie</p>
            <p>Passa la bobina con una risposta valida. Se il tempo scade, perdi una vita. Vince chi resta in gioco.</p>
            <input maxLength={16} aria-label="Il tuo nome" className="cine-input" placeholder="Il tuo nome" value={name} onChange={e => saveName(e.target.value)} />
            <button type="submit" className="btn-cine btn-cine-primary"><Zap size={16}/> Allenamento con i bot</button>
          </form>
          <Stats />
        </div>
      </main>
    );
  }

  const openCount = activeLobbies.filter((l) => l.isOpen).length;

  const renderStatusBadge = (lobby) => {
    if (lobby.status === 'open') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '2px 7px',
            borderRadius: 999,
            fontSize: '0.68rem',
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            background: 'rgba(52, 211, 153, 0.14)',
            border: '1px solid rgba(52, 211, 153, 0.45)',
            color: 'var(--cine-green)',
          }}
        >
          <LockOpen size={11} /> {lobby.statusLabel}
        </span>
      );
    }

    if (lobby.status === 'in_game') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '2px 7px',
            borderRadius: 999,
            fontSize: '0.68rem',
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            background: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#fca5a5',
          }}
        >
          <Lock size={11} /> {lobby.statusLabel}
        </span>
      );
    }

    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '2px 7px',
          borderRadius: 999,
          fontSize: '0.68rem',
          fontFamily: 'var(--font-mono)',
          fontWeight: 700,
          background: 'rgba(251, 191, 36, 0.14)',
          border: '1px solid rgba(251, 191, 36, 0.4)',
          color: 'var(--cine-amber)',
        }}
      >
        <Lock size={11} /> {lobby.statusLabel}
      </span>
    );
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
      <div style={{ width: '100%', maxWidth: 520 }} className="enter-card">
        {/* Hero Cinema Header */}
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <div style={{ display: 'inline-block', marginBottom: 8 }}>
            <FilmReelSVG heatLevel={1} size={72} />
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
              fontSize: '2.45rem',
              margin: '0 0 8px',
              letterSpacing: '0.04em',
              lineHeight: 1,
            }}
          >
            EDIT <span style={{ color: 'var(--cine-red)' }}>PARTY</span>
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.45 }}>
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
                marginBottom: 16,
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
                {openCount > 0 && (
                  <span
                    style={{
                      marginLeft: 2,
                      padding: '1px 6px',
                      borderRadius: 999,
                      fontSize: '0.66rem',
                      background: 'rgba(52, 211, 153, 0.2)',
                      color: 'var(--cine-green)',
                      border: '1px solid rgba(52, 211, 153, 0.45)',
                    }}
                  >
                    {openCount}
                  </span>
                )}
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
                  marginBottom: 12,
                }}
              >
                ⚠️ {errorMsg}
              </div>
            )}

            {localHint && !errorMsg && (
              <div
                style={{
                  background: 'rgba(56, 189, 248, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  color: 'var(--cine-cyan)',
                  padding: '9px 12px',
                  borderRadius: 7,
                  fontSize: '0.84rem',
                  marginBottom: 12,
                }}
              >
                🎬 {localHint}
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
                  ref={nameInputRef}
                  type="text"
                  className="cine-input"
                  placeholder="Es. Marco, Giulia, Regista..."
                  maxLength={16}
                  value={name}
                  onChange={(e) => saveName(e.target.value)}
                  required
                />
              </div>

              {mode === 'join' ? (
                <>
                  {/* Live Active Lobbies Directory */}
                  <div
                    style={{
                      marginBottom: 16,
                      borderRadius: 9,
                      border: '1px solid var(--border-subtle)',
                      background: 'rgba(15, 17, 23, 0.65)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        padding: '9px 12px',
                        borderBottom: '1px solid var(--border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        background: 'rgba(255, 255, 255, 0.02)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 7,
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <Radio
                          size={14}
                          color={activeLobbies.length > 0 ? 'var(--cine-green)' : 'var(--text-muted)'}
                        />
                        LOBBY ATTIVE IN DIRETTA
                      </div>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.68rem',
                          color: openCount > 0 ? 'var(--cine-green)' : 'var(--text-muted)',
                        }}
                      >
                        {activeLobbies.length === 0
                          ? '0 ATTIVE'
                          : `${openCount} APERT${openCount === 1 ? 'A' : 'E'} / ${activeLobbies.length} ONLINE`}
                      </span>
                    </div>

                    {activeLobbies.length === 0 ? (
                      <div
                        style={{
                          padding: '16px 14px',
                          textAlign: 'center',
                          color: 'var(--text-muted)',
                          fontSize: '0.82rem',
                          lineHeight: 1.45,
                        }}
                      >
                        Nessuna lobby attiva in questo momento.{' '}
                        <button
                          type="button"
                          onClick={() => setMode('create')}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            color: 'var(--cine-amber)',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textDecoration: 'underline',
                            fontFamily: 'inherit',
                            fontSize: 'inherit',
                          }}
                        >
                          Crea il primo set!
                        </button>
                      </div>
                    ) : (
                      <div
                        style={{
                          maxHeight: 225,
                          overflowY: 'auto',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          padding: 8,
                        }}
                      >
                        {activeLobbies.map((lobby) => (
                          <div
                            key={lobby.code}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                              padding: '9px 11px',
                              borderRadius: 8,
                              background: lobby.isOpen
                                ? 'rgba(52, 211, 153, 0.05)'
                                : 'rgba(255, 255, 255, 0.02)',
                              border: `1px solid ${
                                lobby.isOpen
                                  ? 'rgba(52, 211, 153, 0.28)'
                                  : 'var(--border-subtle)'
                              }`,
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 7,
                                  flexWrap: 'wrap',
                                  marginBottom: 4,
                                }}
                              >
                                <span
                                  style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: '50%',
                                    background: lobby.hostColor,
                                    flexShrink: 0,
                                  }}
                                />
                                <span
                                  style={{
                                    fontWeight: 700,
                                    fontSize: '0.88rem',
                                    color: '#fff',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  Set di {lobby.hostName}
                                </span>
                                <span
                                  style={{
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: '0.73rem',
                                    fontWeight: 700,
                                    padding: '1px 6px',
                                    borderRadius: 4,
                                    background: 'rgba(251, 191, 36, 0.14)',
                                    color: 'var(--cine-amber)',
                                    border: '1px solid rgba(251, 191, 36, 0.3)',
                                    letterSpacing: '0.08em',
                                  }}
                                >
                                  {lobby.code}
                                </span>
                              </div>

                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 8,
                                  flexWrap: 'wrap',
                                }}
                              >
                                {renderStatusBadge(lobby)}
                                <span
                                  style={{
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: '0.72rem',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  {lobby.playerCount}/{lobby.maxPlayers} giocatori
                                  {lobby.botCount > 0 ? ` (${lobby.humanCount} umani)` : ''}
                                </span>
                              </div>
                            </div>

                            {lobby.isOpen ? (
                              <button
                                type="button"
                                disabled={!connected}
                                onClick={() => handleQuickJoinLobby(lobby)}
                                className="btn-cine btn-cine-cyan btn-cine-sm"
                                style={{
                                  flexShrink: 0,
                                  padding: '7px 12px',
                                  fontWeight: 700,
                                }}
                              >
                                ENTRA <ArrowRight size={14} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled
                                className="btn-cine btn-cine-sm"
                                style={{
                                  flexShrink: 0,
                                  padding: '7px 10px',
                                  opacity: 0.5,
                                  cursor: 'not-allowed',
                                }}
                              >
                                <Lock size={13} />{' '}
                                {lobby.status === 'in_game'
                                  ? 'IN CORSO'
                                  : lobby.status === 'full'
                                  ? 'PIENA'
                                  : 'CHIUSA'}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Manual Room Code Entry */}
                  <div style={{ marginBottom: 16 }}>
                    <label
                      style={{
                        display: 'block',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.71rem',
                        color: 'var(--text-secondary)',
                        marginBottom: 6,
                        textTransform: 'uppercase',
                      }}
                    >
                      CODICE CIAK (4 CARATTERI) O INVITO PRIVATO (12)
                    </label>
                    <input
                      type="text"
                      className="cine-input"
                      placeholder="ABCD"
                      maxLength={12}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '1.3rem',
                        fontWeight: 700,
                        letterSpacing: joinCode.length > 4 ? '0.075em' : '0.28em',
                        textAlign: 'center',
                        textTransform: 'uppercase',
                      }}
                      required
                    />
                  </div>
                </>
              ) : (
                /* Create Room Access Control (Open vs Closed Lobby) */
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
                    ACCESSO ALLA STANZA
                  </label>
                  <label className="private-check">
                    <input type="checkbox" checked={privateRoom} onChange={e => setPrivateRoom(e.target.checked)} />
                    Stanza privata · solo su invito
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => setCreateLobbyOpen(true)}
                      className="btn-cine btn-cine-sm"
                      style={{
                        padding: '10px 10px',
                        justifyContent: 'center',
                        background: createLobbyOpen
                          ? 'rgba(52, 211, 153, 0.14)'
                          : 'var(--bg-input)',
                        borderColor: createLobbyOpen
                          ? 'var(--cine-green)'
                          : 'var(--border-subtle)',
                        color: createLobbyOpen ? 'var(--cine-green)' : 'var(--text-secondary)',
                      }}
                    >
                      <LockOpen size={15} /> LOBBY APERTA
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreateLobbyOpen(false)}
                      className="btn-cine btn-cine-sm"
                      style={{
                        padding: '10px 10px',
                        justifyContent: 'center',
                        background: !createLobbyOpen
                          ? 'rgba(251, 191, 36, 0.14)'
                          : 'var(--bg-input)',
                        borderColor: !createLobbyOpen
                          ? 'var(--cine-amber)'
                          : 'var(--border-subtle)',
                        color: !createLobbyOpen ? 'var(--cine-amber)' : 'var(--text-secondary)',
                      }}
                    >
                      <Lock size={15} /> LOBBY CHIUSA
                    </button>
                  </div>
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: '0.76rem',
                      color: 'var(--text-muted)',
                      lineHeight: 1.4,
                    }}
                  >
                    {privateRoom
                      ? (createLobbyOpen ? 'Stanza nascosta. Chi ha il codice di 12 caratteri, il link o il QR può entrare.' : 'Stanza nascosta e chiusa. Aprila dalla sala per accettare gli inviti.')
                      : createLobbyOpen
                      ? 'Tutti vedranno il tuo set come APERTO e potranno collegarsi con un clic finché non avvii la partita.'
                      : 'La lobby nascerà CHIUSA: comparirà bloccata finché non deciderai di aprirla dalla sala.'}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={!connected || !name.trim() || (mode === 'join' && !validCode(joinCode.trim()))}
                className="btn-cine btn-cine-primary"
                style={{ width: '100%', padding: '13px 18px', fontSize: '1.02rem' }}
              >
                {mode === 'join' ? (
                  <>
                    ENTRA CON CODICE <ArrowRight size={18} />
                  </>
                ) : (
                  <>
                    APRI STANZA FINO A 30 GIOCATORI <Film size={18} />
                  </>
                )}
              </button>
            </form>
            <button type="button" disabled={busy} className="btn-cine practice-btn"
              onClick={() => onPractice(name.trim() || 'Editor')}>
              <Zap size={16} /> Allenamento con i bot
            </button>
          </div>
          <div className="sprocket-strip" />
        </div>

        <Stats />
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
