// Une année de contributions devient une crête : moyenne pondérée sur deux
// semaines, puis une puissance, pour que les petites années gardent du relief à
// côté de 2026.
export function heights(days: number[], reach = 7): number[] {
  return days.map((_, i) => {
    let total = 0;
    let weights = 0;
    for (let d = -reach; d <= reach; d++) {
      if (days[i + d] === undefined) continue;
      const weight = reach + 1 - Math.abs(d);
      total += days[i + d] * weight;
      weights += weight;
    }
    return (total / weights) ** 0.36;
  });
}

export function ridgePath(
  values: number[],
  peak: number,
  width: number,
  height: number,
): string {
  const step = width / 364;
  const points = values.map(
    (v, i) =>
      `${(i * step).toFixed(1)} ${(height - (v / peak) * height).toFixed(1)}`,
  );
  const end = Math.min(width, (values.length - 1) * step).toFixed(1);
  return `M0 ${height}L${points.join("L")}L${end} ${height}Z`;
}
