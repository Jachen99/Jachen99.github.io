import React, {useContext} from 'react';
import NavbarNavLink from '@theme-original/NavbarItem/NavbarNavLink';
import {CurrentSection, homeSections} from '@site/src/components/Home/HomeNavigation';

const symbols = {
  '/#about': 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-11 12v-1a7 5 0 0 1 14 0v1',
  '/#skills': 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  '/#human': 'M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m5-2v2',
  '/#notes': 'm14 5 5 5M4 20l5-1L21 7l-5-5L4 14zM13 20h8',
  '/blog': 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
};

function menuLabel({label, href, to, className}) {
  if (!className?.split(' ').includes('menu__link')) return label;
  const path = symbols[to || href] || 'M8 6l-6 6 6 6m8-12 6 6-6 6m-2-15-4 18';
  return (
    <>
      <svg className="nav-symbol" width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"
        stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={path} />
      </svg>
      {label}
    </>
  );
}

export default function SectionLink(props) {
  const current = useContext(CurrentSection);
  const label = menuLabel(props);
  const id = props.href?.startsWith('/#') && props.href.slice(2);
  if (!current || !homeSections.includes(id)) return <NavbarNavLink {...props} label={label} />;

  function navigate(event) {
    props.onClick?.(event);
    // The router scrolls to the section but leaves keyboard focus in the navbar.
    if (event.detail === 0 && !event.defaultPrevented &&
        !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      document.getElementById(id)?.querySelector('h1, h2')?.focus({preventScroll: true});
    }
  }

  return (
    <NavbarNavLink
      {...props}
      label={label}
      onClick={navigate}
      aria-current={id === current ? 'location' : undefined}
    />
  );
}
