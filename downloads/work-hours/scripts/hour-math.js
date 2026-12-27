export const MAX_SHIFTS = 100;
const MINUTES_PER_DAY = 24 * 60;

function readClock(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  const digits = /^\d{3,4}$/.test(text) ? text.padStart(4, '0') : null;
  if (!digits && !/^\d{1,2}:\d{2}$/.test(text)) return null;
  const clock = digits ? digits.slice(0, 2) + ':' + digits.slice(2) : text.padStart(5, '0');
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(clock)) return null;
  const [hours, minutes] = clock.split(':').map(Number);
  return { clock, minutes: hours * 60 + minutes };
}

export function calculateShift(start, end, pauseInput) {
  const beginning = readClock(start);
  const ending = readClock(end);
  if (!beginning) return { error: 'Informe a entrada no formato hh:mm.', field: 'start' };
  if (!ending) return { error: 'Informe a saída no formato hh:mm.', field: 'end' };
  if (beginning.minutes === ending.minutes) return { error: 'Entrada e saída iguais. Confira os horários.', field: 'end' };
  const breakString = typeof pauseInput === 'string' ? pauseInput.trim() : '';
  if (!/^\d{1,4}$/.test(breakString)) return { error: 'Informe a pausa em minutos inteiros. Use 0 se não houve pausa.', field: 'pause' };
  const pause = Number(breakString);
  const nextDay = ending.minutes < beginning.minutes;
  const elapsed = ending.minutes - beginning.minutes + (nextDay ? MINUTES_PER_DAY : 0);
  if (pause > elapsed) return { error: 'A pausa não pode ser maior que a jornada.', field: 'pause' };
  return { start: beginning.clock, end: ending.clock, pause, elapsed, net: elapsed - pause, nextDay };
}

export function durationLabel(minutes) {
  const hours = Math.floor(minutes / 60);
  return hours + ' h ' + String(minutes % 60).padStart(2, '0') + ' min';
}

export function readShifts(payload) {
  if (!Array.isArray(payload?.shifts) || payload.version !== 1 || payload.shifts.length > MAX_SHIFTS) return [];
  return payload.shifts.flatMap((record) => {
    const result = calculateShift(record?.start, record?.end, String(record?.pause));
    return result.error ? [] : [result];
  });
}
