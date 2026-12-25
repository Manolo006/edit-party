import React, { useEffect, useState } from 'react';

export function TurnClock({ table, players, myTurn }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (table.status !== 'playing') return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [table.status, table.turnId]);

  if (table.status !== 'playing' || !table.fuseEndsAt) return null;
  const left = Math.max(0, table.fuseEndsAt - now);
  const fraction = Math.min(1, left / table.turnDurationMs);
  const holder = players.find(p => p.id === table.activePlayerId);
  return (
    <div className="turn-clock" data-urgent={left <= 3000}>
      <strong aria-live="polite">{myTurn ? 'Tocca a te' : 'Tocca a ' + (holder?.name || '…')}</strong>
      <div className="time-track"><div style={{ transform: 'scaleX(' + fraction + ')' }} /></div>
      <span role="timer">{Math.ceil(left / 1000)} s</span>
    </div>
  );
}
