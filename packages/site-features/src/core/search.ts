/** Lowercase, hyphens to spaces, collapse whitespace. Tokens are words of length >= 2. */
export function normalizeSearchQuery(raw: string): { phrase: string; tokens: string[] } {
  const phrase = raw.trim().toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  return { phrase, tokens: phrase.split(' ').filter((t) => t.length >= 2) };
}

/** Every token must appear in the joined, hyphen-normalized fields (same rule as the sites' public search). */
export function matchesSearch(fields: Array<string | number | null | undefined>, query: string): boolean {
  const { phrase, tokens } = normalizeSearchQuery(query);
  if (!phrase) return true;
  const haystack = fields
    .map((v) => (v == null ? '' : String(v)))
    .join(' ')
    .toLowerCase()
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ');
  if (tokens.length === 0) return haystack.includes(phrase);
  return tokens.every((t) => haystack.includes(t));
}
