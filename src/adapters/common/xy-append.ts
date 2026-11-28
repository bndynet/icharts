import { isXYData, type ChartData, type XYData } from '../../types.js';

export function appendXYData(
  previous: ChartData,
  batch: XYData,
  maxPoints?: number,
): XYData {
  if (maxPoints !== undefined && (!Number.isSafeInteger(maxPoints) || maxPoints < 1)) {
    throw new RangeError('appendData() maxPoints must be a positive safe integer.');
  }
  if (!isXYData(previous) || !Array.isArray(previous.categories) ||
      !isXYData(batch) || !Array.isArray(batch.categories)) {
    throw new TypeError('appendData() requires XY data with categories and series arrays.');
  }

  const names = new Set(previous.series.map((series) => series.name));
  if (names.size !== previous.series.length) {
    throw new TypeError('appendData() requires unique names for the existing series.');
  }

  const batchLength = batch.categories.length;
  for (const category of batch.categories) {
    if (typeof category !== 'string' && !Number.isFinite(category)) {
      throw new TypeError('Appended categories must be strings or finite numbers.');
    }
  }
  const valuesByName = new Map<string, (number | null)[]>();
  for (const series of batch.series) {
    if (!series || !names.has(series.name) || valuesByName.has(series.name)) {
      throw new TypeError('appendData() requires unique, existing series names.');
    }
    if (!Array.isArray(series.data) || series.data.length !== batchLength) {
      throw new TypeError('appendData() requires one value per category in each supplied series.');
    }
    for (const value of series.data) {
      if (value !== null && !Number.isFinite(value)) {
        throw new TypeError('Appended values must be finite numbers or null.');
      }
    }
    valuesByName.set(series.name, series.data);
  }

  const previousLength = previous.categories.length;
  const totalLength = previousLength + batchLength;
  const start = totalLength - Math.min(totalLength, maxPoints ?? totalLength);
  const previousStart = Math.min(start, previousLength);
  const batchStart = start - previousStart;
  return {
    categories: previous.categories.slice(previousStart).concat(batch.categories.slice(batchStart)),
    series: previous.series.map(({ name, data }) => {
      const retained = Array.from(
        { length: previousLength - previousStart },
        (_, index) => data[previousStart + index] ?? null,
      );
      const appended = valuesByName.get(name)?.slice(batchStart) ??
        Array<null>(batchLength - batchStart).fill(null);
      return { name, data: retained.concat(appended) };
    }),
  };
}
