export function workQuantity(item) {
  const line = item?.materialRequirement || item?.laborRequirement || item;
  if (line?.quantity != null) return [line.quantity, line.unit].filter(v => v != null).join(' ').trim();
  if (line?.numberOfWorkers == null) return '';
  const {numberOfWorkers: count, durationDays: days} = line;
  const workers = count + (count === 1 ? ' worker' : ' workers');
  return days == null ? workers : workers + ' · ' + days + (days === 1 ? ' day' : ' days');
}
