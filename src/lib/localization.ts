import type { Language, ProvenanceKind } from '../types/mishkan';

export const PRESERVED_HEBREW_TERMS: readonly string[] = [
  'משכן',
  'אהל מועד',
  'קרשים',
  'אדנים',
  'בריחים',
  'יריעות',
  'פרוכת',
  'מסך',
  'ארון',
  'כפורת',
  'שלחן',
  'מנורה',
  'מזבח הזהב',
  'מזבח הנחושת',
  'כבש',
  'כיור',
  'חצר',
  'קלעים',
  'אמה',
  'טפח',
];

export function getTextDirection(lang: Language): 'ltr' | 'rtl' {
  return lang === 'he' ? 'rtl' : 'ltr';
}

export function getProvenanceLabel(kind: ProvenanceKind, lang: Language): string {
  switch (kind) {
    case 'explicit':
      return lang === 'he' ? 'מפורש בפסוק' : 'Explicit (Pasuk)';
    case 'derived':
      return lang === 'he' ? 'נלמד (חז״ל / מפרשים)' : 'Derived (Chazal / Mefarshim)';
    case 'assumed':
      return lang === 'he' ? 'השערה אמנותית' : 'Artistic / Unresolved';
  }
}

export function pickLocalizedLabel(
  lang: Language,
  english: string,
  hebrew: string
): string {
  return lang === 'he' ? hebrew : english;
}
