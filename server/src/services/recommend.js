// Рекомендації подій (контентна фільтрація за історією покупок).
//
//   score(e) = w_c · S_cat(e) + w_g · S_city(e) + w_p · S_pop(e)
//
//   S_cat(e)  — частка покупок користувача в категорії події      (0..1)
//   S_city(e) — частка покупок користувача в місті події           (0..1)
//   S_pop(e)  — заповненість події, нормована на максимальну серед кандидатів (0..1)
//   w_c = 0.6, w_g = 0.3, w_p = 0.1
//
// Без історії покупок (холодний старт) рекомендуються найпопулярніші події,
// з пріоритетом міста користувача, якщо воно вказане в профілі.

export const WEIGHTS = { category: 0.6, city: 0.3, popularity: 0.1 };

function shares(values) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  const total = values.length || 1;
  const result = new Map();
  for (const [k, c] of counts) result.set(k, c / total);
  return result;
}

/**
 * @param history     події, на які користувач купував квитки: [{ category, city }]
 * @param candidates  майбутні події: [{ id, category, city, occupancy }]
 * @param options     { userCity, limit }
 */
export function recommend(history, candidates, { userCity = '', limit = 4 } = {}) {
  if (candidates.length === 0) return [];
  const maxOcc = Math.max(...candidates.map((c) => c.occupancy), 0.0001);

  let catShare, cityShare;
  if (history.length > 0) {
    catShare = shares(history.map((h) => h.category));
    cityShare = shares(history.map((h) => h.city));
  } else {
    catShare = new Map();
    cityShare = new Map(userCity ? [[userCity, 1]] : []);
  }

  return candidates
    .map((c) => {
      const sCat = catShare.get(c.category) || 0;
      const sCity = cityShare.get(c.city) || 0;
      const sPop = c.occupancy / maxOcc;
      const score =
        history.length > 0
          ? WEIGHTS.category * sCat + WEIGHTS.city * sCity + WEIGHTS.popularity * sPop
          : 0.5 * sCity + 0.5 * sPop;
      return { ...c, score: Number(score.toFixed(4)) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
