// Only the local preview command loads this config. Keep the public config
// independent of environment flags and the private preview output directory.
import publicSite from './docusaurus.config.js';

const [[preset, options]] = publicSite.presets;

export default {
  ...publicSite,
  noIndex: true,
  presets: [[preset, {
    ...options,
    docs: {sidebarPath: './sidebars.js'},
    sitemap: false,
  }]],
};
