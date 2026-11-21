export interface BandSample {
  x: string | number;
  first: number;
  second: number;
}

/** Join the projected boundaries, inserting each intersection into both sides. */
export function buildBandPolygon(
  samples: readonly BandSample[],
  project: (point: [string | number, number]) => number[],
): number[][] {
  const top: number[][] = [];
  const bottom: number[][] = [];
  let previousPoint: number[] | undefined;
  let previousOffset = 0;

  for (const { x, first, second } of samples) {
    const firstPoint = project([x, first]);
    const secondPoint = project([x, second]);
    const offset = firstPoint[1] - secondPoint[1];
    if (!Number.isFinite(firstPoint[0]) || !Number.isFinite(offset)) return [];

    const crosses = (previousOffset < 0 && offset > 0) || (previousOffset > 0 && offset < 0);
    if (previousPoint && crosses) {
      // Interpolate screen coordinates so ordinal axes also support crossings
      // between categories, where there is no corresponding category value.
      const fraction = previousOffset / (previousOffset - offset);
      const crossX = previousPoint[0] + (firstPoint[0] - previousPoint[0]) * fraction;
      const crossY = previousPoint[1] + (firstPoint[1] - previousPoint[1]) * fraction;
      top.push([crossX, crossY]);
      bottom.push([crossX, crossY]);
    }

    top.push(offset <= 0 ? firstPoint : secondPoint);
    bottom.push(offset <= 0 ? secondPoint : firstPoint);
    previousPoint = firstPoint;
    previousOffset = offset;
  }

  return top.concat(bottom.reverse());
}
