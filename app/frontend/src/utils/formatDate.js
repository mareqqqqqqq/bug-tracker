export function formatDate(value) {
  return value.slice(0, 10).split('-').reverse().join('.');
}
