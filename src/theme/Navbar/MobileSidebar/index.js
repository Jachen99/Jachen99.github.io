import React, {useEffect} from 'react';
import {useNavbarMobileSidebar} from '@docusaurus/theme-common/internal';
import MobileSidebar from '@theme-original/Navbar/MobileSidebar';

export default function MobileNavigation(props) {
  const {shown, toggle} = useNavbarMobileSidebar();

  useEffect(() => {
    if (!shown) return;
    const trigger = document.querySelector('.navbar__toggle');
    const drawer = document.querySelector('.navbar-sidebar');
    const close = drawer?.querySelector('.navbar-sidebar__close');
    if (!drawer || !close) return;
    close.focus({preventScroll: true});

    function handleKey(event) {
      if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        toggle();
        trigger?.focus({preventScroll: true});
      } else if (event.key === 'Tab') {
        // The document tree can switch to the main menu while the drawer
        // stays open. Only include controls in the currently visible panel.
        const items = [...drawer.querySelectorAll('a[href], button:not(:disabled)')]
          .filter(el => el.tabIndex >= 0 && el.offsetWidth && getComputedStyle(el).visibility === 'visible');
        const first = items[0];
        const last = items.at(-1);
        if (!drawer.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      if (document.activeElement === close) trigger?.focus({preventScroll: true});
    };
  }, [shown, toggle]);

  return <MobileSidebar {...props} />;
}
