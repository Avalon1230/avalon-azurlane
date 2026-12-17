// AVALON revisions are an optional fourth number. The private package is
// never published to npm. Keep the product string intact in every document.
const component = String.raw`(?:0|[1-9]\d*)`;
const format = component + '(?:\\.' + component + '){2,3}';
const exact = new RegExp('^' + format + '$');
// Permit sentence punctuation while preventing a valid prefix of a longer tag.
export const productToken = '(' + format + ')(?=\\s|$|[.,](?:\\s|$))';
export const isProductVersion = v => typeof v === 'string' && exact.test(v);

export function compareVersions(left, right) {
  if (!isProductVersion(left) || !isProductVersion(right)) throw Error('Invalid product version');
  const a = left.split('.').map(BigInt), b = right.split('.').map(BigInt);
  for (let i = 0; i < 4; i++) {
    const diff = (a[i] ?? 0n) - (b[i] ?? 0n);
    if (diff) return diff < 0n ? -1 : 1;
  }
  return 0;
}
