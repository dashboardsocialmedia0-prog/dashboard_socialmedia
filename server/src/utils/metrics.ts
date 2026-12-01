export type TargetStatus = 'GREEN' | 'RED';

export function getDateKeyInTimezone(date: Date, timeZone: string): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(date); // YYYY-MM-DD
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getYesterdayDateKeyInTimezone(date: Date, timeZone: string): string {
  const yesterday = new Date(date.getTime() - 24 * 60 * 60 * 1000);
  return getDateKeyInTimezone(yesterday, timeZone);
}

export function evaluateTargetStatus(postedToday: number, dailyTarget: number): TargetStatus {
  return postedToday >= dailyTarget ? 'GREEN' : 'RED';
}

export function calculateNewToday(todayValue: number, yesterdayValue: number | null | undefined): number {
  if (yesterdayValue === null || yesterdayValue === undefined) {
    return 0;
  }
  return Math.max(0, todayValue - yesterdayValue);
}

export function calculateNewTodayBigInt(
  todayValue: bigint,
  yesterdayValue: bigint | null | undefined
): number {
  if (yesterdayValue === null || yesterdayValue === undefined) {
    return 0;
  }
  const diff = todayValue - yesterdayValue;
  return diff > 0n ? Number(diff) : 0;
}
