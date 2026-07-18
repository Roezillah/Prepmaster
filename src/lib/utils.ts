import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function parseTime(t: string | undefined): number {
  if (!t) return 0;
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatTime(mins: number): string {
  const p = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h = Math.floor(p / 60);
  const m = p % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function isOnceADay(t: { name: string; category: string }): boolean {
  const n = t.name.toUpperCase();
  return (
    t.category === 'Sauces' ||
    n.includes('TWISTS') ||
    n.includes('CHIPS') ||
    n.includes('SOUR CREAM') ||
    n.includes('GUACAMOLE') ||
    n.includes('JALAP')
  );
}

export function getDropWindows(settings: any) {
  const n = settings.numDrops || 6;
  const custom = settings.customDropTimes;
  if (custom && custom.length === n) {
    return custom.map((t: string, i: number) => ({
      label: `DROP ${String(i + 1).padStart(2, '0')}`,
      time: t,
      readyTime: formatTime(parseTime(t) + 45),
    }));
  }
  const openMins = parseTime(settings.openTime || '10:00');
  const rawClose = parseTime(settings.closeTime || '00:00') || 1440;
  const adjustedClose = rawClose <= openMins ? rawClose + 1440 : rawClose;
  const firstDrop = openMins - 60;
  const lastAllowed = adjustedClose - 60;
  const times = Array.from({ length: n }, (_, i) => {
    const mins = firstDrop + i * 180;
    const capped = i === n - 1 ? Math.min(mins, lastAllowed) : mins;
    return formatTime(capped);
  });
  return times.map((t, i) => ({
    label: `DROP ${String(i + 1).padStart(2, '0')}`,
    time: t,
    readyTime: formatTime(parseTime(t) + 45),
  }));
}
