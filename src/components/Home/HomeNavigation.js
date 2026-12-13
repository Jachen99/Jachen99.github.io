import {createContext, useEffect, useState} from 'react';

export const homeSections = ['about', 'skills', 'human', 'notes'];
export const CurrentSection = createContext(null);

export function useCurrentSection() {
  const [current, setCurrent] = useState(homeSections[0]);

  useEffect(() => {
    const sections = homeSections.map(id => document.getElementById(id)).filter(Boolean).reverse();
    const navbar = document.querySelector('.navbar');

    function update() {
      // Use a reading line below the sticky header, even on short screens.
      const line = Math.max((navbar?.offsetHeight ?? 0) + 1, window.innerHeight / 4);
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      const active = atEnd ? sections[0] : sections.find(section =>
        section.getBoundingClientRect().top <= line);
      setCurrent(active?.id ?? homeSections[0]);
    }

    update();
    window.addEventListener('scroll', update, {passive: true});
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return current;
}
