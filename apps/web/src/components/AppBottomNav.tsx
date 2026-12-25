'use client';

import { Icon } from '@daynori/ui-web';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useFeatureNavigation } from '../navigation/useFeatureNavigation';
import { NoriMark } from '../nori/NoriChat';
import { useNori } from '../nori/NoriContext';
import { TourTarget } from '../tours/TourTarget';

function navTourTargetId(href: string): string {
  if (href === '/' || href.startsWith('/today')) return 'shell.nav.today';
  if (href.startsWith('/plan')) return 'shell.nav.plan';
  if (href.startsWith('/library')) return 'shell.nav.library';
  if (href.startsWith('/journal')) return 'shell.nav.journal';
  return `shell.nav.${href.replace(/^\//, '').replace(/\//g, '.') || 'home'}`;
}

/** Phone navigation. Nori sits in the middle, under the thumb, on every screen. */
export const AppBottomNav: React.FC = () => {
  const pathname = usePathname();
  const { primaryTabs } = useFeatureNavigation();
  const nori = useNori();

  const links = primaryTabs.map((tab) => {
    const isActive = pathname === tab.webPath || pathname.startsWith(`${tab.webPath}/`);
    return (
      <TourTarget key={tab.webPath} id={navTourTargetId(tab.webPath)}>
        <Link href={tab.webPath} aria-current={isActive ? 'page' : undefined} className="dn-tab">
          <Icon name={tab.icon} size={22} />
          <span className="daynori-bottom-nav-label">{tab.label}</span>
        </Link>
      </TourTarget>
    );
  });
  const middle = Math.ceil(links.length / 2);

  return (
    <nav role="navigation" aria-label="Main" className="mobile-only dn-bottom-nav">
      {links.slice(0, middle)}
      <button
        type="button"
        className="dn-tab dn-tab-nori"
        data-testid="nav-nori-btn"
        aria-label="Tell Nori"
        onClick={() => nori.open()}
      >
        <NoriMark size={30} />
      </button>
      {links.slice(middle)}
    </nav>
  );
};
