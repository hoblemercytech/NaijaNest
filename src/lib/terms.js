/** Daily plans run over whole calendar months, so a term is described in months. */
export function monthsOf(periods) {
  return Math.max(1, Math.round(Number(periods || 30) / 30));
}

export function termLabel(frequency, periods) {
  if (!frequency || frequency === 'DAILY') {
    const m = monthsOf(periods);
    if (m === 12) return '1 year';
    return m === 1 ? '1 month' : `${m} months`;
  }
  return `${periods} payments`;
}