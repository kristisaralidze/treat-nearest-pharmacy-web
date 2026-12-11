import type { Pharmacy } from '../types';
import { PharmacyCard } from './PharmacyCard';

interface Props {
  pharmacies: Pharmacy[];
  now: Date;
  activeId?: string;
  onFocusMap: (p: Pharmacy) => void;
  locale: string;
}

export function PharmacyList({ pharmacies, now, activeId, onFocusMap, locale }: Props) {
  return (
    <ul className="list" aria-label="Pharmacies, nearest first">
      {pharmacies.map((p, i) => (
        <PharmacyCard
          key={p.id}
          pharmacy={p}
          now={now}
          isNearest={i === 0}
          active={p.id === activeId}
          onFocusMap={onFocusMap}
          locale={locale}
        />
      ))}
    </ul>
  );
}
