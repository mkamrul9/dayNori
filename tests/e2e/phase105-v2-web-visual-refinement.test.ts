import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('Phase 105: Web/PWA Visual Refinement and Modern Interface E2E Evidence', () => {
  const phase105Dir = path.join(repoRoot, 'artifacts/phase105');
  const manifestBeforePath = path.join(phase105Dir, 'capture-manifest-before.json');
  const manifestAfterPath = path.join(phase105Dir, 'capture-manifest-after.json');
  const reportPath = path.join(phase105Dir, 'visual-comparison-report.md');
  const summaryPath = path.join(phase105Dir, 'evidence-summary.json');

  interface Manifest {
    phase: string;
    mode: string;
    timestamp: string;
    viewports: Array<{ name: string; width: number; height: number; isMobile: boolean }>;
    themes: string[];
    screens: string[];
    captures: Array<{
      screen: string;
      viewport: string;
      width: number;
      height: number;
      theme: string;
      filename: string;
      sha256: string;
      bytes: number;
      horizontalOverflow: boolean;
    }>;
  }

  it('verifies baseline and post-refinement capture manifests and evidence files', () => {
    expect(fs.existsSync(manifestBeforePath)).toBe(true);
    expect(fs.existsSync(manifestAfterPath)).toBe(true);
    expect(fs.existsSync(reportPath)).toBe(true);
    expect(fs.existsSync(summaryPath)).toBe(true);

    const manifestBefore = JSON.parse(fs.readFileSync(manifestBeforePath, 'utf8')) as Manifest;
    const manifestAfter = JSON.parse(fs.readFileSync(manifestAfterPath, 'utf8')) as Manifest;

    expect(manifestBefore.phase).toBe('105');
    expect(manifestAfter.phase).toBe('105');
    expect(manifestBefore.mode).toBe('before');
    expect(manifestAfter.mode).toBe('after');

    const expectedScreens = [
      'today',
      'plan',
      'library',
      'journal',
      'settings',
      'create',
      'menus',
      'assistant',
    ];
    expect(manifestBefore.screens).toEqual(expectedScreens);
    expect(manifestAfter.screens).toEqual(expectedScreens);

    const expectedViewports = [
      'desktop-1280',
      'mobile-412',
      'mobile-390',
      'mobile-360',
      'mobile-320',
    ];
    expect(manifestBefore.viewports.map((v) => v.name)).toEqual(expectedViewports);
    expect(manifestAfter.viewports.map((v) => v.name)).toEqual(expectedViewports);

    expect(manifestBefore.themes).toEqual(['light', 'dark']);
    expect(manifestAfter.themes).toEqual(['light', 'dark']);

    // 8 screens * 5 viewports * 2 themes = 80 captures
    expect(manifestBefore.captures.length).toBe(80);
    expect(manifestAfter.captures.length).toBe(80);

    // Verify all files exist on disk and have non-zero size
    for (const capture of manifestBefore.captures) {
      const filePath = path.join(phase105Dir, 'screenshots/before', capture.filename);
      expect(fs.existsSync(filePath)).toBe(true);
      const stat = fs.statSync(filePath);
      expect(stat.size).toBeGreaterThan(10000);
      expect(capture.horizontalOverflow).toBe(false);
    }

    for (const capture of manifestAfter.captures) {
      const filePath = path.join(phase105Dir, 'screenshots/after', capture.filename);
      expect(fs.existsSync(filePath)).toBe(true);
      const stat = fs.statSync(filePath);
      expect(stat.size).toBeGreaterThan(10000);
      expect(capture.horizontalOverflow).toBe(false);
    }
  });

  it('verifies visual comparison report covers all screens and viewports', () => {
    const report = fs.readFileSync(reportPath, 'utf8');
    expect(report).toContain('Executive Summary');
    expect(report).toContain('2.1 Today View');
    expect(report).toContain('2.2 Plan View');
    expect(report).toContain('2.3 Library View');
    expect(report).toContain('2.4 Journal View');
    expect(report).toContain('2.5 Create Menu & Dialog');
    expect(report).toContain('2.6 Navigation Chrome: Header, Sidebar, Bottom Nav');
    expect(report).toContain('2.7 Settings View');
    expect(report).toContain('2.8 Ask Nori Assistant Drawer');
    expect(report).toContain('320px');
    expect(report).toContain('412px');
    expect(report).toContain('1280px');
    expect(report).toContain('WCAG 2.2 AA');
  });

  it('verifies evidence summary records blocked release status and standing gates', () => {
    const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8')) as {
      phase: string;
      status: string;
      visualEvidence: { totalScreenshotsBefore: number; totalScreenshotsAfter: number };
      blockingGates: Array<{ gate: string }>;
    };

    expect(summary.phase).toBe('105');
    expect(summary.status).toBe('blocked');
    expect(summary.visualEvidence.totalScreenshotsBefore).toBe(80);
    expect(summary.visualEvidence.totalScreenshotsAfter).toBe(80);

    const gateNames = summary.blockingGates.map((g) => g.gate);
    expect(gateNames).toContain('OWNER-RELEASE-AUTH');
    expect(gateNames).toContain('DEF-V2-001');
    expect(gateNames).toContain('DEF-V2-008');
    expect(gateNames).toContain('DEF-V2-013');
  });

  // The four checks below describe the current shell (Phase 132), which moved these styles
  // from inline props to shell.css. The captures above remain the Phase 105 record.
  const readWeb = (file: string) =>
    fs.readFileSync(path.join(repoRoot, 'apps/web/src', file), 'utf8');
  const rule = (selector: string) => {
    const css = readWeb('app/shell.css');
    const start = css.indexOf(`\n${selector} {`);
    expect(start, `missing ${selector}`).toBeGreaterThan(-1);
    return css.slice(start, css.indexOf('}', start));
  };

  it('verifies AppHeader calm navigation, ghost buttons, and one prominent action', () => {
    const content = readWeb('components/AppHeader.tsx');
    expect(content).toContain('dn-primary-button');
    expect(content).toContain('aria-label="Search items (Shortcut /)"');
    expect(content).toContain('aria-label="Create item (Shortcut C)"');

    expect(rule('.dn-icon-button')).toContain('background: none');
    expect(rule('.dn-icon-button')).toContain('min-width: 44px');
    expect(rule('.dn-icon-button')).toContain('min-height: 44px');
    expect(rule('.dn-primary-button')).toContain('background: var(--dn-action)');
    expect(rule('.dn-primary-button')).toContain('color: var(--dn-action-label)');
  });

  it('verifies AppBottomNav height, touch targets, and current-page state', () => {
    const content = readWeb('components/AppBottomNav.tsx');
    expect(content).toContain("aria-current={isActive ? 'page' : undefined}");
    expect(content).toContain('daynori-bottom-nav-label');
    expect(content).toContain('aria-label="Tell Nori"');

    expect(rule('.dn-bottom-nav')).toContain('min-height: var(--daynori-bottom-nav-height)');
    expect(rule('.dn-tab')).toContain('min-height: 56px');
    expect(rule(".dn-tab[aria-current='page']")).toContain('color: var(--dn-action)');
  });

  it('verifies AppSidebar touch targets and current-page state', () => {
    expect(readWeb('components/AppSidebar.tsx')).toContain(
      "aria-current={isActive ? 'page' : undefined}"
    );
    expect(rule('.dn-side-link')).toContain('min-height: 44px');
    expect(rule(".dn-side-link[aria-current='page']")).toContain(
      'background: var(--dn-action-subtle)'
    );
  });

  it('verifies TodayView opens with Nori and shows plain rows, not stat cards', () => {
    const content = readWeb('components/TodayView.tsx');
    expect(content).toContain('id="today-heading"');
    expect(content).toContain('NoriComposer');
    expect(content).toContain('dn-row-title');
    expect(content.indexOf('<NoriComposer')).toBeLessThan(
      content.indexOf('className="dn-sections"')
    );
  });

  it('verifies Settings page unified card structure and Library clean search', () => {
    const settingsPath = path.join(repoRoot, 'apps/web/src/app/settings/page.tsx');
    const libraryPath = path.join(repoRoot, 'apps/web/src/app/library/page.tsx');

    const settingsContent = fs.readFileSync(settingsPath, 'utf8');
    const libraryContent = fs.readFileSync(libraryPath, 'utf8');

    // Settings consolidated card
    expect(settingsContent).toContain('SETTINGS_GROUPS.map((group, index)');
    expect(settingsContent).toContain(
      "borderBottom: isLast ? 'none' : `1px solid ${palette.border.subtle}`"
    );

    // Library clean search and bullet separator
    expect(libraryContent).toContain('placeholder="Search notes and folders..."');
    expect(libraryContent).toContain('·');
  });
});
