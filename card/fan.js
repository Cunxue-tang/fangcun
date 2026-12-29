// Keep legacy tier labels but animate the reported speed continuously.
export function fanVisualSpeed(state, speedState) {
  if (state?.state !== 'on') return {tier: 0, speed: 0, source: 'stopped'};
  const a = state.attributes || {};
  let ratio, discrete = false, source = 'percentage';
  const n = Number(speedState?.state), na = speedState?.attributes || {};
  const finiteNumber = v => (typeof v==='string' && v.trim()!=='' || typeof v==='number') && Number.isFinite(Number(v));
  if (finiteNumber(speedState?.state) && finiteNumber(na.max) && Number(na.max)>0 &&
    n >= Math.max(0,Number(na.min??0)) && n<=Number(na.max) &&
    (!(Number(na.max)<=8&&Number(na.step??1)===1) || Number.isInteger(n))) {
    const max = Number(na.max), step = Number(na.step || 1);
    ratio = Math.max(0, Math.min(1, n / max));
    discrete = max <= 8 && step === 1;
    source = 'reported-speed';
  } else if (finiteNumber(a.percentage) && Number(a.percentage)>=0 && Number(a.percentage)<=100) {
    ratio = Math.max(0, Math.min(1, Number(a.percentage) / 100));
    const count = 100 / Number(a.percentage_step);
    if (count >= 2 && count <= 8 && Math.abs(count - Math.round(count)) < .01) {
      ratio = Math.round(ratio * Math.round(count)) / Math.round(count);
      discrete = true;
    }
  } else return {tier: 1, speed: .16, source: 'on-without-speed'};
  const tier = ratio <= 0 ? 0 : discrete ? Math.min(3, Math.ceil(ratio * 3 - 1e-8)) : ratio <= .3 ? 1 : ratio <= .6 ? 2 : 3;
  const speed=ratio>0 ? .10+.70*ratio : 0;
  return {tier,speed,source,percent:Math.round(ratio*100),discrete};
}
