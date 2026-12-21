import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { appRoutes } from '@/app/router/router';
import * as organizerClientModule from '@/lib/supabase/organizerClient';
import * as publicClientModule from '@/lib/supabase/publicClient';

afterEach(() => {
  vi.restoreAllMocks();
  organizerClientModule.resetOrganizerSupabaseClientForTests();
  publicClientModule.resetPublicSupabaseClientForTests();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function renderRoute(initialPath: string) {
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [initialPath],
  });
  return {
    router,
    ...render(
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>,
    ),
  };
}

describe('appRoutes portal boundaries & organizer isolation (P0-AC01, P1-AC06, P1-AC14)', () => {
  it('renders PublicHomePage inside PublicLayout on / without initializing organizerClient', () => {
    renderRoute('/');
    expect(screen.getByTestId('public-shell')).toBeInTheDocument();
    expect(screen.getByTestId('route-public-home')).toBeInTheDocument();
    expect(screen.queryByTestId('organizer-shell')).not.toBeInTheDocument();
    expect(organizerClientModule.hasInitializedOrganizerSupabaseClient()).toBe(false);
  });

  it('redirects unauthenticated /app visits to /app/login inside OrganizerLayout', async () => {
    vi.spyOn(organizerClientModule, 'getOrganizerSupabaseClient').mockReturnValue(null);
    const { router } = renderRoute('/app');

    expect(await screen.findByTestId('organizer-shell')).toBeInTheDocument();
    expect(await screen.findByTestId('route-organizer-login')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/login');
    expect(router.state.location.search).toBe('');
    expect(screen.queryByTestId('public-shell')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated /app/settings visits to /app/login with encoded redirectTo', async () => {
    vi.spyOn(organizerClientModule, 'getOrganizerSupabaseClient').mockReturnValue(null);
    const { router } = renderRoute('/app/settings?tab=members');

    expect(await screen.findByTestId('route-organizer-login')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/login');
    expect(router.state.location.search).toBe('?redirectTo=%2Fapp%2Fsettings%3Ftab%3Dmembers');
  });

  it('redirects unauthenticated /app/weddings/:weddingId deep links to /app/login with encoded redirectTo (P2-AC11)', async () => {
    vi.spyOn(organizerClientModule, 'getOrganizerSupabaseClient').mockReturnValue(null);
    const { router } = renderRoute('/app/weddings/11111111-2222-4333-8444-555555555555');

    expect(await screen.findByTestId('route-organizer-login')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/login');
    expect(router.state.location.search).toBe(
      '?redirectTo=%2Fapp%2Fweddings%2F11111111-2222-4333-8444-555555555555',
    );
  });

  it('redirects unauthenticated /app/weddings/:weddingId/builder deep links to /app/login with encoded redirectTo (P4-AC08, P4-AC09)', async () => {
    vi.spyOn(organizerClientModule, 'getOrganizerSupabaseClient').mockReturnValue(null);
    const { router } = renderRoute('/app/weddings/11111111-2222-4333-8444-555555555555/builder');

    expect(await screen.findByTestId('route-organizer-login')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/login');
    expect(router.state.location.search).toBe(
      '?redirectTo=%2Fapp%2Fweddings%2F11111111-2222-4333-8444-555555555555%2Fbuilder',
    );
    expect(organizerClientModule.hasInitializedOrganizerSupabaseClient()).toBe(false);
  });

  it('redirects unauthenticated /app/weddings/:weddingId/guests deep links to /app/login with encoded redirectTo (P6-AC07, P6-AC11)', async () => {
    vi.spyOn(organizerClientModule, 'getOrganizerSupabaseClient').mockReturnValue(null);
    const { router } = renderRoute('/app/weddings/11111111-2222-4333-8444-555555555555/guests');

    expect(await screen.findByTestId('route-organizer-login')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/login');
    expect(router.state.location.search).toBe(
      '?redirectTo=%2Fapp%2Fweddings%2F11111111-2222-4333-8444-555555555555%2Fguests',
    );
    expect(organizerClientModule.hasInitializedOrganizerSupabaseClient()).toBe(false);
  });

  it('redirects unauthenticated /app/weddings/:weddingId/rsvps deep links to /app/login with encoded redirectTo (P7-AC07, P7-AC10)', async () => {
    vi.spyOn(organizerClientModule, 'getOrganizerSupabaseClient').mockReturnValue(null);
    const { router } = renderRoute('/app/weddings/11111111-2222-4333-8444-555555555555/rsvps');

    expect(await screen.findByTestId('route-organizer-login')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/login');
    expect(router.state.location.search).toBe(
      '?redirectTo=%2Fapp%2Fweddings%2F11111111-2222-4333-8444-555555555555%2Frsvps',
    );
    expect(organizerClientModule.hasInitializedOrganizerSupabaseClient()).toBe(false);
  });

  it('renders safe unavailable state on /w/test without initializing organizerClient', async () => {
    vi.spyOn(publicClientModule, 'getPublicSupabaseClient').mockReturnValue(null);
    renderRoute('/w/test');
    expect(await screen.findByTestId('public-shell')).toBeInTheDocument();
    expect(await screen.findByTestId('route-public-wedding')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /invitation not yet available/i }),
    ).toBeInTheDocument();
    expect(organizerClientModule.hasInitializedOrganizerSupabaseClient()).toBe(false);
  });

  it('renders invalid link notice for malformed slugs without echoing unsanitized input', async () => {
    const malformedSlug = 'INVALID_SLUG_999';
    renderRoute(`/w/${malformedSlug}`);
    expect(
      await screen.findByRole('heading', { name: /invalid wedding link/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(malformedSlug))).not.toBeInTheDocument();
    expect(organizerClientModule.hasInitializedOrganizerSupabaseClient()).toBe(false);
  });

  it('renders Guest RSVP Access shell on /i/:token without echoing the raw token or touching organizer auth (P6-AC10, P6-AC11)', async () => {
    vi.spyOn(publicClientModule, 'getPublicSupabaseClient').mockReturnValue(null);
    const rawToken = 'guest-private-token-do-not-echo-8472';
    const { container } = renderRoute(`/i/${rawToken}`);
    expect(await screen.findByTestId('public-shell')).toBeInTheDocument();
    expect(await screen.findByTestId('route-public-invitation')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain(rawToken);
    expect(organizerClientModule.hasInitializedOrganizerSupabaseClient()).toBe(false);
  });

  it('renders NotFoundPage on unmatched paths without initializing organizerClient', () => {
    renderRoute('/nonexistent-route');
    expect(screen.getByTestId('route-not-found')).toBeInTheDocument();
    expect(organizerClientModule.hasInitializedOrganizerSupabaseClient()).toBe(false);
  });

  it('renders RouteErrorBoundary instead of React Router developer error screen and redacts /i/:token', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rawToken = 'secret-guest-token-999999999999';
    const rawMessage = `Failed loading chunk for /i/${rawToken}?ref=messenger`;

    try {
      const publicRootRoute = appRoutes[0];
      const router = createMemoryRouter(
        [
          {
            element: publicRootRoute?.element,
            ErrorBoundary: publicRootRoute?.ErrorBoundary,
            HydrateFallback: publicRootRoute?.HydrateFallback,
            children: [
              {
                path: '/i/:token',
                lazy: async () => {
                  throw new SyntaxError(rawMessage);
                },
              },
            ],
          },
        ],
        {
          initialEntries: [`/i/${rawToken}`],
        },
      );

      const { container } = render(
        <AppProviders>
          <RouterProvider router={router} />
        </AppProviders>,
      );

      expect(await screen.findByTestId('route-error-boundary')).toBeInTheDocument();
      expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();
      expect(container.textContent).not.toContain('Unexpected Application Error!');
      expect(container.textContent).not.toContain('Hey developer');
      expect(container.innerHTML).not.toContain(rawToken);
      expect(container.innerHTML).not.toContain('Failed loading chunk');

      const loggedOutput = consoleSpy.mock.calls.map((args) => JSON.stringify(args)).join(' ');
      expect(loggedOutput).not.toContain(rawToken);
      expect(loggedOutput).toContain('/i/[REDACTED_TOKEN]');
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
