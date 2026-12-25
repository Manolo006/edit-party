import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Send, Scissors, Eye, Sparkles, AlertTriangle, Trophy } from 'lucide-react';
import {
  BUILTIN_CATEGORIES,
  QUALITY_TIERS,
  EXTRA_LIFE_SCORE_STEP,
} from '../shared/categories.js';
import { getAutocompleteSuggestion } from '../shared/validator.js';
import { FilmReelSVG, ReelLivesBadges } from './FilmReelSVG.jsx';
import { TurnClock } from './TurnClock.jsx';
import { QuestionReveal } from './QuestionReveal.jsx';
import { PlayerAvatar } from './PlayerAvatar.jsx';
import { soundFX } from '../utils/soundFX.js';

export function GameArena({ room, onSend }) {
  const me = room.players.find((p) => p.id === room.meId) || null;
  const myAssignedTableId =
    room.phase === 'final'
      ? 'FINAL'
      : me?.groupId && me.groupId !== 'SPECTATOR'
      ? me.groupId
      : room.tables[0]?.id;

  const [viewedTableId, setViewedTableId] = useState(myAssignedTableId);
  const [draftText, setDraftText] = useState('');
  const [shakeInput, setShakeInput] = useState(false);

  // Per-player recent speech/attempt bubbles: { [playerId]: { ev, expiresAt } }
  const [playerBubbles, setPlayerBubbles] = useState({});
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [pointerDeg, setPointerDeg] = useState(-90);

  const inputRef = useRef(null);
  const draftRef = useRef('');
  const seenFeedIdsRef = useRef(new Set());
  const wasMyTurnRef = useRef(false);
  const lastCategoryKeyRef = useRef('');


  const updateDraft = (val) => {
    draftRef.current = val;
    setDraftText(val);
  };

  // Tick every 400ms to expire temporary speech bubbles cleanly
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 400);
    return () => clearInterval(t);
  }, []);

  // Keep viewedTableId synced on phase transitions
  useEffect(() => {
    if (room.phase === 'final') {
      setViewedTableId('FINAL');
    } else if (myAssignedTableId && room.tables.some((t) => t.id === myAssignedTableId)) {
      const myTable = room.tables.find((t) => t.id === myAssignedTableId);
      if (me?.status === 'alive' && myTable?.status !== 'finished') {
        setViewedTableId(myAssignedTableId);
      }
    }
  }, [room.phase, myAssignedTableId, me?.status]);

  const activeTable =
    room.tables.find((t) => t.id === viewedTableId) || room.tables[0] || null;

  // Reset bubble cache when switching viewed Scena
  useEffect(() => {
    seenFeedIdsRef.current = new Set();
    setPlayerBubbles({});
  }, [activeTable?.id]);

  const isMyTable = activeTable && activeTable.id === myAssignedTableId;
  const isMyTurn = Boolean(
    activeTable &&
      isMyTable &&
      activeTable.status === 'playing' &&
      me &&
      activeTable.activePlayerId === me.id &&
      me.lives > 0
  );

  const fullCategory = useMemo(() => {
    const cat = activeTable?.category;
    if (!cat) return null;
    return (
      BUILTIN_CATEGORIES.find((c) => c.id === cat.id) ||
      room.settings.customCategories.find((c) => c.id === cat.id) ||
      cat
    );
  }, [activeTable?.category?.id, room.settings.customCategories]);

  // Clear the input box immediately whenever the question/category changes (or on reel explosion before next category!)
  useEffect(() => {
    if (!activeTable || !isMyTable) return;
    if (activeTable.status === 'reel_burned' || activeTable.status === 'countdown') {
      if (draftRef.current) updateDraft('');
      return;
    }
    const catKey = `${activeTable.id}_${activeTable.category?.id || ''}`;
    if (activeTable.category?.id && lastCategoryKeyRef.current && lastCategoryKeyRef.current !== catKey) {
      updateDraft('');
    }
    if (activeTable.category?.id) {
      lastCategoryKeyRef.current = catKey;
    }
  }, [activeTable?.id, activeTable?.category?.id, activeTable?.status, isMyTable]);

  // Keep the SAME unified draft when my turn begins — just focus and broadcast what's already typed!
  useEffect(() => {
    const becameMyTurn = isMyTurn && !wasMyTurnRef.current;
    wasMyTurnRef.current = isMyTurn;

    if (becameMyTurn && activeTable) {
      soundFX.playYourTurn(activeTable.heatLevel);
      if (draftRef.current.trim()) {
        onSend({ type: 'game:typing', text: draftRef.current });
      }
      setTimeout(() => {
        const el = inputRef.current;
        if (el) {
          el.focus();
          const len = el.value.length;
          try {
            el.setSelectionRange(len, len);
          } catch {
            // ignore
          }
        }
      }, 20);
    }
  }, [isMyTurn, activeTable?.heatLevel, onSend]);

  // Process incoming feed items into floating speech bubbles above each player + soundFX!
  useEffect(() => {
    if (!activeTable?.feed?.length) return;
    const now = Date.now();
    let newestUnseen = null;
    const updates = {};

    // Iterate oldest to newest among recent feed items
    const recentSlice = [...activeTable.feed].slice(0, 5).reverse();
    for (const ev of recentSlice) {
      if (seenFeedIdsRef.current.has(ev.id)) continue;
      seenFeedIdsRef.current.add(ev.id);
      newestUnseen = ev;

      if (ev.playerId) {
        const ttl =
          ev.type === 'wrong' || ev.type === 'used'
            ? 2600
            : ev.type === 'burned' || ev.type === 'contested'
            ? 3400
            : 4200;
        updates[ev.playerId] = { ev, expiresAt: now + ttl };
      }
    }

    if (Object.keys(updates).length > 0) {
      setPlayerBubbles((prev) => ({ ...prev, ...updates }));
    }

    if (newestUnseen) {
      const fb = newestUnseen;
      if (fb.type === 'ciak') {
        soundFX.playCiak();
      } else if (fb.type === 'accepted' || fb.type === 'wow') {
        soundFX.playAccepted(fb.tier || 2);
      } else if (fb.type === 'wrong' || fb.type === 'used') {
        soundFX.playError();
        if (fb.playerId === me?.id) {
          setShakeInput(true);
          setTimeout(() => setShakeInput(false), 260);
        }
      } else if (fb.type === 'burned' || fb.type === 'contested') {
        soundFX.playReelBurn();
      }
    }
  }, [activeTable?.feed]);

  // Arrange players around the elliptical stage, Rotating so "me" sits at bottom-center (90 deg / 6 o'clock)!
  const orderedSeats = useMemo(() => {
    if (!activeTable) return [];
    const rawPlayers = activeTable.playerIds
      .map((pid) => room.players.find((p) => p.id === pid))
      .filter(Boolean);
    const n = rawPlayers.length;
    if (n === 0) return [];

    const myIdx = me ? rawPlayers.findIndex((p) => p.id === me.id) : -1;
    const rotated =
      myIdx >= 0
        ? [...rawPlayers.slice(myIdx), ...rawPlayers.slice(0, myIdx)]
        : rawPlayers;

    // Start at 90° (bottom-center) and go clockwise!
    const rx = n <= 4 ? 35 : 39;
    const ry = n <= 4 ? 32 : 35;

    return rotated.map((player, idx) => {
      const angleDeg = 90 + (idx * 360) / n;
      const rad = (angleDeg * Math.PI) / 180;
      const xPct = 50 + rx * Math.cos(rad);
      const yPct = 54 + ry * Math.sin(rad);
      return {
        player,
        angleDeg,
        xPct,
        yPct,
      };
    });
  }, [activeTable?.playerIds, room.players, me?.id]);

  // Smooth shortest-arc rotation for the center Playhead Spotlight Beam!
  useEffect(() => {
    if (!activeTable?.activePlayerId || orderedSeats.length === 0) return;
    const activeSeat = orderedSeats.find((s) => s.player.id === activeTable.activePlayerId);
    if (!activeSeat) return;

    setPointerDeg((prev) => {
      const delta = ((activeSeat.angleDeg - prev + 540) % 360) - 180;
      return prev + delta;
    });
  }, [activeTable?.activePlayerId, orderedSeats]);

  // Live Autocomplete / Alias Expansion suggestion (uses the single unified draftText)
  const suggestion = useMemo(() => {
    if (!draftText.trim() || !fullCategory) return null;
    return getAutocompleteSuggestion(draftText, fullCategory, activeTable?.usedAnswerIds, {
      aliasesOnly: room.settings.suggestions === false,
    });
  }, [room.settings.suggestions, draftText, fullCategory, activeTable?.usedAnswerIds]);

  const handleTypingChange = (val) => {
    updateDraft(val);
    if (isMyTurn) {
      onSend({ type: 'game:typing', text: val });
    }
  };

  const submitFinalValue = (valueToSend) => {
    const clean = String(valueToSend || '').trim();
    if (!clean || !isMyTurn) return;
    onSend({ type: 'game:submit', text: clean, turnId: activeTable.turnId });
    updateDraft('');
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!isMyTurn) return;
    if (
      suggestion &&
      !suggestion.alreadyUsed &&
      (suggestion.kind === 'prefix' || suggestion.kind === 'alias' || suggestion.kind === 'typo')
    ) {
      submitFinalValue(suggestion.kind === 'alias' ? draftText : suggestion.canonical);
    } else {
      submitFinalValue(draftText);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Tab' && !e.shiftKey && suggestion && draftText !== suggestion.canonical && !suggestion.alreadyUsed) {
      e.preventDefault();
      handleTypingChange(suggestion.canonical);
    }
  };

  if (!activeTable) return null;

  const liveTypedString =
    activeTable.liveTyping?.playerId === activeTable.activePlayerId
      ? activeTable.liveTyping.text
      : '';

  const canSpectateSwitch =
    room.tables.length > 1 &&
    (!me ||
      me.status !== 'alive' ||
      room.tables.find((t) => t.id === myAssignedTableId)?.status === 'finished');

  const heatLabels = [
    { label: 'BOBINA STABILE', color: 'var(--cine-cyan)' },
    { label: 'PELLICOLA CALDA', color: 'var(--cine-amber)' },
    { label: 'SURRISCALDATA!', color: '#fb923c' },
    { label: 'CRITICA!', color: 'var(--cine-red)' },
  ];
  const currentHeatInfo = heatLabels[activeTable.heatLevel] || heatLabels[0];

  const contestClip = activeTable.contestableClip;
  const canContest = Boolean(
    contestClip &&
      isMyTable &&
      me &&
      me.lives > 0 &&
      me.id !== contestClip.playerId &&
      !contestClip.votes.includes(me.id)
  );

  return (
    <main
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        maxWidth: 960,
        width: '100%',
        margin: '0 auto',
        padding: '8px 12px 12px',
        gap: 8,
      }}
    >
      {/* Top Bar: Multi-Scena Camera Switcher + Provisional Wildcard */}
      {room.phase === 'groups' && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {room.tables.map((t) => {
              const aliveCount = t.playerIds
                .map((id) => room.players.find((p) => p.id === id))
                .filter((p) => p && p.lives > 0 && p.status === 'alive').length;
              const selected = t.id === activeTable.id;
              const isMine = t.id === myAssignedTableId;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!canSpectateSwitch && !isMine}
                  onClick={() => setViewedTableId(t.id)}
                  className="btn-cine btn-cine-sm"
                  style={{
                    padding: '4px 9px',
                    fontSize: '0.73rem',
                    borderColor: selected ? 'var(--cine-red)' : 'var(--border-subtle)',
                    background: selected ? 'rgba(255,77,41,0.16)' : 'var(--bg-panel)',
                    opacity: !canSpectateSwitch && !isMine ? 0.6 : 1,
                  }}
                >
                  {t.name} {isMine ? '(TU)' : ''} •{' '}
                  {t.status === 'finished' ? '🏆 FINITA' : `${aliveCount}/${t.playerIds.length}`}
                </button>
              );
            })}
          </div>

          {room.wildcardLeader && (
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                padding: '3px 9px',
                borderRadius: 6,
                background: 'rgba(251, 191, 36, 0.12)',
                border: '1px solid rgba(251, 191, 36, 0.35)',
                color: 'var(--cine-amber)',
              }}
            >
              ⭐ RIPESCATO WILDCARD: <strong>{room.wildcardLeader.name}</strong> ({room.wildcardLeader.score} pt)
            </div>
          )}
        </div>
      )}

      {/* Spectator / Qualified Compact Strip */}
      {me && me.status !== 'alive' && (
        <div
          className="cine-panel"
          style={{
            padding: '6px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background:
              me.status === 'qualified'
                ? 'rgba(52, 211, 153, 0.12)'
                : 'rgba(56, 189, 248, 0.09)',
            borderColor:
              me.status === 'qualified'
                ? 'rgba(52, 211, 153, 0.4)'
                : 'rgba(56, 189, 248, 0.3)',
            fontSize: '0.8rem',
          }}
        >
          {me.status === 'qualified' ? (
            <>
              <Trophy size={15} color="var(--cine-green)" />
              <span>
                <strong>SEI AL FINAL CUT!</strong> Guarda gli altri gironi dal vivo mentre terminano!
              </span>
            </>
          ) : (
            <>
              <Eye size={15} color="var(--cine-cyan)" />
              <span>
                <strong>SALA REGIA LIVE</strong> — Punteggio qualità: <strong>{me.score} pt</strong>
                {room.phase === 'groups'
                  ? ' • Clicca sulle Scene in alto per spiare gli altri tavoli!'
                  : ' • Stai guardando il Final Cut in diretta!'}
              </span>
            </>
          )}
        </div>
      )}

      {activeTable.status === 'countdown' &&
        <QuestionReveal key={activeTable.countdownEndsAt} table={activeTable} players={room.players} meId={room.meId} />}
      <div className="cine-panel question-header" data-turn={isMyTurn}>
        <div className="clapper-stripes" style={{ height: 9 }} />
        <div style={{ padding: '8px 14px', textAlign: 'center' }}>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.69rem',
              color: 'var(--text-secondary)',
              letterSpacing: '0.08em',
            }}
          >
            {activeTable.name} •{' '}
            <span style={{ color: currentHeatInfo.color, fontWeight: 700 }}>
              {activeTable.status === 'reel_burned'
                ? '🔥 BOBINA ESPLOSA!'
                : activeTable.status === 'countdown'
                ? '🎬 CIAK... AZIONE!'
                : currentHeatInfo.label}
            </span>
          </div>
          <h2
            style={{
              margin: '2px 0 1px',
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.32rem, 4vw, 1.85rem)',
              color: '#fff',
            }}
          >
            {activeTable.category ? activeTable.category.title : 'Preparazione Scena...'}
          </h2>
          {activeTable.category?.hint && (
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              {activeTable.category.hint}
            </div>
          )}
        </div>

        <TurnClock table={activeTable} players={room.players} myTurn={isMyTurn} />
        {canContest && (
          <div
            style={{
              borderTop: '1px solid rgba(251, 191, 36, 0.35)',
              background: 'rgba(251, 191, 36, 0.12)',
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <span style={{ fontSize: '0.78rem' }}>
              <strong>{contestClip.playerName}</strong>: &ldquo;{contestClip.canonical}&rdquo; — valida?
            </span>
            <button
              type="button"
              onClick={() => onSend({ type: 'game:contest', clipId: contestClip.clipId })}
              className="btn-cine btn-cine-amber btn-cine-sm"
            >
              <Scissors size={13} /> CONTESTA! ({contestClip.votes.length}/{contestClip.neededVotes})
            </button>
          </div>
        )}
      </div>

      {/* =====================================================================
          CIRCULAR CINEMA SOUNDSTAGE ARENA (Players in Ring + Live Bubbles Above Heads!)
         ===================================================================== */}
      <section className="arena-stage-shell">
        <div className="arena-reticle-outer" />
        <div className="arena-reticle-inner" />

        {/* Rotating Spotlight / Playhead Pointer toward Active Player */}
        {activeTable.status === 'playing' && (
          <div
            className="arena-pointer-arm"
            style={{ transform: `rotate(${pointerDeg}deg)` }}
          >
            <div className="arena-pointer-beam" />
            <div className="arena-pointer-tip" />
          </div>
        )}

        {/* Center 35mm Burning Reel Hub */}
        <div className="arena-center-hub">
          <FilmReelSVG
            heatLevel={activeTable.heatLevel}
            burned={activeTable.status === 'reel_burned'}
            size={82}
          />
          <div
            style={{
              marginTop: 6,
              fontFamily: 'var(--font-mono)',
              fontSize: '0.68rem',
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(10, 11, 14, 0.88)',
              border: '1px solid var(--border-subtle)',
              color:
                activeTable.status === 'reel_burned'
                  ? '#fca5a5'
                  : isMyTurn
                  ? 'var(--cine-amber)'
                  : 'var(--text-secondary)',
              fontWeight: 700,
            }}
          >
            {activeTable.status === 'countdown'
              ? 'CIAK...'
              : activeTable.status === 'reel_burned'
              ? 'BOOM!'
              : activeTable.status === 'finished'
              ? 'FINE SCENA'
              : isMyTurn
              ? '⚡ TOCCA A TE!'
              : `PASSAGGI: ${activeTable.passesInRound}`}
          </div>
        </div>

        {/* Circular Ring of Players with Illustrated Avatars & Above-Head Speech Bubbles */}
        {orderedSeats.map(({ player: p, xPct, yPct }) => {
          const isHolder =
            activeTable.status === 'playing' && activeTable.activePlayerId === p.id;
          const isElim = p.lives <= 0 || p.status === 'eliminated';
          const isMe = me && p.id === me.id;

          const bubbleEntry = playerBubbles[p.id];
          const recentEv =
            bubbleEntry && bubbleEntry.expiresAt > nowTick ? bubbleEntry.ev : null;
          const isBurnedNow =
            activeTable.status === 'reel_burned' &&
            activeTable.lastAttemptFeedback?.type === 'burned' &&
            activeTable.lastAttemptFeedback?.playerId === p.id;

          const lifePct =
            !p.extraLifeEarnedInPhase && p.lives < 3
              ? Math.round((p.lifeProgress / EXTRA_LIFE_SCORE_STEP) * 100)
              : 0;

          return (
            <div
              key={p.id}
              className={`arena-player-slot ${isHolder ? 'slot-active' : ''}`}
              style={{ left: `${xPct}%`, top: `${yPct}%` }}
              data-side={xPct < 28 ? 'left' : xPct > 72 ? 'right' : 'center'}
            >
              {/* FLOATING TEXT / ATTEMPTS / TYPING BUBBLE RIGHT ABOVE PLAYER AVATAR */}
              <div className="player-bubble-anchor">
                {/* Recent error/duplicate pill while still holding the reel */}
                {isHolder &&
                  recentEv &&
                  (recentEv.type === 'wrong' || recentEv.type === 'used') && (
                    <div className="speech-pill speech-rejected">
                      {recentEv.type === 'used' ? (
                        <>♻️ &ldquo;{recentEv.canonical || recentEv.rawText}&rdquo; già detta!</>
                      ) : (
                        <>❌ &ldquo;{recentEv.rawText}&rdquo;</>
                      )}
                    </div>
                  )}

                {/* Active holder live keystroke bubble */}
                {isHolder && (
                  <div
                    className={`speech-pill ${
                      liveTypedString ? 'speech-typing' : 'speech-thinking'
                    }`}
                  >
                    {liveTypedString ? (
                      <>
                        {liveTypedString}
                        <span className="typing-caret" />
                      </>
                    ) : isMe ? (
                      <span style={{ color: 'var(--cine-amber)', fontWeight: 700 }}>
                        SCRIVI ORA!
                      </span>
                    ) : (
                      <span>• • •</span>
                    )}
                  </div>
                )}

                {/* Non-holder recent accepted / WOW / burned bubble */}
                {!isHolder && recentEv && (
                  <>
                    {(recentEv.type === 'accepted' || recentEv.type === 'wow') && (
                      <div
                        className={`speech-pill ${
                          recentEv.type === 'wow' ? 'speech-wow' : 'speech-accepted'
                        }`}
                      >
                        <div>
                          ✓ <strong>{recentEv.canonical}</strong>
                        </div>
                        <div style={{ fontSize: '0.66rem', opacity: 0.9, marginTop: 1 }}>
                          {recentEv.wasExpanded ? `"${recentEv.rawText}" · ` : ''}
                          {recentEv.qualityCode} +{recentEv.points}
                          {recentEv.gainedLifeReason ? ' · +1 VITA!' : ''}
                        </div>
                      </div>
                    )}

                    {recentEv.type === 'burned' && (
                      <div className="speech-pill speech-burned">
                        🔥 {recentEv.eliminated ? 'ELIMINATO!' : '-1 BOBINA!'}
                      </div>
                    )}

                    {recentEv.type === 'contested' && (
                      <div className="speech-pill speech-burned">✂️ CONTESTATA! -1</div>
                    )}
                  </>
                )}
              </div>

              {/* Illustrated Cinema Avatar */}
              <PlayerAvatar avatarId={p.avatarId} pin={p.pin}
                name={p.name}
                color={p.color}
                isBot={p.isBot}
                isActive={isHolder}
                isEliminated={isElim}
                isBurnedNow={isBurnedNow}
                heatLevel={isHolder ? activeTable.heatLevel : 0}
                lifeProgressPct={lifePct}
                size={54}
              />

              {/* Nameplate + Lives + Score directly under Avatar */}
              <div className={`player-nameplate ${isMe ? 'is-me' : ''}`}>
                <div
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: isMe ? 'var(--cine-amber)' : isElim ? 'var(--text-muted)' : '#fff',
                    maxWidth: 106,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {p.name.replace(' 🤖', '')}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 2,
                  }}
                >
                  <ReelLivesBadges lives={p.lives} />
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.66rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {p.score}p
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Compact Horizontal Strip of Already-Used Answers in This Category */}
      <div
        className="cine-panel"
        style={{
          padding: '6px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          overflowX: 'auto',
          whiteSpace: 'nowrap',
          fontSize: '0.76rem',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.68rem',
            color: 'var(--text-muted)',
            flexShrink: 0,
          }}
        >
          GIÀ DETTE ({activeTable.usedAnswerIds.length}):
        </span>
        {activeTable.usedAnswersList.length === 0 ? (
          <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
            Nessuna risposta per ora
          </span>
        ) : (
          activeTable.usedAnswersList.map((ans) => (
            <span
              key={ans.id}
              className={`q-badge q-tier-${ans.tier || 1}`}
              style={{ flexShrink: 0 }}
            >
              {ans.canonical}
            </span>
          ))
        )}
      </div>

      {/* Bottom Smart Input Dock (Active Turn OR Pre-Type Buffer) */}
      {me && me.status === 'alive' && isMyTable && activeTable.status !== 'finished' && (
        <div
          style={{
            marginTop: 'auto',
            position: 'sticky',
            bottom: 6,
            zIndex: 35,
          }}
        >
          {suggestion && (
            <div style={{ marginBottom: 5 }} className="enter-card">
              {suggestion.alreadyUsed ? (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 11px',
                    borderRadius: 7,
                    background: 'rgba(245, 158, 11, 0.18)',
                    border: '1px solid rgba(245, 158, 11, 0.55)',
                    color: '#fde68a',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  <AlertTriangle size={14} />
                  <span>
                    &ldquo;{suggestion.canonical}&rdquo; è <strong>GIÀ STATA DETTA</strong>! Cambia risposta!
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (isMyTurn) {
                      submitFinalValue(suggestion.canonical);
                    } else {
                      updateDraft(suggestion.canonical);
                      inputRef.current?.focus();
                    }
                  }}
                  className="btn-cine btn-cine-sm suggestion-chip"
                  style={{
                    background: 'rgba(17, 19, 24, 0.96)',
                    borderColor: 'var(--cine-cyan)',
                    boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
                    gap: 8,
                  }}
                >
                  <Sparkles size={14} color="var(--cine-cyan)" />
                  <span>
                    Auto-compila: <strong style={{ color: '#fff' }}>{suggestion.canonical}</strong>
                  </span>
                  <span className={`q-badge q-tier-${suggestion.tier}`}>
                    {QUALITY_TIERS[suggestion.tier]?.shortLabel} +{QUALITY_TIERS[suggestion.tier]?.points}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {isMyTurn ? '[INVIO / TOCCA]' : '[TAB]'}
                  </span>
                </button>
              )}
            </div>
          )}

          <form
            onSubmit={handleFormSubmit}
            className={`cine-panel ${shakeInput ? 'shake-error' : ''}`}
            style={{
              padding: 7,
              display: 'flex',
              gap: 8,
              alignItems: 'center',
              background: isMyTurn ? 'rgba(26, 16, 18, 0.97)' : 'rgba(20, 23, 30, 0.95)',
              borderColor: isMyTurn ? 'var(--cine-red)' : 'var(--border-strong)',
              boxShadow: isMyTurn
                ? '0 8px 30px rgba(255, 77, 41, 0.3)'
                : '0 8px 24px rgba(0, 0, 0, 0.45)',
            }}
          >
            <input
              ref={inputRef}
              aria-label="Risposta"
              maxLength={60}
              enterKeyHint="send"
              type="text"
              className="cine-input"
              value={draftText}
              onChange={(e) => handleTypingChange(e.target.value)}
              onKeyDown={handleKeyDown}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder={
                isMyTurn
                  ? 'Scrivi la risposta…'
                  : 'Prepara la risposta…'
              }
              style={{
                border: 'none',
                background: 'transparent',
                fontSize: '1rem',
                padding: '7px 10px',
              }}
            />
            <button
              type="submit"
              disabled={!isMyTurn || !draftText.trim()}
              className={`btn-cine ${isMyTurn ? 'btn-cine-primary' : ''}`}
              style={{ padding: '9px 15px', flexShrink: 0 }}
            >
              {isMyTurn ? (
                <>
                  INVIA <Send size={15} />
                </>
              ) : (
                <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>ATTENDI</span>
              )}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
