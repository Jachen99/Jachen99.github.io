import React from 'react';
import Heading from '@theme/Heading';
import Tag from '@theme/Tag';

// Node and the visitor's browser may use different default locales. Render
// identical groups for both the static HTML and the first client render.
const order = new Intl.Collator('zh-Hans-CN');

export default function TagsListByLetter({tags}) {
  const groups = new Map();
  const entries = Object.values(tags).sort((a, b) =>
    order.compare(a.label, b.label) || order.compare(a.permalink, b.permalink));
  for (const tag of entries) {
    const letter = tag.label[0].toUpperCase();
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter).push(tag);
  }

  return (
    <section className="margin-vert--lg">
      {[...groups].map(([letter, items]) => (
        <article key={letter}>
          <Heading as="h2" id={letter}>{letter}</Heading>
          <ul className="clean-list margin-bottom--md" style={{display: 'flex', flexWrap: 'wrap', gap: 14}}>
            {items.map(tag => (
              <li key={tag.permalink}>
                <Tag {...tag} />
              </li>
            ))}
          </ul>
          <hr />
        </article>
      ))}
    </section>
  );
}
