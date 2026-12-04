export function formatDate(value) {
  return value.slice(0, 10).split('-').reverse().join('.');
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
