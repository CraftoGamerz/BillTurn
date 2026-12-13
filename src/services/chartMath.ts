export interface ChartPoint {
  x: number;
  y: number;
}

/**
 * Builds a monotone cubic Bézier path. Unlike a polyline it is visually smooth,
 * and unlike a generic spline it does not overshoot between daily values.
 */
export function buildMonotonePath(points: ChartPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  const deltas = points.slice(0, -1).map((point, index) => {
    const next = points[index + 1];
    return (next.y - point.y) / Math.max(next.x - point.x, Number.EPSILON);
  });
  const slopes = new Array(points.length).fill(0);
  slopes[0] = deltas[0];
  slopes[slopes.length - 1] = deltas[deltas.length - 1];

  for (let index = 1; index < points.length - 1; index += 1) {
    const before = deltas[index - 1];
    const after = deltas[index];
    slopes[index] = before * after <= 0 ? 0 : (before + after) / 2;
  }

  // Fritsch–Carlson slope limiting preserves each segment's monotonicity.
  for (let index = 0; index < deltas.length; index += 1) {
    const delta = deltas[index];
    if (Math.abs(delta) < Number.EPSILON) {
      slopes[index] = 0;
      slopes[index + 1] = 0;
      continue;
    }
    const leftRatio = slopes[index] / delta;
    const rightRatio = slopes[index + 1] / delta;
    const magnitude = Math.hypot(leftRatio, rightRatio);
    if (magnitude > 3) {
      const scale = 3 / magnitude;
      slopes[index] = scale * leftRatio * delta;
      slopes[index + 1] = scale * rightRatio * delta;
    }
  }

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const point = points[index];
    const next = points[index + 1];
    const width = next.x - point.x;
    const control1 = { x: point.x + width / 3, y: point.y + slopes[index] * width / 3 };
    const control2 = { x: next.x - width / 3, y: next.y - slopes[index + 1] * width / 3 };
    path += ` C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${next.x} ${next.y}`;
  }
  return path;
}

export function dailySummary(days:readonly {amount:number}[]){
  const cents=days.map(d=>Number.isFinite(d.amount)?Math.max(0,Math.round(d.amount*100)):0);
  const peak=Math.max(0,...cents);
  const sum=cents.reduce((total,value)=>total+value,0);
  return {
    total:sum/100,
    average:days.length?Math.round(sum/days.length)/100:0,
    peakIndex:peak?cents.lastIndexOf(peak):-1,
    ratios:cents.map(value=>peak?value/peak:0),
  };
}
