import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {access, mkdir, mkdtemp, readdir, rename} from 'node:fs/promises';
import {dirname, join} from 'node:path';

const cache = join('node_modules', '.cache');
const next = join(cache, 'blog-preview-next');
const live = 'build';
await access(join(next, 'index.html'));
if (existsSync(join(next, 'docs'))) throw new Error('Refusing to serve local docs in the public preview');

// Publish new chunks before the HTML that references them. Compare content
// for stable filenames, even when file size and timestamps match.
await mkdir(join(live, 'assets'), {recursive: true});
execFileSync('rsync', ['-a', next + '/assets/', live + '/assets/']);
execFileSync('rsync', ['-ac', '--exclude=/assets/', next + '/', live + '/']);

// Move obsolete paths out of the served tree, including old lazy JS chunks.
// A plain additive rsync leaves retired pages reachable at their old URLs.
let backup;
async function isolateOldFiles(relative) {
  const expected = new Set(await readdir(join(next, relative)));
  for (const entry of await readdir(join(live, relative), {withFileTypes: true})) {
    const path = join(relative, entry.name);
    if (!expected.has(entry.name)) {
      backup ??= await mkdtemp(join(cache, 'preview-retired-'));
      await mkdir(dirname(join(backup, path)), {recursive: true});
      await rename(join(live, path), join(backup, path));
    } else if (entry.isDirectory()) {
      await isolateOldFiles(path);
    }
  }
}
await isolateOldFiles('');
