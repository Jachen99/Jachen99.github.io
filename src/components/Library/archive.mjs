import {words} from './search.mjs';

// Catalog dates are UTC calendar days. Keep source order for same-day posts.
export function archiveYears(catalog, query = '') {
  const terms = words(query);
  const posts = catalog.filter(post => {
    const text = [post.title, post.category, ...post.tags].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  posts.sort((a, b) => b.date.localeCompare(a.date));

  const groups = new Map();
  for (const post of posts) {
    const year = post.date.slice(0, 4);
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(post);
  }
  return Array.from(groups, ([year, posts]) => ({year, posts}));
}
