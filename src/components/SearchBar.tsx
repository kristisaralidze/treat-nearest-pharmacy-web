import { useEffect, useRef, useState } from 'react';
import { geocode, type Place } from '../services/nominatim';
import { useI18n } from '../i18n';

interface Props {
  onPick: (place: Place) => void;
  busy?: boolean;
}

/**
 * Debounced place search with an accessible combobox pattern: results are a
 * listbox, arrow keys move the active option, Enter selects, and an aria-live
 * count keeps screen readers informed.
 */
export function SearchBar({ onPick, busy }: Props) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const listId = 'place-results';

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      return;
    }
    const handle = setTimeout(() => {
      controller.current?.abort();
      const ac = new AbortController();
      controller.current = ac;
      geocode(q, ac.signal)
        .then((places) => {
          setResults(places);
          setOpen(true);
          setActive(-1);
        })
        .catch((err) => {
          if (!(err instanceof DOMException && err.name === 'AbortError')) setResults([]);
        });
    }, 350);
    return () => clearTimeout(handle);
  }, [query]);

  const choose = (place: Place) => {
    setQuery(place.label.split(',')[0] ?? place.label);
    setResults([]);
    setOpen(false);
    onPick(place);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a - 1 + results.length) % results.length);
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      choose(results[active]!);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="search" role="search">
      <div className="search__row">
        <input
          type="search"
          className="search__input"
          value={query}
          placeholder={t('searchPlaceholder')}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => results.length && setOpen(true)}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `place-${active}` : undefined}
          aria-label={t('searchPlaceholder')}
          autoComplete="off"
          disabled={busy}
        />
      </div>
      <p className="sr-only" aria-live="polite">
        {open ? t('resultsCount', { n: results.length }) : ''}
      </p>
      {open && results.length > 0 && (
        <ul className="search__results" id={listId} role="listbox">
          {results.map((place, i) => (
            <li
              key={`${place.location.lat},${place.location.lng}`}
              id={`place-${i}`}
              role="option"
              aria-selected={i === active}
              className={`search__result ${i === active ? 'is-active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(place);
              }}
              onMouseEnter={() => setActive(i)}
            >
              {place.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
