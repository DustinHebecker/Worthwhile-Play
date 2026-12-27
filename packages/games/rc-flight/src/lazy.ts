/** Worked out when first asked for, then kept: a place has thousands of things, and whoever opens the game visits one of eleven. */
export function once<T>(make: () => T): () => T {
  let kept: { readonly value: T } | undefined;
  return () => (kept ??= { value: make() }).value;
}
