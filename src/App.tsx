import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Pharmacy, UserLocation } from './types';
import { useI18n } from './i18n';
import { LOCALES } from './i18n/strings';
import { useGeolocation } from './hooks/useGeolocation';
import { usePharmacies } from './hooks/usePharmacies';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { openingStatus } from './services/openingHours';
import { reverseGeocode, type Place } from './services/nominatim';
import { SearchBar } from './components/SearchBar';
import { PharmacyList } from './components/PharmacyList';
import { MapView } from './components/MapView';

type View = 'list' | 'map';

export default function App() {
  const { t, locale, setLocale } = useI18n();
  const geo = useGeolocation();
  const query = usePharmacies();
  const online = useOnlineStatus();

  const [user, setUser] = useState<UserLocation | null>(null);
  const [placeLabel, setPlaceLabel] = useState<string>('');
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [activeId, setActiveId] = useState<string>();
  const [view, setView] = useState<View>('list');

  // A clock that ticks once a minute so open/closed status stays correct
  // without re-rendering on every frame.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // When geolocation resolves, search and reverse-geocode a friendly label.
  useEffect(() => {
    if (geo.status === 'granted' && geo.location) {
      setUser(geo.location);
      setPlaceLabel(t('useMyLocation'));
      query.search(geo.location);
      reverseGeocode(geo.location).then((label) => {
        if (label) setPlaceLabel(label.split(',').slice(0, 2).join(','));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.status, geo.location]);

  const onPickPlace = useCallback(
    (place: Place) => {
      const loc: UserLocation = { ...place.location, source: 'search', label: place.label };
      setUser(loc);
      setPlaceLabel(place.label.split(',')[0] ?? place.label);
      setActiveId(undefined);
      query.search(loc);
    },
    [query],
  );

  const onFocusMap = useCallback((p: Pharmacy) => {
    setActiveId(p.id);
    setView('map');
  }, []);

  const visible = useMemo(() => {
    if (!openNowOnly) return query.pharmacies;
    return query.pharmacies.filter((p) => openingStatus(p.openingHoursRaw, now).state === 'open');
  }, [query.pharmacies, openNowOnly, now]);

  const geoError =
    geo.status === 'denied' ? t('errorGeoDenied') : geo.status === 'unavailable' ? t('errorGeoUnavailable') : null;

  return (
    <div className="app">
      <a href="#results" className="skip-link">
        {t('skipToResults')}
      </a>

      <header className="masthead">
        <div className="masthead__brand">
          <span className="logo" aria-hidden="true" />
          <div>
            <h1 className="masthead__title">{t('appName')}</h1>
            <p className="masthead__tag">{t('tagline')}</p>
          </div>
        </div>
        <label className="lang">
          <span className="sr-only">{t('language')}</span>
          <select value={locale} onChange={(e) => setLocale(e.target.value as (typeof LOCALES)[number])}>
            {LOCALES.map((l) => (
              <option key={l} value={l}>
                {l.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
      </header>

      <section className="controls" aria-label="Find pharmacies">
        <div className="controls__primary">
          <button
            type="button"
            className="btn btn--primary btn--locate"
            onClick={geo.locate}
            disabled={geo.status === 'locating'}
          >
            {geo.status === 'locating' ? t('locating') : t('useMyLocation')}
          </button>
          <SearchBar onPick={onPickPlace} busy={query.status === 'loading'} />
        </div>
        <label className="toggle">
          <input type="checkbox" checked={openNowOnly} onChange={(e) => setOpenNowOnly(e.target.checked)} />
          <span>{t('openNowOnly')}</span>
        </label>
      </section>

      {geoError && (
        <p className="banner banner--warn" role="status">
          {geoError}
        </p>
      )}
      {!online && (
        <p className="banner banner--info" role="status">
          {t('offline')}
        </p>
      )}

      <main id="results" className="results" tabIndex={-1}>
        <div className="results__head">
          <h2 className="results__title">
            {placeLabel ? t('resultsNear', { place: placeLabel }) : t('tagline')}
          </h2>
          {query.status === 'success' && (
            <p className="results__count" aria-live="polite">
              {t('resultsCount', { n: visible.length })}
            </p>
          )}
          <div className="viewswitch" role="tablist" aria-label="View">
            <button
              role="tab"
              aria-selected={view === 'list'}
              className={`viewswitch__btn ${view === 'list' ? 'is-on' : ''}`}
              onClick={() => setView('list')}
            >
              {t('showList')}
            </button>
            <button
              role="tab"
              aria-selected={view === 'map'}
              className={`viewswitch__btn ${view === 'map' ? 'is-on' : ''}`}
              onClick={() => setView('map')}
            >
              {t('showMap')}
            </button>
          </div>
        </div>

        <div className={`results__body view-${view}`}>
          <div className="results__list">
            {query.status === 'loading' && <SkeletonList />}
            {query.status === 'error' && (
              <div className="empty">
                <p>{t('errorData')}</p>
                <button className="btn btn--primary" onClick={query.widen}>
                  {t('retry')}
                </button>
              </div>
            )}
            {query.status === 'success' && visible.length === 0 && (
              <div className="empty">
                <p>{t('noResults')}</p>
                <button className="btn btn--ghost" onClick={query.widen}>
                  {t('widen')}
                </button>
              </div>
            )}
            {visible.length > 0 && (
              <PharmacyList
                pharmacies={visible}
                now={now}
                activeId={activeId}
                onFocusMap={onFocusMap}
                locale={locale}
              />
            )}
          </div>
          <div className="results__map">
            <MapView user={user} pharmacies={visible} activeId={activeId} onSelect={(p) => setActiveId(p.id)} />
          </div>
        </div>
      </main>

      <footer className="foot">
        <p>{t('attribution')}</p>
      </footer>
    </div>
  );
}

function SkeletonList() {
  return (
    <ul className="list" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="card card--skeleton">
          <div className="sk sk--title" />
          <div className="sk sk--line" />
          <div className="sk sk--actions" />
        </li>
      ))}
    </ul>
  );
}
