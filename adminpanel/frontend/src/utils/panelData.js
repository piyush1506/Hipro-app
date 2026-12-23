export function localDay(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
}

export function visitDay(value, today) {
  const date = String(value || '').split('T')[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today ? date : today;
}

export async function loadPages(base, key, headers) {
  const records = new Map();
  let first;
  for (let page = 1; ; page++) {
    const response = await fetch(base + '/api/v1/' + key + '?limit=100&page=' + page, { headers });
    const data = await response.json();
    if (!response.ok || !data.success || !Array.isArray(data[key]) ||
        (data.page != null && Number(data.page) !== page)) {
      throw new Error(data.message || 'Could not load ' + key);
    }
    first ??= data;
    for (const item of data[key]) records.set(item.id, item);
    if (!(data.hasMore ?? (page * (data.limit || 100) < data.total))) break;
  }
  return { ...first, [key]: [...records.values()] };
}

export async function loadEngineers(base, headers) {
  const response = await fetch(base + '/api/v1/staff/engineers', { headers });
  const data = await response.json();
  if (!response.ok || !data.success || !Array.isArray(data.engineers)) {
    throw new Error(data.message || 'Could not load engineers');
  }
  return data.engineers.filter(person => person.id && person.isActive !== false);
}

export async function syncPanel(tasks, setSyncing, notify, message) {
  setSyncing(true);
  try {
    const results = await Promise.allSettled(tasks.map(task => Promise.resolve().then(task)));
    if (results.some(result => result.status === 'rejected' || result.value === false)) {
      notify('Some data could not be refreshed. Please retry.', 'error');
    } else {
      notify(message, 'success');
    }
  } finally {
    setSyncing(false);
  }
}
