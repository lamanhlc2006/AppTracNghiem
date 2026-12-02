// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppRouter } from './router';
import { STRINGS } from './lib/strings';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('AppRouter', () => {
  it('renders library on default route and navigates via hash URLs', () => {
    render(<AppRouter />);
    expect(screen.getByRole('heading', { name: STRINGS.pages.library })).toBeInTheDocument();

    const statsLinks = screen.getAllByRole('link', { name: STRINGS.nav.stats });
    fireEvent.click(statsLinks[0]!);
    expect(window.location.hash).toBe('#/stats');
    expect(screen.getByRole('heading', { name: STRINGS.pages.stats })).toBeInTheDocument();

    const settingsLinks = screen.getAllByRole('link', { name: STRINGS.nav.settings });
    fireEvent.click(settingsLinks[0]!);
    expect(window.location.hash).toBe('#/settings');
    expect(screen.getByRole('heading', { name: STRINGS.pages.settings })).toBeInTheDocument();
  });

  it('renders 404 page on unknown route', () => {
    window.location.hash = '#/unknown-route';
    render(<AppRouter />);
    expect(screen.getByRole('heading', { name: STRINGS.pages.notFoundTitle })).toBeInTheDocument();
  });
});
