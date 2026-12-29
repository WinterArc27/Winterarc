import { useI18n } from './i18n';

// Hantle: ciężar wpisuje się na jedną sztukę (objętość liczy się ×2, progi 0–100 są na jedną hantlę).
// Svend (talerz) i kettlebell mają sprzęt „hantle”, ale to nie hantle, więc bez podpisu.
export default function DumbbellHint({ ex }) {
  const { t } = useI18n();
  if (ex?.equipment !== 'hantle' || /svend|kettlebell/i.test(ex.name || '')) return null;
  return <p className="mute small db-hint">{t('Wpisuj ciężar jednej hantli')}</p>;
}
