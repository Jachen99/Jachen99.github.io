export function words(query = '') {
  return [...new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean))];
}

// A query is an intersection, with stronger weight for titles and taxonomy.
export function findArticles(catalog, bodies, {q, category, year, sort, counts} = {}) {
  const terms = words(q);
  const hits = [];
  for (const item of catalog) {
    if (category && item.category !== category) continue;
    if (year && !item.date.startsWith(year)) continue;
    const title = item.title.toLowerCase();
    const labels = [item.category, ...item.tags].join(' ').toLowerCase();
    const body = bodies?.[item.href] || item.excerpt || '';
    const text = terms.length ? body.toLowerCase() : '';
    let score = 0;
    let start = -1;
    for (const term of terms) {
      const pos = text.indexOf(term);
      if (title.includes(term)) score += 8;
      else if (labels.includes(term)) score += 4;
      else if (pos >= 0) score++;
      else { score = -1; break; }
      if (pos >= 0 && start === -1) start = pos;
    }
    if (score < 0) continue;
    const from = Math.max(start - 28, 0);
    const excerpt = start < 0 ? item.excerpt : (from ? '…' : '') + body.slice(from, from + 110);
    hits.push({...item, score, excerpt});
  }
  // Sort all matches before pagination. Both counters are non-negative,
  // so a missing value ranks below a real zero.
  const byCount = sort === 'views' || sort === 'likes';
  const value = item => counts?.get(item.href)?.[sort] ?? -1;
  return hits.sort((a, b) => {
    if (byCount) {
      const difference = value(b) - value(a);
      if (difference) return difference;
    }
    if (!sort && a.score !== b.score) return b.score - a.score;
    const date = a.date.localeCompare(b.date);
    return (sort === 'oldest' ? date : -date) || a.href.localeCompare(b.href);
  });
}
