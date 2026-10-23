export type AlertType = 'DANGER' | 'WARNING' | 'INFO';

export interface AlertResult {
  type: AlertType;
  title: string;
  message: string;
}

export const GOLIATH_THRESHOLDS = {
  broodingMaxAgeDays: 28,
  broodingMaxDensity: 40,
  finisherMinAgeDays: 60,
  finisherMaxDensity: 8,
  dailyMortalityDangerPct: 0.5
} as const;

export function computeDensity(currentCount: number, surfaceSqm: number): number {
  if (!surfaceSqm || surfaceSqm <= 0) return 0;
  return currentCount / surfaceSqm;
}

export function computeMortalityRate(deaths: number, currentCount: number): number {
  if (!currentCount || currentCount <= 0) return 0;
  return (deaths / currentCount) * 100;
}

export function computeFcr(feedConsumedKg: number, weightGainKg: number): number | null {
  if (!weightGainKg || weightGainKg <= 0) return null;
  return feedConsumedKg / weightGainKg;
}

export function evaluateGoliathAlerts(
  ageDays: number,
  currentCount: number,
  surfaceSqm: number,
  lastDailyMortality: number
): AlertResult[] {
  const alerts: AlertResult[] = [];
  const density = computeDensity(currentCount, surfaceSqm);
  const { broodingMaxAgeDays, broodingMaxDensity, finisherMinAgeDays, finisherMaxDensity } =
    GOLIATH_THRESHOLDS;

  if (ageDays <= broodingMaxAgeDays && density > broodingMaxDensity) {
    alerts.push({
      type: 'WARNING',
      title: 'Sur-densité en poussinier',
      message: `Densité actuelle : ${density.toFixed(1)}/m². En démarrage (≤ ${broodingMaxAgeDays} j), maximum ${broodingMaxDensity}/m².`
    });
  } else if (ageDays > finisherMinAgeDays && density > finisherMaxDensity) {
    alerts.push({
      type: 'DANGER',
      title: 'Sur-densité en finition',
      message: `Densité actuelle : ${density.toFixed(1)}/m². En finition (> ${finisherMinAgeDays} j), maximum ${finisherMaxDensity}/m².`
    });
  }

  const mortalityRate = computeMortalityRate(lastDailyMortality, currentCount);
  if (mortalityRate > GOLIATH_THRESHOLDS.dailyMortalityDangerPct) {
    alerts.push({
      type: 'DANGER',
      title: 'Pic de mortalité détecté',
      message: `Mortalité du jour à ${mortalityRate.toFixed(2)} % (seuil : ${GOLIATH_THRESHOLDS.dailyMortalityDangerPct} %/jour). Vérifiez température et eau.`
    });
  }

  return alerts;
}
