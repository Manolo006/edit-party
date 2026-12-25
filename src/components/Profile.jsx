import React, { useState } from 'react';
import { Trophy, ChevronDown } from 'lucide-react';
import { ACCESSORIES, AVATAR_COUNT, PINS } from '../shared/roomOptions.js';
import { milestones, readStats } from '../shared/profile.js';
import { PlayerAvatar } from './PlayerAvatar.jsx';

export function Wardrobe({ room, onSend }) {
  const me = room.players.find(p => p.id === room.meId);
  if (!me) return null;
  const taken = new Set(room.players.filter(p => p !== me).map(p => p.avatarId));
  function choose(avatarId, pin) {
    onSend({ type: 'lobby:avatar', avatarId, pin });
  }
  return (
    <details className="cine-panel wardrobe">
      <summary>
        <PlayerAvatar avatarId={me.avatarId} pin={me.pin} size={38} />
        <span>Il tuo avatar <small>Look {me.avatarId + 1} · {ACCESSORIES[me.pin] || 'Nessuno'}</small></span>
        <ChevronDown size={18} />
      </summary>
      <p>Scegli un volto libero. Ogni giocatore ha il suo.</p>
      <div className="look-grid">
        {Array.from({ length: AVATAR_COUNT }, (_, id) => (
          <button type="button" className="btn-cine" key={id} disabled={taken.has(id)}
            aria-label={'Avatar ' + (id + 1) + (taken.has(id) ? ' occupato' : '')}
            aria-pressed={id === me.avatarId} onClick={() => choose(id, me.pin)}>
            <PlayerAvatar avatarId={id} size={34} />
          </button>
        ))}
      </div>
      <p>Accessori</p>
      <div className="pin-row">
        {ACCESSORIES.map((label, i) => <button key={label} type="button" className="btn-cine btn-cine-sm"
          aria-pressed={i === me.pin} onClick={() => choose(me.avatarId, i)}>{PINS[i]} {label}</button>)}
      </div>
    </details>
  );
}

export function Stats({ practice = import.meta.env.MODE === 'offline', result }) {
  const [training, setTraining] = useState(practice);
  const [now, setNow] = useState(Date.now);
  const s = result || readStats(training, now);
  const unlocked = milestones.filter(([key, target]) => s[key] >= target).length;
  return (
    <details className="cine-panel stats" onToggle={() => setNow(Date.now())}>
      <summary><Trophy size={18} color="var(--cine-amber)" />
        <span>Statistiche e obiettivi <small>{unlocked}/{milestones.length} sbloccati · Classifica settimanale</small></span>
        <ChevronDown size={18} />
      </summary>
      {!result && import.meta.env.MODE !== 'offline' &&
        <div className="pin-row">{['Multiplayer', 'Allenamento'].map((label, i) =>
          <button type="button" className="btn-cine btn-cine-sm" key={label}
            aria-pressed={training === Boolean(i)} onClick={() => setTraining(Boolean(i))}>{label}</button>)}</div>}
      <div className="stat-grid">
        {[[s.games,'Partite'], [s.wins,'Vittorie'], [s.answers,'Risposte'], [s.wow,'8K WOW'],
          [s.points,'Punti'], [s.best,'Record']].map(([value,label]) =>
          <div key={label}><b>{value.toLocaleString('it-IT')}</b>{label}</div>)}
      </div>
      <h3>Obiettivi</h3>
      {milestones.map(([key, target, label]) => <div key={label} className="goal">
        <span>{s[key] >= target ? '★' : '☆'} {label}</span>
        <progress value={Math.min(target, s[key])} max={target} aria-label={label} />
        <small>{Math.min(target, s[key])}/{target}</small></div>)}
      <h3>Classifica della settimana</h3>
      <p>Da lunedì, su questo browser. Somma dei punti nelle tue partite concluse, senza bot. Gli avversari con lo stesso nome sono raggruppati.</p>
      {!s.ranking.length && <p>Concludi una partita per comparire in classifica.</p>}
      <ol>{s.ranking.map(r => <li key={r.id}><b>{r.name}</b> · {r.points} pt · {r.wins} {r.wins === 1 ? 'vittoria' : 'vittorie'}</li>)}</ol>
      {s.unsaved && <p role="alert">Il browser ha bloccato il salvataggio dei progressi.</p>}
      <small>I dati sono locali. Cancellando i dati del browser perderai i progressi.</small>
    </details>
  );
}
