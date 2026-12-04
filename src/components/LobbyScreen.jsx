import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Copy,
  Check,
  QrCode,
  Users,
  Bot,
  Trash2,
  Plus,
  Play,
  LogOut,
  Sliders,
  Sparkles,
  Lock,
  LockOpen,
  X,
} from 'lucide-react';
import { PACK_LABELS } from '../shared/categories.js';

function formatCountdownMmSs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function LobbyScreen({ room, lanIp, idleStatus = null, onAlivePing, onSend, onLeave }) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);

  const [customTitle, setCustomTitle] = useState('');
  const [customMode, setCustomMode] = useState('free');
  const [customItems, setCustomItems] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');

  // Build optimal share URL
  const origin =
    typeof window !== 'undefined'
      ? window.location.hostname === 'localhost' && lanIp
        ? `${window.location.protocol}//${lanIp}:${window.location.port || 3000}`
        : window.location.origin
      : '';
  const shareUrl = `${origin}/?room=${room.code}`;

  useEffect(() => {
    if (!showQr || !shareUrl) return;
    QRCode.toDataURL(shareUrl, {
      margin: 1,
      width: 240,
      color: { dark: '#f5f5f4', light: '#171a21' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [showQr, shareUrl]);

  const copyInvite = () => {
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const togglePack = (packId) => {
    if (!room.isHost) return;
    const curr = new Set(room.settings.enabledPacks);
    if (curr.has(packId)) {
      if (curr.size <= 1) return; // keep at least 1 pack active
      curr.delete(packId);
    } else {
      curr.add(packId);
    }
    onSend({ type: 'lobby:settings', settings: { enabledPacks: Array.from(curr) } });
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    onSend({
      type: 'lobby:add_custom_category',
      category: {
        title: customTitle.trim(),
        mode: customMode,
        rawItemsText: customItems,
      },
    });
    setCustomTitle('');
    setCustomItems('');
    setShowCustomModal(false);
  };

  const playerCount = room.players.length;
  const botCount = room.players.filter((p) => p.isBot).length;
  const willUseGroups =
    playerCount >= 9 || (room.settings.forceGroupsForSmallRoom && playerCount >= 4);
  const groupCount = !willUseGroups
    ? 1
    : playerCount < 9
    ? 2
    : Math.ceil(playerCount / 8);

  return (
    <main style={{ flex: 1, maxWidth: 980, width: '100%', margin: '0 auto', padding: '16px 14px 36px' }}>
      {/* 15-Minute User Inactivity Warning Banner (final 90 seconds) */}
      {idleStatus && idleStatus.userIdleMsLeft <= 90 * 1000 && (
        <div
          className="cine-panel enter-card"
          style={{
            marginBottom: 12,
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            background: 'rgba(239, 68, 68, 0.16)',
            borderColor: 'rgba(239, 68, 68, 0.55)',
          }}
        >
          <div style={{ fontSize: '0.86rem', color: '#fecaca', fontWeight: 600 }}>
            ⚠️ Nessun segno di vita rilevato! Disconnessione automatica dalla lobby tra{' '}
            <strong style={{ fontFamily: 'var(--font-mono)', color: '#fff' }}>
              {Math.max(1, Math.ceil(idleStatus.userIdleMsLeft / 1000))}s
            </strong>
          </div>
          <button
            type="button"
            onClick={() => onAlivePing?.()}
            className="btn-cine btn-cine-primary btn-cine-sm"
          >
            CI SONO!
          </button>
        </div>
      )}

      {/* Top Room Pass & Invite Banner */}
      <div className="cine-panel enter-card" style={{ marginBottom: 14 }}>
        <div className="clapper-stripes" />
        <div
          style={{
            padding: '14px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                color: 'var(--text-secondary)',
                letterSpacing: '0.12em',
              }}
            >
              CODICE CIAK STANZA • ENTRATA RAPIDA DA BROWSER
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '2.25rem',
                  fontWeight: 700,
                  letterSpacing: '0.2em',
                  color: 'var(--cine-amber)',
                }}
              >
                {room.code}
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.84rem',
                  color: 'var(--text-secondary)',
                }}
              >
                {playerCount}/{room.maxPlayers} in sala
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 999,
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  background:
                    room.settings?.isLobbyOpen !== false
                      ? 'rgba(52, 211, 153, 0.14)'
                      : 'rgba(251, 191, 36, 0.14)',
                  border: `1px solid ${
                    room.settings?.isLobbyOpen !== false
                      ? 'rgba(52, 211, 153, 0.45)'
                      : 'rgba(251, 191, 36, 0.45)'
                  }`,
                  color:
                    room.settings?.isLobbyOpen !== false
                      ? 'var(--cine-green)'
                      : 'var(--cine-amber)',
                }}
              >
                {room.settings?.isLobbyOpen !== false ? (
                  <>
                    <LockOpen size={11} /> LOBBY APERTA
                  </>
                ) : (
                  <>
                    <Lock size={11} /> LOBBY CHIUSA
                  </>
                )}
              </span>
              {idleStatus && (
                <span
                  title="Chiusura automatica se nessuno avvia la partita entro 30 minuti"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.68rem',
                    padding: '2px 7px',
                    borderRadius: 999,
                    background:
                      idleStatus.lobbyMsLeft <= 5 * 60 * 1000
                        ? 'rgba(239, 68, 68, 0.14)'
                        : 'rgba(255, 255, 255, 0.04)',
                    border: `1px solid ${
                      idleStatus.lobbyMsLeft <= 5 * 60 * 1000
                        ? 'rgba(239, 68, 68, 0.4)'
                        : 'var(--border-subtle)'
                    }`,
                    color:
                      idleStatus.lobbyMsLeft <= 5 * 60 * 1000
                        ? '#fca5a5'
                        : 'var(--text-muted)',
                  }}
                >
                  ⏱️ {formatCountdownMmSs(idleStatus.lobbyMsLeft)}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {room.isHost && (
              <button
                type="button"
                onClick={() =>
                  onSend({
                    type: 'lobby:settings',
                    settings: { isLobbyOpen: room.settings?.isLobbyOpen === false },
                  })
                }
                className="btn-cine btn-cine-sm"
                style={{
                  borderColor:
                    room.settings?.isLobbyOpen !== false
                      ? 'rgba(52, 211, 153, 0.45)'
                      : 'rgba(251, 191, 36, 0.5)',
                  color:
                    room.settings?.isLobbyOpen !== false
                      ? 'var(--cine-green)'
                      : 'var(--cine-amber)',
                }}
                title={
                  room.settings?.isLobbyOpen !== false
                    ? 'Clicca per chiudere la lobby a nuovi ingressi'
                    : 'Clicca per riaprire la lobby e renderla collegabile a tutti'
                }
              >
                {room.settings?.isLobbyOpen !== false ? (
                  <>
                    <Lock size={14} /> CHIUDI LOBBY
                  </>
                ) : (
                  <>
                    <LockOpen size={14} /> APRI LOBBY
                  </>
                )}
              </button>
            )}
            <button type="button" onClick={copyInvite} className="btn-cine btn-cine-cyan btn-cine-sm">
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'LINK COPIATO!' : 'COPIA LINK INVITO'}
            </button>
            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className="btn-cine btn-cine-sm"
            >
              <QrCode size={15} /> QR CODE
            </button>
            <button type="button" onClick={onLeave} className="btn-cine btn-cine-sm" title="Esci dalla stanza">
              <LogOut size={15} /> ESCI
            </button>
          </div>
        </div>

        {showQr && (
          <div
            style={{
              borderTop: '1px solid var(--border-subtle)',
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              flexWrap: 'wrap',
              background: 'var(--bg-input)',
            }}
          >
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="QR Code Stanza"
                width={116}
                height={116}
                style={{
                  background: '#171a21',
                  padding: 6,
                  borderRadius: 8,
                  border: '1px solid var(--border-strong)',
                }}
              />
            )}
            <div style={{ flex: 1, minWidth: 210 }}>
              <div style={{ fontWeight: 600, marginBottom: 4, fontSize: '0.92rem' }}>
                Inquadra col telefono per entrare al volo
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem',
                  color: 'var(--cine-cyan)',
                  wordBreak: 'break-all',
                  marginBottom: 6,
                }}
              >
                {shareUrl}
              </div>
              <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                Funziona su qualsiasi rete (<strong>Wi-Fi scuola, Wi-Fi casa e dati mobili 4G/5G</strong>) senza installare nulla!
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tournament Format Summary Strip */}
      <div
        className="cine-panel"
        style={{
          padding: '10px 14px',
          marginBottom: 14,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          background: 'rgba(251, 191, 36, 0.06)',
          borderColor: 'rgba(251, 191, 36, 0.25)',
        }}
      >
        <div style={{ fontSize: '0.84rem', lineHeight: 1.4 }}>
          <strong style={{ color: 'var(--cine-amber)' }}>FORMATO TORNEO:</strong>{' '}
          {willUseGroups ? (
            <>
              <strong>{groupCount} Gironi automatici</strong> in contemporanea •{' '}
              <strong>2 Vite</strong> a testa • Passano al <strong>Final Cut</strong> solo i{' '}
              <strong>{groupCount} vincitori + 1 Ripescato Qualità</strong>!
            </>
          ) : (
            <>
              <strong>Tavolo Unico Diretto (Final Cut)</strong> • <strong>2 Vite</strong> a testa (da 9+ giocatori si attivano i Gironi automatici da max 8).
            </>
          )}
        </div>

        {room.isHost && playerCount >= 4 && playerCount <= 8 && (
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.78rem',
              cursor: 'pointer',
              color: 'var(--text-secondary)',
            }}
          >
            <input
              type="checkbox"
              checked={room.settings.forceGroupsForSmallRoom}
              onChange={(e) =>
                onSend({
                  type: 'lobby:settings',
                  settings: { forceGroupsForSmallRoom: e.target.checked },
                })
              }
            />
            Forza 2 Gironi anche sotto 9 giocatori
          </label>
        )}
      </div>

      {/* Two-Column Studio Layout: Left = 30-Player Cast, Right = Categories & Host Controls */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 14,
          alignItems: 'start',
        }}
      >
        {/* Cast / Players Panel */}
        <section className="cine-panel">
          <div
            style={{
              padding: '12px 14px',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Users size={17} color="var(--cine-red)" />
              CAST IN SALA ({playerCount}/30)
            </div>

            {room.isHost && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => onSend({ type: 'lobby:add_bots', count: 1 })}
                  disabled={playerCount >= 30}
                  className="btn-cine btn-cine-sm"
                  title="Aggiungi 1 Bot intelligente"
                >
                  <Bot size={14} /> +1 BOT
                </button>
                <button
                  type="button"
                  onClick={() => onSend({ type: 'lobby:add_bots', count: 28, fillTo: true })}
                  disabled={playerCount >= 28}
                  className="btn-cine btn-cine-sm"
                  title="Riempi fino a 28 giocatori per simulare l'intera classe!"
                >
                  + CLASSE (28)
                </button>
                {botCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onSend({ type: 'lobby:clear_bots' })}
                    className="btn-cine btn-cine-sm"
                    title="Rimuovi tutti i bot"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            )}
          </div>

          <div
            style={{
              padding: 12,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))',
              gap: 8,
              maxHeight: 370,
              overflowY: 'auto',
            }}
          >
            {room.players.map((p, idx) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  padding: '7px 9px',
                  borderRadius: 7,
                  background: p.id === room.meId ? 'rgba(255, 77, 41, 0.14)' : 'var(--bg-input)',
                  border: `1px solid ${p.id === room.meId ? 'rgba(255, 77, 41, 0.5)' : 'var(--border-subtle)'}`,
                  opacity: p.connected ? 1 : 0.5,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.68rem',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: p.color,
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      fontSize: '0.84rem',
                      fontWeight: p.id === room.meId ? 700 : 500,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {p.name}
                    {p.isHost ? ' 🎬' : ''}
                  </span>
                </div>

                {room.isHost && p.id !== room.meId && (
                  <button
                    type="button"
                    onClick={() => onSend({ type: 'lobby:kick', playerId: p.id })}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      padding: 2,
                    }}
                    title="Rimuovi"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="sprocket-strip" />
        </section>

        {/* Categories & Custom Studio Setup */}
        <section className="cine-panel">
          <div
            style={{
              padding: '12px 14px',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Sliders size={17} color="var(--cine-cyan)" />
              PACCHETTI CATEGORIE & CUSTOM
            </div>
            {room.isHost && (
              <button
                type="button"
                onClick={() => setShowAiModal(true)}
                className="btn-cine btn-cine-sm"
                style={{
                  borderColor: room.settings.hasGeminiKey ? 'var(--cine-green)' : undefined,
                  color: room.settings.hasGeminiKey ? 'var(--cine-green)' : undefined,
                }}
              >
                <Sparkles size={13} /> {room.settings.hasGeminiKey ? 'AI ATTIVA' : 'AI OPZIONALE'}
              </button>
            )}
          </div>

          <div style={{ padding: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              {['pop', 'general', 'daily'].map((packKey) => {
                const active = room.settings.enabledPacks.includes(packKey);
                return (
                  <button
                    key={packKey}
                    type="button"
                    disabled={!room.isHost}
                    onClick={() => togglePack(packKey)}
                    className="btn-cine"
                    style={{
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      background: active ? 'rgba(56, 189, 248, 0.1)' : 'var(--bg-input)',
                      borderColor: active ? 'rgba(56, 189, 248, 0.45)' : 'var(--border-subtle)',
                      opacity: 1,
                    }}
                  >
                    <span style={{ fontSize: '0.86rem' }}>{PACK_LABELS[packKey].name}</span>
                    <span
                      className="q-badge"
                      style={{
                        background: active ? 'rgba(52, 211, 153, 0.2)' : 'rgba(255,255,255,0.06)',
                        color: active ? '#6ee7b7' : 'var(--text-muted)',
                      }}
                    >
                      {active ? 'ATTIVO' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Classroom Categories */}
            <div
              style={{
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: 12,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--cine-amber)' }}>
                  🎞️ Categorie Custom della Classe ({room.settings.customCategories.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustomModal(true)}
                  className="btn-cine btn-cine-amber btn-cine-sm"
                >
                  <Plus size={14} /> AGGIUNGI CUSTOM
                </button>
              </div>

              {room.settings.customCategories.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Puoi aggiungere domande interne (es. <em>"Scuse per entrare in ritardo"</em>,{' '}
                  <em>"Prof della scuola"</em>) con tasto <strong>CONTESTA!</strong> dal vivo.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {room.settings.customCategories.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: 'var(--bg-input)',
                        padding: '7px 10px',
                        borderRadius: 6,
                        border: '1px solid var(--border-subtle)',
                        fontSize: '0.82rem',
                      }}
                    >
                      <span>
                        <strong>{c.title}</strong>{' '}
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>
                          ({c.mode === 'free' ? 'Libera + Contesta' : `${c.entries.length} voci`})
                        </span>
                      </span>
                      {room.isHost && (
                        <button
                          type="button"
                          onClick={() =>
                            onSend({ type: 'lobby:remove_custom_category', categoryId: c.id })
                          }
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Host Start Button */}
            <div style={{ marginTop: 18 }}>
              {room.isHost ? (
                <button
                  type="button"
                  disabled={playerCount < 2}
                  onClick={() => onSend({ type: 'game:start' })}
                  className="btn-cine btn-cine-primary"
                  style={{ width: '100%', padding: '14px 18px', fontSize: '1.06rem' }}
                >
                  <Play size={19} fill="currentColor" />
                  {playerCount < 2
                    ? 'SERVONO ALMENO 2 GIOCATORI (O +1 BOT)'
                    : `CIAK! AVVIA PARTITA (${playerCount} GIOCATORI)`}
                </button>
              ) : (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '12px',
                    borderRadius: 8,
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                    fontSize: '0.88rem',
                  }}
                >
                  🎬 In attesa che il Regista (Host) batta il <strong>CIAK iniziale</strong>...
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Modal: Add Custom Category */}
      {showCustomModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 80,
          }}
        >
          <div className="cine-panel enter-card" style={{ width: '100%', maxWidth: 440 }}>
            <div className="clapper-stripes" />
            <form onSubmit={handleAddCustom} style={{ padding: 18 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 12,
                }}
              >
                <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>
                  NUOVA CATEGORIA DELLA CLASSE
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCustomModal(false)}
                  className="btn-cine btn-cine-sm"
                >
                  <X size={14} />
                </button>
              </div>

              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 5 }}>
                Titolo della Categoria
              </label>
              <input
                type="text"
                className="cine-input"
                placeholder="Es. Prof della nostra scuola / Meme della classe"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                required
                style={{ marginBottom: 12 }}
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={() => setCustomMode('free')}
                  className="btn-cine btn-cine-sm"
                  style={{
                    borderColor: customMode === 'free' ? 'var(--cine-amber)' : undefined,
                    color: customMode === 'free' ? 'var(--cine-amber)' : undefined,
                  }}
                >
                  Libera + Tasto CONTESTA!
                </button>
                <button
                  type="button"
                  onClick={() => setCustomMode('dictionary')}
                  className="btn-cine btn-cine-sm"
                  style={{
                    borderColor: customMode === 'dictionary' ? 'var(--cine-cyan)' : undefined,
                    color: customMode === 'dictionary' ? 'var(--cine-cyan)' : undefined,
                  }}
                >
                  Lista Risposte Fisse
                </button>
              </div>

              {customMode === 'dictionary' ? (
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                    Risposte valide separate da virgola (metti <code>*</code> alla fine per risposte 8K WOW!)
                  </label>
                  <textarea
                    className="cine-input"
                    rows={4}
                    placeholder="Rossi, Bianchi, Verdi*, Preside*"
                    value={customItems}
                    onChange={(e) => setCustomItems(e.target.value)}
                    required
                  />
                </div>
              ) : (
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 0 }}>
                  Vale qualsiasi risposta non già detta, ma i compagni di girone avranno 6 secondi per premere{' '}
                  <strong>✂️ CONTESTA!</strong> se qualcuno inventa una cavolata!
                </p>
              )}

              <button type="submit" className="btn-cine btn-cine-primary" style={{ width: '100%' }}>
                SALVA CATEGORIA NEL SET
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Optional Gemini AI Validator Key */}
      {showAiModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 80,
          }}
        >
          <div className="cine-panel enter-card" style={{ width: '100%', maxWidth: 420, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>GIUDICE AI GEMINI (OPZIONALE)</h3>
              <button type="button" onClick={() => setShowAiModal(false)} className="btn-cine btn-cine-sm">
                <X size={14} />
              </button>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              Il gioco include già migliaia di risposte, sigle e auto-correzione offline. Se inserisci una chiave{' '}
              <code>GEMINI_API_KEY</code>, l&apos;AI validerà in tempo reale anche risposte fuori dizionario e categorie custom!
            </p>
            <input
              type="password"
              className="cine-input"
              placeholder="AIzaSy..."
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              style={{ marginBottom: 12 }}
            />
            <button
              type="button"
              onClick={() => {
                onSend({ type: 'lobby:settings', settings: { geminiApiKey: apiKeyInput } });
                setShowAiModal(false);
              }}
              className="btn-cine btn-cine-primary"
              style={{ width: '100%' }}
            >
              SALVA CHIAVE PER QUESTA STANZA
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
