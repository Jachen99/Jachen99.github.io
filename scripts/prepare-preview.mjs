import {readdir, rename, rmdir} from 'node:fs/promises';
import {join} from 'node:path';

// Docusaurus serve checks paths with extensions as files first. A directory
// ending in a date such as 2024.01.02 then masks its own index.html. Only in
// the local preview, use the other clean-URL form supported by serve-handler.
const root = join('node_modules', '.cache', 'local-docs', 'docs');
const entries = await readdir(root, {recursive: true, withFileTypes: true}).catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
for (const entry of entries) {
  if (!entry.isDirectory() || !/\.\d+$/.test(entry.name)) continue;
  const dir = join(entry.parentPath, entry.name);
  const files = await readdir(dir, {withFileTypes: true});
  if (files.length !== 1 || files[0].name !== 'index.html' || !files[0].isFile()) continue;
  await rename(join(dir, 'index.html'), dir + '.html');
  await rmdir(dir); // Only the empty generated page directory.
}
