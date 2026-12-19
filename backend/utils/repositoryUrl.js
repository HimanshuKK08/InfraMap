// Only web addresses are accepted, because the frontend will show the value as
// a link and a "javascript:" URL there could run code. Empty means not set.
export function isRepositoryUrl(value) {
  return value === '' || (/^https?:\/\//i.test(value) && URL.canParse(value));
}
