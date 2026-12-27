'use client';

import { Icon } from '@daynori/ui-web';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useFeatureNavigation } from '../navigation/useFeatureNavigation';
import { TourTarget } from '../tours/TourTarget';

interface NavEntry {
  href: string;
  label: string;
  icon: string;
}

function tourTargetId(href: string): string {
  if (href === '/features') return 'shell.all-features';
  return `shell.nav.${href === '/' || href === '/today' ? 'today' : href.slice(1)}`;
}

/** Desktop navigation: the main places, anything pinned, then two quiet utility links. */
export const AppSidebar: React.FC = () => {
  const pathname = usePathname();
  const { primaryTabs, pins, isOperator } = useFeatureNavigation();

  const renderLink = (item: NavEntry) => {
    const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <TourTarget key={item.href + item.label} id={tourTargetId(item.href)}>
        <Link
          href={item.href}
          aria-current={isActive ? 'page' : undefined}
          className="dn-side-link"
        >
          <Icon name={item.icon} size={20} />
          <span>{item.label}</span>
        </Link>
      </TourTarget>
    );
  };

  const places = [...primaryTabs, ...pins].map((entry) => ({
    href: entry.webPath,
    label: entry.label,
    icon: entry.icon,
  }));
  const utilities: NavEntry[] = [
    { href: '/features', label: 'All features', icon: 'sliders' },
    { href: '/settings', label: 'Settings', icon: 'settings' },
    { href: '/help', label: 'Help', icon: 'help' },
    ...(isOperator ? [{ href: '/developer', label: 'Developer', icon: 'code' }] : []),
  ];

  return (
    <nav
      role="navigation"
      aria-label="Desktop Navigation"
      className="desktop-only sidebar-expanded dn-sidebar"
    >
      <div>{places.map(renderLink)}</div>
      <div>{utilities.map(renderLink)}</div>
    </nav>
  );
};
