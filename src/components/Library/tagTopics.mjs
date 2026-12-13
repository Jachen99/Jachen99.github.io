import {words} from './search.mjs';

// Group by the original URL, since different tags can share the same name.
const topics = [
  {name: '后端与中间件', icon: 'java', slugs: ['redis', 'zhongjianjian', 'java', 'rocketmq', 'backend']},
  {name: '数据库与检索', icon: 'data', slugs: ['mysql', 'shujuku', 'mongodb', 'elasticsearch', 'sharding-jdbc', 'database']},
  {name: '服务治理', icon: 'engineering', slugs: ['nacos', 'ribbon', 'sentinel', 'xxl-job', 'zhucezhongxin', 'fuzongbanlian']},
  {name: '应用安全', icon: 'stability', slugs: ['secure', '安全', 'https', 'sentinel/spring-security']},
  {name: '系统与运维', icon: 'build', slugs: ['linux', 'nginx', 'guc', 'oss', 'my-bug']},
  {name: '工具与实践', icon: 'ai', slugs: ['data-processing', 'easy-excel', 'wenjian-gongju', 'torna', 'blog-tag', 'seo']},
];

const labels = new Map([
  ['secure', '安全开发'], ['安全', '安全测试'], ['database', '数据库检索'],
  ['https', 'HTTPS'], ['xxl-job', 'XXL-JOB'], ['my-bug', '问题排查'],
]);

function slugOf(tag) {
  return tag.permalink.replace(/^.*?\/blog\/tags\//, '').replace(/\/$/, '');
}

export function tagLabel(tag) {
  return labels.get(slugOf(tag)) ?? tag.label;
}

export function groupTags(tags, query = '') {
  const terms = words(query);
  const remaining = new Map();
  for (const tag of Object.values(tags)) {
    const label = tagLabel(tag);
    const text = (label + ' ' + tag.label).toLowerCase();
    if (terms.every(term => text.includes(term))) {
      remaining.set(slugOf(tag), {...tag, label});
    }
  }
  const groups = topics.map(({name, icon, slugs}) => {
    const items = slugs.map(slug => remaining.get(slug)).filter(Boolean);
    for (const slug of slugs) remaining.delete(slug);
    return {name, icon, items};
  });
  if (remaining.size) groups.push({name: '其他', icon: 'core', items: [...remaining.values()]});
  return groups.filter(group => group.items.length);
}
