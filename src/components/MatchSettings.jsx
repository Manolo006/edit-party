import React, { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { BUILTIN_CATEGORIES, DEFAULT_PACKS, PACES, PACK_LABELS, selectedCategories } from '../shared/categories.js';
import { normalizeText } from '../shared/validator.js';

const byPack = Object.fromEntries(DEFAULT_PACKS.map(key =>
  [key, BUILTIN_CATEGORIES.filter(c => c.pack === key)]
));

export function MatchSettings({ room, onSend }) {
  const [query, setQuery] = useState('');
  const { settings, isHost } = room;
  const { enabledPacks, excludedIds = [], customCategories } = settings;
  const selected = new Set(selectedCategories(settings).map(c => c.id));
  const results = BUILTIN_CATEGORIES.filter(c => normalizeText(c.title).includes(normalizeText(query)));
  const patch = partial => onSend({ type: 'lobby:settings', settings: partial });

  function togglePack(key) {
    const packs = new Set(enabledPacks);
    const allOn = packs.has(key) && byPack[key].every(c => selected.has(c.id));
    if (allOn) packs.delete(key);
    else packs.add(key);
    patch({
      enabledPacks: [...packs],
      excludedIds: excludedIds.filter(id => !byPack[key].some(c => c.id === id)),
    });
  }

  function toggleCategory(cat) {
    const packs = new Set(enabledPacks);
    const next = new Set(excludedIds);
    if (!packs.has(cat.pack)) {
      packs.add(cat.pack);
      byPack[cat.pack].forEach(c => next.add(c.id));
    }
    if (selected.has(cat.id)) next.add(cat.id);
    else next.delete(cat.id);
    patch({ enabledPacks: [...packs], excludedIds: [...next] });
  }

  return (
    <div className="match-settings">
      <div className="setting-heading">Ritmo <span>Tempo iniziale per turno</span></div>
      <div className="pace-choices">
        {Object.entries(PACES).map(([id, pace]) => (
          <button key={id} type="button" className="btn-cine" disabled={!isHost}
            aria-pressed={settings.pace === id} onClick={() => patch({ pace: id })}>
            {pace.label}<small>{pace.range}</small>
          </button>
        ))}
      </div>
      <label className="assist-option">
        <input type="checkbox" checked={settings.suggestions} disabled={!isHost}
          onChange={e => patch({ suggestions: e.target.checked })} />
        <span>Mostra suggerimenti per parole incomplete o con refusi
          <small>Sigle e abbreviazioni sempre attive</small>
        </span>
      </label>
      <div className="setting-heading">
        <span aria-live="polite">{selected.size} {selected.size === 1 ? 'categoria attiva' : 'categorie attive'}</span>
        {isHost && <div>
          <button type="button" className="btn-cine btn-cine-sm"
            onClick={() => patch({ enabledPacks: DEFAULT_PACKS, excludedIds: [] })}>Tutte</button>{' '}
          <button type="button" className="btn-cine btn-cine-sm"
            onClick={() => patch({ enabledPacks: [], excludedIds: [] })}>Azzera</button>
        </div>}
      </div>
      {DEFAULT_PACKS.map(key => {
        const items = key === 'custom' ? customCategories : byPack[key];
        if (!items.length) return null;
        const count = items.filter(c => selected.has(c.id)).length;
        return (
          <button key={key} type="button" className="btn-cine pack-choice" disabled={!isHost}
            aria-pressed={count === items.length ? true : count ? 'mixed' : false}
            onClick={() => togglePack(key)}>
            {PACK_LABELS[key].name}
            <span>{count > 0 && <Check size={14} />} {count}/{items.length}</span>
          </button>
        );
      })}
      <details>
        <summary>Scegli le singole categorie</summary>
        <label className="category-search"><Search size={16} />
          <input type="search" className="cine-input" aria-label="Cerca categoria"
            placeholder="Cerca tra le categorie di serie" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <div className="category-list">
          {results.map(c => (
            <label key={c.id}>
              <input type="checkbox" disabled={!isHost} checked={selected.has(c.id)} onChange={() => toggleCategory(c)} />
              {c.title}
            </label>
          ))}
          {!results.length && <span>Nessuna categoria trovata.</span>}
        </div>
      </details>
      {!selected.size && <span role="alert">Seleziona almeno una categoria per iniziare.</span>}
    </div>
  );
}
