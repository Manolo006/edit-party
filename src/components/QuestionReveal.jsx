import React, { useEffect, useState } from 'react';

export function QuestionReveal({ table, players, meId }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(interval);
  }, []);
  const current = players.find(p => p.id === table.activePlayerId);
  const left = Math.max(0, Math.ceil((table.countdownEndsAt - now) / 1000));
  return (
    <aside className="question-reveal" role="status" aria-live="polite">
      <section>
        <div className="clapper-stripes" />
        <div className="reveal-text">
          <strong>NUOVA DOMANDA</strong>
          <h1>{table.category?.title}</h1>
          <p>{table.category?.hint || 'Scrivi una risposta per questa categoria'}</p>
          <div>{current?.id === meId ? 'Inizi tu' : 'Inizia ' + (current?.name || '…')}</div>
          <b aria-hidden="true" key={left}>{left || 'CIAK!'}</b>
        </div>
      </section>
    </aside>
  );
}
