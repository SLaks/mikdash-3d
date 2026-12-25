import type { CSSProperties } from 'react';
import { getProvenanceLabel } from '../lib/localization';
import type { Language, ProvenanceKind } from '../types/mishkan';

interface ProvenanceBadgeProps {
  readonly kind: ProvenanceKind;
  readonly lang: Language;
}

const BADGE_STYLES: Record<ProvenanceKind, CSSProperties> = {
  explicit: {
    background: 'rgba(28, 124, 84, 0.14)',
    color: 'var(--positive)',
  },
  derived: {
    background: 'rgba(156, 107, 28, 0.16)',
    color: 'var(--primary)',
  },
  assumed: {
    background: 'rgba(95, 86, 74, 0.16)',
    color: 'var(--fg-muted)',
  },
};

export function ProvenanceBadge({ kind, lang }: ProvenanceBadgeProps) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: '999px',
        fontSize: '12px',
        fontWeight: 600,
        ...BADGE_STYLES[kind],
      }}
    >
      {getProvenanceLabel(kind, lang)}
    </span>
  );
}
