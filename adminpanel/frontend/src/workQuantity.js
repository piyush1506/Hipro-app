export function workQuantity(item, translate = value => value) {
  const line = item?.materialRequirement || item?.laborRequirement || item;
  if (line?.quantity != null) return [line.quantity, translate(line.unit)].filter(v => v != null).join(' ').trim();
  if (line?.numberOfWorkers == null) return '';
  const {numberOfWorkers: count, durationDays: days} = line;
  const workers = count + ' ' + translate(count === 1 ? 'worker' : 'workers');
  return days == null ? workers : workers + ' · ' + days + ' ' + translate(days === 1 ? 'day' : 'days');
}
