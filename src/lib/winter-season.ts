// Use the visitor's calendar. Construct local midnights instead of adding 24 hours.
const phases = [
  [2026, 11, 1, 'advent'],
  [2026, 11, 24, 'eve'],
  [2026, 11, 25, 'christmas'],
  [2026, 11, 26, 'countdown'],
  [2026, 11, 31, 'party'],
  [2027, 0, 1, 'new-year'],
  [2027, 0, 2, null],
] as const;

export type WinterPhase = NonNullable<typeof phases[number][3]>;

export function winterSchedule(now: Date) {
  let phase: WinterPhase | null = null;
  for (const [year, month, day, next] of phases) {
    const delay = new Date(year, month, day).getTime() - now.getTime();
    if (delay > 0) return { phase, delay: Math.min(delay, 3_600_000) };
    phase = next;
  }
  return { phase, delay: null };
}
