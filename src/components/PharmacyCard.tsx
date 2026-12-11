import { memo } from 'react';
import type { Pharmacy } from '../types';
import { formatDistance, walkingMinutes } from '../services/distance';
import { openingStatus } from '../services/openingHours';
import { useI18n } from '../i18n';
import { OpenBadge } from './OpenBadge';

interface Props {
  pharmacy: Pharmacy;
  now: Date;
  isNearest?: boolean;
  active?: boolean;
  onFocusMap: (p: Pharmacy) => void;
  locale: string;
}

function directionsUrl(p: Pharmacy): string {
  // Universal OSM directions link; works without any map provider key.
  return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=;${p.location.lat}%2C${p.location.lng}`;
}

export const PharmacyCard = memo(function PharmacyCard({
  pharmacy,
  now,
  isNearest,
  active,
  onFocusMap,
  locale,
}: Props) {
  const { t } = useI18n();
  const status = openingStatus(pharmacy.openingHoursRaw, now);
  const dist = formatDistance(pharmacy.distanceMeters, locale);

  return (
    <li className={`card ${active ? 'is-active' : ''}`} aria-current={active ? 'true' : undefined}>
      <div className="card__head">
        <div>
          <h3 className="card__name">
            {isNearest && <span className="card__nearest">{t('nearest')}</span>}
            {pharmacy.name}
          </h3>
          <p className="card__meta">
            <span className="card__dist" aria-label={t('distanceAria', { dist })}>
              {dist}
            </span>
            <span aria-hidden="true"> · </span>
            <span>{t('walk', { n: walkingMinutes(pharmacy.distanceMeters) })}</span>
          </p>
        </div>
        <OpenBadge status={status} />
      </div>

      {pharmacy.address && <p className="card__addr">{pharmacy.address}</p>}

      <div className="card__actions">
        <a className="btn btn--primary" href={directionsUrl(pharmacy)} target="_blank" rel="noopener noreferrer">
          {t('directions')}
        </a>
        <button className="btn btn--ghost" type="button" onClick={() => onFocusMap(pharmacy)}>
          {t('focusOnMap')}
        </button>
        {pharmacy.phone && (
          <a className="btn btn--ghost" href={`tel:${pharmacy.phone.replace(/\s+/g, '')}`}>
            {t('call')}
          </a>
        )}
        {pharmacy.website && (
          <a className="btn btn--ghost" href={pharmacy.website} target="_blank" rel="noopener noreferrer">
            {t('website')}
          </a>
        )}
      </div>

      {pharmacy.wheelchair === 'yes' && (
        <p className="card__tag">♿ {t('wheelchair')}</p>
      )}
    </li>
  );
});
