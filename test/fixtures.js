// Builds an Essent-like API answer: hourly tariffs for today and tomorrow
// (Amsterdam dates), with offsets so the tests do not depend on the DST.
export const HOUR = 3_600_000;

export function tariffsFrom(startMs, prices, excl = (p) => p / 1.21) {
  return prices.map((total, i) => ({
    startDateTime: new Date(startMs + i * HOUR).toISOString(),
    endDateTime: new Date(startMs + (i + 1) * HOUR).toISOString(),
    totalAmount: total,
    totalAmountEx: Number(excl(total).toFixed(5)),
    totalAmountVat: Number((total - excl(total)).toFixed(5)),
  }));
}

/**
 * @param {number} dayStartMs start of "today" (a UTC hour boundary)
 * @param {string} date `date` of today's block, YYYY-MM-DD (Amsterdam)
 * @param {string} nextDate `date` of tomorrow's block
 */
export function buildBody(dayStartMs, date, nextDate, { gas = true, tomorrow = true } = {}) {
  const elec = Array.from({ length: 24 }, (_, i) => 0.1 + i * 0.01);
  const elecTomorrow = Array.from({ length: 24 }, () => 0.05);
  const block = (tariffs, unit) => ({ tariffs, unitOfMeasurement: unit });
  const day = (d, start, e, g) => ({
    date: d,
    electricity: block(tariffsFrom(start, e), 'KWH'),
    ...(gas
      ? {
          gas: block(
            tariffsFrom(
              start,
              g.map((x) => x * 4),
            ),
            'M3',
          ),
        }
      : {}),
  });
  const prices = [day(date, dayStartMs, elec, elec)];
  if (tomorrow) prices.push(day(nextDate, dayStartMs + 24 * HOUR, elecTomorrow, elecTomorrow));
  return { prices };
}
