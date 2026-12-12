export function shouldCollapsePanel(distance: number, velocity: number, height: number) {
  'worklet';
  return (velocity > 850 && distance > 12) || (velocity >= -300 && distance > Math.min(160, height * 0.28));
}
