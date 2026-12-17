export const STAT_EVENTS = ["visits", "paired", "confirmed"];

export function emptyStats() {
  return { visits: 0, paired: 0, confirmed: 0 };
}

export function readStats(value) {
  const source = value && typeof value === "object" ? value : {};
  const stats = emptyStats();
  for (const key of STAT_EVENTS) {
    const number = Number(source[key]);
    stats[key] = Number.isInteger(number) && number >= 0 ? number : 0;
  }
  return stats;
}

export function applyStat(stats, event) {
  if (!STAT_EVENTS.includes(event)) return null;
  return { ...stats, [event]: stats[event] + 1 };
}
