import { MosqueModel } from '../models/mosque.model';

/**
 * Admin dashboard statistics (Phase 7).
 *
 * All three figures are computed with efficient, index-friendly queries — no
 * full-document loading. `totalCities` counts DISTINCT normalized `cityKey`
 * values, so "Islamabad", "islamabad", and "  ISLAMABAD  " collapse to one city
 * (the pre-validate hook derives `cityKey` via `normalizeText`).
 */
export interface DashboardStats {
  totalMosques: number;
  totalCities: number;
  totalMadaris: number;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const [totalMosques, cityKeys, totalMadaris] = await Promise.all([
    MosqueModel.countDocuments({}),
    // Distinct normalized keys only. Defensively ignore missing / null / empty
    // `cityKey` values (only a real string key contributes a city).
    MosqueModel.distinct('cityKey', { cityKey: { $type: 'string', $ne: '' } }),
    MosqueModel.countDocuments({ hasMadrasa: true }),
  ]);

  return {
    totalMosques,
    totalCities: cityKeys.length,
    totalMadaris,
  };
}
