import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InvitationRenderer } from '@/features/design/components/InvitationRenderer';
import { createStarterInvitationDocument } from '@/features/design/registry/sectionRegistry';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function buildRoyalBotanicalDoc() {
  const base = createStarterInvitationDocument({
    presetId: 'royal_botanical',
    dressCode: 'Dress in Comfort & Joy',
    wedding: {
      title: 'Sherwin & Jelly',
      partnerOneName: 'Sherwin',
      partnerTwoName: 'Jelly',
      slug: 'sherwin-jelly-2027',
      eventDate: '2027-01-25',
      venueName: "La Terrazzas by Loiza's",
      venueLocation: 'Malaybalay City, Bukidnon',
      timezone: 'Asia/Manila',
      rsvpDeadline: '2026-12-20T15:59:00.000Z',
      isRsvpOpen: true,
    },
  });

  return {
    ...base,
    sections: base.sections.map((section) => {
      if (section.sectionType === 'dress_code') {
        return {
          ...section,
          isVisible: true,
          content: {
            ...section.content,
            swatchHexes: ['#3E4C30', '#7E8E72', '#DDD6C3', '#EFE094'],
          },
        };
      }
      if (section.sectionType === 'venue_travel') {
        return {
          ...section,
          content: {
            ...section.content,
            mapUrl: 'https://maps.google.com/?q=Malaybalay+City+Bukidnon',
          },
        };
      }
      return section;
    }),
  };
}

describe('Royal Botanical Envelope Theme (<InvitationRenderer />)', () => {
  it('renders the interactive envelope cover on page mode, transitions smoothly into the detailed letter view, and allows replaying the envelope', () => {
    vi.useFakeTimers();
    const doc = buildRoyalBotanicalDoc();

    render(
      <InvitationRenderer
        document={doc}
        viewportMode="desktop"
        backdropMode="page"
        household={{ displayName: 'The Reyes Family', maxAttendees: 2 }}
      />,
    );

    // 1. Starts in closed envelope state
    const stage = screen.getByTestId('royal-botanical-envelope-stage');
    expect(stage).toHaveAttribute('data-envelope-phase', 'closed');
    expect(stage).toHaveTextContent('YOU ARE CORDIALLY INVITED TO THE WEDDING OF');
    expect(stage).not.toHaveTextContent('Together with their families');
    expect(screen.getByTestId('royal-botanical-sliding-letter')).toHaveTextContent(
      'THE WEDDING OF',
    );
    expect(screen.getByTestId('envelope-household-greeting')).toHaveTextContent(
      'For The Reyes Family',
    );
    expect(screen.getByTestId('wax-seal-monogram')).toHaveTextContent('S&J');
    expect(screen.getByTestId('wax-seal-initial-first')).toHaveTextContent('S');
    expect(screen.getByTestId('wax-seal-ampersand')).toHaveTextContent('&');
    expect(screen.getByTestId('wax-seal-initial-second')).toHaveTextContent('J');
    expect(screen.getByTestId('royal-botanical-falling-petals')).toBeInTheDocument();
    expect(screen.queryByTestId('royal-botanical-letter-view')).not.toBeInTheDocument();

    // 2. Click 1 -> opening -> sliding -> rests in 'open' state so user can read the letter
    fireEvent.click(screen.getByTestId('royal-botanical-envelope-button'));
    expect(screen.getByTestId('royal-botanical-envelope-stage')).toHaveAttribute(
      'data-envelope-phase',
      'opening',
    );

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByTestId('royal-botanical-envelope-stage')).toHaveAttribute(
      'data-envelope-phase',
      'sliding',
    );

    act(() => {
      vi.advanceTimersByTime(650);
    });
    expect(screen.getByTestId('royal-botanical-envelope-stage')).toHaveAttribute(
      'data-envelope-phase',
      'open',
    );
    expect(screen.getByText('Tap to View Invitation')).toBeInTheDocument();
    expect(screen.queryByTestId('royal-botanical-letter-view')).not.toBeInTheDocument();

    // Wait longer without a second click -> stays in 'open' state
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('royal-botanical-envelope-stage')).toHaveAttribute(
      'data-envelope-phase',
      'open',
    );
    expect(screen.queryByTestId('royal-botanical-letter-view')).not.toBeInTheDocument();

    // 3. Click 2 -> smooth letter zoom-in -> full detailed page
    fireEvent.click(screen.getByTestId('royal-botanical-envelope-button'));
    expect(screen.getByTestId('royal-botanical-envelope-stage')).toHaveAttribute(
      'data-envelope-phase',
      'zooming',
    );

    act(() => {
      vi.advanceTimersByTime(750);
    });

    // 4. Detailed letter page is now revealed
    expect(screen.getByTestId('royal-botanical-letter-view')).toBeInTheDocument();
    expect(screen.getByTestId('royal-botanical-topbar')).toBeInTheDocument();
    expect(screen.getByTestId('invitation-hero-headline')).toHaveTextContent('Sherwin');
    expect(screen.getByTestId('invitation-hero-headline')).toHaveTextContent('Jelly');
    expect(screen.getByTestId('rb-reserved-seats-pill')).toHaveTextContent(
      'WE HAVE RESERVED 2 SEATS IN YOUR HONOR',
    );
    expect(screen.getByText('Joyfully invite you to celebrate their wedding')).toBeInTheDocument();
    expect(screen.getByText('Especially for The Reyes Family')).toBeInTheDocument();
    expect(screen.getByTestId('rb-countdown-rings')).toBeInTheDocument();
    expect(screen.getByTestId('royal-botanical-footer')).toHaveTextContent('Sherwin & Jelly');
    expect(screen.getByTestId('royal-botanical-footer')).toHaveTextContent('JANUARY 25, 2027');

    // 4. Clicking ENVELOPE in the top bar replays the closed envelope
    fireEvent.click(screen.getByTestId('royal-botanical-replay-envelope'));
    expect(screen.getByTestId('royal-botanical-envelope-stage')).toHaveAttribute(
      'data-envelope-phase',
      'closed',
    );
  });

  it('keeps envelope and letter containers transparent when background media is configured so the background image or video is visible', () => {
    const baseDoc = buildRoyalBotanicalDoc();
    const docWithBg = {
      ...baseDoc,
      theme: {
        ...baseDoc.theme,
        tokenOverrides: {
          ...baseDoc.theme.tokenOverrides,
          backgroundImageUrl:
            'https://example.supabase.co/storage/v1/object/public/wedding-assets/bg.jpg',
        },
      },
    };

    const { unmount } = render(
      <InvitationRenderer document={docWithBg} viewportMode="desktop" backdropMode="page" />,
    );

    expect(screen.getByTestId('invitation-background-image')).toBeInTheDocument();
    expect(screen.getByTestId('royal-botanical-envelope-stage')).toHaveClass('bg-transparent');
    expect(screen.getByTestId('royal-botanical-envelope-stage')).not.toHaveClass(
      'rb-envelope-backdrop',
    );
    unmount();

    render(<InvitationRenderer document={docWithBg} viewportMode="desktop" backdropMode="frame" />);
    expect(screen.getByTestId('royal-botanical-letter-view')).toHaveClass('bg-transparent');
    expect(screen.getByTestId('royal-botanical-letter-view')).not.toHaveClass('bg-[#F5F0E3]');
  });

  it('supports reversing monogram initial order and rendering bundled SJ monogram artwork across envelope and letter view', () => {
    const baseDoc = buildRoyalBotanicalDoc();
    const reversedOrderDoc = {
      ...baseDoc,
      theme: {
        ...baseDoc.theme,
        tokenOverrides: {
          ...baseDoc.theme.tokenOverrides,
          monogramOrder: 'partner_two_first' as const,
        },
      },
    };

    const { unmount } = render(
      <InvitationRenderer document={reversedOrderDoc} viewportMode="desktop" backdropMode="page" />,
    );
    expect(screen.getByTestId('wax-seal-monogram')).toHaveTextContent('J&S');
    expect(screen.getByTestId('wax-seal-initial-first')).toHaveTextContent('J');
    expect(screen.getByTestId('wax-seal-initial-second')).toHaveTextContent('S');
    unmount();

    const presetDoc = {
      ...baseDoc,
      theme: {
        ...baseDoc.theme,
        tokenOverrides: {
          ...baseDoc.theme.tokenOverrides,
          monogramPreset: 'sj_botanical_mark' as const,
        },
      },
    };

    const { unmount: unmountEnvelope } = render(
      <InvitationRenderer document={presetDoc} viewportMode="desktop" backdropMode="page" />,
    );
    expect(screen.getByTestId('wax-seal-monogram-image')).toBeInTheDocument();
    unmountEnvelope();

    const { unmount: unmountMark } = render(
      <InvitationRenderer document={presetDoc} viewportMode="desktop" backdropMode="frame" />,
    );
    expect(screen.getByTestId('rb-hero-monogram-image')).toBeInTheDocument();
    expect(screen.getByTestId('rb-footer-monogram-image')).toBeInTheDocument();
    unmountMark();

    const fullNamesDoc = {
      ...baseDoc,
      theme: {
        ...baseDoc.theme,
        tokenOverrides: {
          ...baseDoc.theme.tokenOverrides,
          monogramPreset: 'sj_botanical_full' as const,
        },
      },
    };
    render(
      <InvitationRenderer document={fullNamesDoc} viewportMode="desktop" backdropMode="frame" />,
    );

    const headline = screen.getByTestId('invitation-hero-headline');
    expect(within(headline).getByTestId('rb-hero-monogram-image')).toBeInTheDocument();
    expect(headline.querySelector('span.text-5xl')).toBeNull();
    expect(headline).toHaveTextContent('Sherwin & Jelly');

    const footer = screen.getByTestId('royal-botanical-footer');
    expect(within(footer).getByTestId('rb-footer-monogram-image')).toBeInTheDocument();
    expect(footer.querySelector('p.text-3xl')).toBeNull();
    expect(footer).toHaveTextContent('Sherwin & Jelly');
  });

  it('renders optional venue photos inside the Royal Botanical venue card when configured and hides the gallery when omitted', () => {
    const baseDoc = buildRoyalBotanicalDoc();
    const { unmount } = render(
      <InvitationRenderer document={baseDoc} viewportMode="desktop" backdropMode="frame" />,
    );
    expect(screen.queryByTestId('venue-photo-gallery')).not.toBeInTheDocument();
    unmount();

    const docWithVenuePhotos = {
      ...baseDoc,
      sections: baseDoc.sections.map((section) =>
        section.sectionType === 'venue_travel'
          ? {
              ...section,
              content: {
                ...section.content,
                images: [
                  {
                    id: 'venue-1',
                    url: 'https://example.supabase.co/storage/v1/object/public/wedding-assets/venue-1.jpg',
                    alt: 'Garden ceremony lawn',
                  },
                  {
                    id: 'venue-2',
                    url: 'https://example.supabase.co/storage/v1/object/public/wedding-assets/venue-2.jpg',
                    alt: 'Reception pavilion',
                  },
                  {
                    id: 'venue-3',
                    url: 'https://example.supabase.co/storage/v1/object/public/wedding-assets/venue-3.jpg',
                    alt: '',
                  },
                ],
              },
            }
          : section,
      ),
    };

    render(
      <InvitationRenderer
        document={docWithVenuePhotos}
        viewportMode="desktop"
        backdropMode="frame"
      />,
    );

    const gallery = screen.getByTestId('venue-photo-gallery');
    expect(gallery).toBeInTheDocument();
    const firstFigure = screen.getByTestId('venue-photo-item-0');
    expect(firstFigure).toHaveClass('col-span-2');
    expect(within(firstFigure).getByRole('img', { name: 'Garden ceremony lawn' })).toHaveAttribute(
      'src',
      'https://example.supabase.co/storage/v1/object/public/wedding-assets/venue-1.jpg',
    );
    expect(within(firstFigure).getByText('Garden ceremony lawn')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Reception pavilion' })).toBeInTheDocument();
    expect(screen.getByTestId('venue-photo-item-2')).toBeInTheDocument();
  });

  it('renders only the dedicated Our Story bannerImage rather than pulling the first milestone photo', () => {
    const baseDoc = buildRoyalBotanicalDoc();
    const docWithMilestoneOnly = {
      ...baseDoc,
      sections: baseDoc.sections.map((section) =>
        section.sectionType === 'our_story'
          ? {
              ...section,
              content: {
                ...section.content,
                featuredPhotoAlignment: 'center' as const,
                milestones: section.content.milestones.map((m, idx) =>
                  idx === 0
                    ? {
                        ...m,
                        images: [
                          {
                            id: 'ms-1',
                            url: 'https://example.supabase.co/storage/v1/object/public/wedding-assets/milestone-1.jpg',
                            alt: 'Milestone photo',
                          },
                          {
                            id: 'ms-2',
                            url: 'https://example.supabase.co/storage/v1/object/public/wedding-assets/milestone-2.jpg',
                            alt: 'Milestone photo 2',
                          },
                        ],
                      }
                    : m,
                ),
              },
            }
          : section,
      ),
    };

    const { unmount } = render(
      <InvitationRenderer
        document={docWithMilestoneOnly}
        viewportMode="desktop"
        backdropMode="frame"
      />,
    );
    expect(screen.queryByTestId('our-story-featured-image')).not.toBeInTheDocument();
    unmount();

    const docWithBanner = {
      ...docWithMilestoneOnly,
      sections: docWithMilestoneOnly.sections.map((section) =>
        section.sectionType === 'our_story'
          ? {
              ...section,
              content: {
                ...section.content,
                bannerImage: {
                  url: 'https://example.supabase.co/storage/v1/object/public/wedding-assets/dedicated-banner.jpg',
                  alt: 'Dedicated couple banner',
                },
              },
            }
          : section,
      ),
    };

    render(
      <InvitationRenderer document={docWithBanner} viewportMode="desktop" backdropMode="frame" />,
    );
    const featured = screen.getByTestId('our-story-featured-image');
    expect(within(featured).getByRole('img', { name: 'Dedicated couple banner' })).toHaveAttribute(
      'src',
      'https://example.supabase.co/storage/v1/object/public/wedding-assets/dedicated-banner.jpg',
    );
    expect(featured).toHaveTextContent('2 photos');
  });

  it('plays optional background music when tapping open the envelope and keeps the toggle across views in page mode', async () => {
    vi.useFakeTimers();
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});

    try {
      const baseDoc = buildRoyalBotanicalDoc();
      const docWithMusic = {
        ...baseDoc,
        theme: {
          ...baseDoc.theme,
          tokenOverrides: {
            ...baseDoc.theme.tokenOverrides,
            backgroundMusicUrl:
              'https://example.supabase.co/storage/v1/object/public/wedding-assets/w1/wed1/audio/canon.mp3',
            backgroundMusicTitle: 'Canon in D Piano',
            backgroundMusicAutoplay: true,
          },
        },
      };

      const { unmount } = render(
        <InvitationRenderer document={docWithMusic} viewportMode="desktop" backdropMode="page" />,
      );

      const toggleButton = screen.getByTestId('invitation-music-toggle');
      expect(toggleButton).toHaveTextContent('Canon in D Piano');
      expect(toggleButton).toHaveAttribute('aria-pressed', 'false');
      expect(playSpy).not.toHaveBeenCalled();

      // Click 1 starts opening envelope & synchronously triggers audio.play()
      fireEvent.click(screen.getByTestId('royal-botanical-envelope-button'));
      expect(playSpy).toHaveBeenCalledTimes(1);

      await act(async () => {
        await Promise.resolve();
      });
      expect(screen.getByTestId('invitation-music-toggle')).toHaveAttribute('aria-pressed', 'true');

      // Advance to open, click 2 to zoom into letter view — player stays mounted without restarting
      act(() => {
        vi.advanceTimersByTime(1200);
      });
      fireEvent.click(screen.getByTestId('royal-botanical-envelope-button'));
      act(() => {
        vi.advanceTimersByTime(800);
      });

      expect(screen.getByTestId('royal-botanical-letter-view')).toBeInTheDocument();
      expect(screen.getByTestId('invitation-music-toggle')).toBeInTheDocument();
      expect(playSpy).toHaveBeenCalledTimes(1);

      // Pause then resume via floating toggle button
      fireEvent.click(screen.getByTestId('invitation-music-toggle'));
      expect(pauseSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('invitation-music-toggle')).toHaveAttribute(
        'aria-pressed',
        'false',
      );

      fireEvent.click(screen.getByTestId('invitation-music-toggle'));
      expect(playSpy).toHaveBeenCalledTimes(2);
      await act(async () => {
        await Promise.resolve();
      });
      expect(screen.getByTestId('invitation-music-toggle')).toHaveAttribute('aria-pressed', 'true');

      unmount();
    } finally {
      playSpy.mockRestore();
      pauseSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it('does not render the background music player in builder frame preview mode', () => {
    const baseDoc = buildRoyalBotanicalDoc();
    const docWithMusic = {
      ...baseDoc,
      theme: {
        ...baseDoc.theme,
        tokenOverrides: {
          ...baseDoc.theme.tokenOverrides,
          backgroundMusicUrl:
            'https://example.supabase.co/storage/v1/object/public/wedding-assets/w1/wed1/audio/canon.mp3',
          backgroundMusicTitle: 'Canon in D Piano',
        },
      },
    };

    render(
      <InvitationRenderer document={docWithMusic} viewportMode="desktop" backdropMode="frame" />,
    );
    expect(screen.queryByTestId('invitation-music-toggle')).not.toBeInTheDocument();
  });

  it('adapts Royal Botanical nav, hero CTA, venue card, and household pill for online-only Zoom invitations', () => {
    const baseDoc = buildRoyalBotanicalDoc();

    const onlineDoc = {
      ...baseDoc,
      wedding: {
        ...baseDoc.wedding,
        isRsvpOpen: false,
        venueName: 'Zoom Livestream',
        venueLocation: 'Online Worldwide',
      },
      sections: baseDoc.sections.map((section) => {
        if (section.sectionType === 'hero') {
          return {
            ...section,
            content: {
              ...section.content,
              primaryCtaLabel: 'Join via Zoom',
              primaryCtaUrl: 'https://zoom.us/j/987654321',
            },
          };
        }
        if (section.sectionType === 'venue_travel') {
          return {
            ...section,
            content: {
              ...section.content,
              isOnlineOnly: true,
              ceremonyVenueName: 'Zoom Livestream',
              ceremonyAddress: 'Meeting ID: 987 654 321',
              mapUrl: 'https://zoom.us/j/987654321',
            },
          };
        }
        if (section.sectionType === 'rsvp_banner') {
          return { ...section, isVisible: false };
        }
        return section;
      }),
    };

    const { unmount } = render(
      <InvitationRenderer
        document={onlineDoc}
        viewportMode="desktop"
        backdropMode="frame"
        household={{ displayName: 'The Reyes Family', maxAttendees: 2 }}
        onPrimaryRsvpAction={() => {}}
      />,
    );

    const topbar = screen.getByTestId('royal-botanical-topbar');
    expect(within(topbar).getByRole('button', { name: 'ONLINE' })).toBeInTheDocument();
    expect(within(topbar).queryByRole('button', { name: 'VENUE' })).not.toBeInTheDocument();

    const topbarCta = screen.getByTestId('royal-botanical-topbar-cta');
    expect(topbarCta.tagName).toBe('A');
    expect(topbarCta).toHaveAttribute('href', 'https://zoom.us/j/987654321');
    expect(topbarCta).toHaveTextContent('Join via Zoom');
    expect(screen.queryByTestId('royal-botanical-topbar-rsvp')).not.toBeInTheDocument();

    const heroCta = screen.getByTestId('invitation-hero-cta');
    expect(heroCta.tagName).toBe('A');
    expect(heroCta).toHaveAttribute('href', 'https://zoom.us/j/987654321');
    expect(heroCta).toHaveTextContent('Join via Zoom');
    expect(
      screen.queryByText(/Kindly confirm your attendance on or before/i),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('rb-reserved-seats-pill')).toHaveTextContent(
      'JOIN US ONLINE TO CELEBRATE',
    );

    const venueCard = screen.getByTestId('invitation-section-venue_travel');
    expect(venueCard).toHaveTextContent('ONLINE VIEWING & LIVESTREAM');
    expect(venueCard).toHaveTextContent('JOIN LIVESTREAM');
    expect(within(venueCard).getByRole('link', { name: 'Join Online' })).toHaveAttribute(
      'href',
      'https://zoom.us/j/987654321',
    );
    unmount();

    // Custom mapButtonLabel overrides default Join Online
    const customVenueLabelDoc = {
      ...onlineDoc,
      sections: onlineDoc.sections.map((section) =>
        section.sectionType === 'venue_travel'
          ? { ...section, content: { ...section.content, mapButtonLabel: 'Watch Live' } }
          : section,
      ),
    };
    const { unmount: unmountCustom } = render(
      <InvitationRenderer
        document={customVenueLabelDoc}
        viewportMode="desktop"
        backdropMode="frame"
      />,
    );
    expect(
      within(screen.getByTestId('invitation-section-venue_travel')).getByRole('link', {
        name: 'Watch Live',
      }),
    ).toBeInTheDocument();
    unmountCustom();

    // Hides both hero and topbar RSVP CTAs when isRsvpOpen is false and rsvp_banner is hidden (no primaryCtaUrl)
    const noRsvpDoc = {
      ...onlineDoc,
      sections: onlineDoc.sections.map((section) =>
        section.sectionType === 'hero'
          ? {
              ...section,
              content: {
                ...section.content,
                primaryCtaLabel: 'Respond to Invitation',
                primaryCtaUrl: null,
              },
            }
          : section,
      ),
    };
    const { unmount: unmountNoRsvp } = render(
      <InvitationRenderer
        document={noRsvpDoc}
        viewportMode="desktop"
        backdropMode="frame"
        onPrimaryRsvpAction={() => {}}
      />,
    );
    expect(screen.queryByTestId('invitation-hero-cta')).not.toBeInTheDocument();
    expect(screen.queryByTestId('royal-botanical-topbar-rsvp')).not.toBeInTheDocument();
    expect(screen.queryByTestId('royal-botanical-topbar-cta')).not.toBeInTheDocument();
    unmountNoRsvp();

    // Also hides both hero and topbar RSVP CTAs when showPrimaryCta is false even if isRsvpOpen is true
    const hiddenCtaDoc = {
      ...baseDoc,
      sections: baseDoc.sections.map((section) =>
        section.sectionType === 'hero'
          ? { ...section, content: { ...section.content, showPrimaryCta: false } }
          : section,
      ),
    };
    render(
      <InvitationRenderer
        document={hiddenCtaDoc}
        viewportMode="desktop"
        backdropMode="frame"
        onPrimaryRsvpAction={() => {}}
      />,
    );
    expect(screen.queryByTestId('invitation-hero-cta')).not.toBeInTheDocument();
    expect(screen.queryByTestId('royal-botanical-topbar-rsvp')).not.toBeInTheDocument();
  });

  it('renders downloadable Zoom virtual background photos in Royal Botanical online-only mode and hides download buttons for in-person venues', () => {
    const baseDoc = buildRoyalBotanicalDoc();
    const imageUrl =
      'https://example.supabase.co/storage/v1/object/public/wedding-assets/w1/wed1/venues/rb-zoom.jpg';

    const inPersonDoc = {
      ...baseDoc,
      sections: baseDoc.sections.map((section) =>
        section.sectionType === 'venue_travel'
          ? {
              ...section,
              content: {
                ...section.content,
                isOnlineOnly: false,
                images: [{ id: 'rb-bg-1', url: imageUrl, alt: 'Garden Reception' }],
              },
            }
          : section,
      ),
    };

    const { unmount: unmountInPerson } = render(
      <InvitationRenderer document={inPersonDoc} viewportMode="desktop" backdropMode="frame" />,
    );
    expect(screen.getByTestId('venue-photo-gallery')).toBeInTheDocument();
    expect(screen.queryByTestId('venue-photo-download-0')).not.toBeInTheDocument();
    unmountInPerson();

    const onlineDoc = {
      ...baseDoc,
      sections: baseDoc.sections.map((section) =>
        section.sectionType === 'venue_travel'
          ? {
              ...section,
              content: {
                ...section.content,
                isOnlineOnly: true,
                images: [{ id: 'rb-bg-1', url: imageUrl, alt: 'Royal Botanical Backdrop' }],
              },
            }
          : section,
      ),
    };

    render(<InvitationRenderer document={onlineDoc} viewportMode="desktop" backdropMode="frame" />);
    const venueCard = screen.getByTestId('invitation-section-venue_travel');
    expect(venueCard).toHaveTextContent('VIRTUAL BACKGROUND');
    const downloadButton = within(venueCard).getByTestId('venue-photo-download-0');
    expect(downloadButton).toHaveTextContent('Download Background');
    expect(downloadButton).toHaveAttribute(
      'href',
      `${imageUrl}?download=royal-botanical-backdrop.jpg`,
    );
  });

  it('applies ScrollAnimatedSection motion attributes, preserves default borders, and transitions data-in-view via IntersectionObserver on Royal Botanical cards', () => {
    const baseDoc = buildRoyalBotanicalDoc();
    const docWithCustomSectionMotion = {
      ...baseDoc,
      sections: baseDoc.sections.map((section) => {
        if (section.sectionType === 'venue_travel') {
          return {
            ...section,
            content: {
              ...section.content,
              style: {
                cardMotion: 'slide_left' as const,
                textMotion: 'fade' as const,
                cardBorderStyle: 'gold_foil' as const,
              },
            },
          };
        }
        return section;
      }),
    };

    const { unmount } = render(
      <InvitationRenderer
        document={docWithCustomSectionMotion}
        viewportMode="desktop"
        backdropMode="frame"
      />,
    );

    const heroWrapper = screen
      .getByTestId('invitation-section-hero')
      .closest('[data-section-type="hero"]');
    expect(heroWrapper).not.toBeNull();
    expect(heroWrapper).toHaveAttribute('data-text-motion', 'rise');
    expect(heroWrapper).toHaveAttribute('data-card-motion', 'rise');
    expect(heroWrapper).toHaveAttribute('data-feature-motion', 'zoom_soft');
    expect(heroWrapper).toHaveAttribute('data-in-view', 'true');
    expect(heroWrapper).not.toHaveAttribute('data-card-border-style');

    const venueWrapper = screen
      .getByTestId('invitation-section-venue_travel')
      .closest('[data-section-type="venue_travel"]');
    expect(venueWrapper).not.toBeNull();
    expect(venueWrapper).toHaveAttribute('data-text-motion', 'fade');
    expect(venueWrapper).toHaveAttribute('data-card-motion', 'slide_left');
    expect(venueWrapper).toHaveAttribute('data-card-border-style', 'gold_foil');
    unmount();

    // Verify IntersectionObserver toggles data-in-view from false -> true
    type ObserverCallback = (entries: IntersectionObserverEntry[]) => void;
    const observers: Array<{
      readonly callback: ObserverCallback;
      readonly elements: Element[];
    }> = [];
    const originalIntersectionObserver = window.IntersectionObserver;

    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = '0px';
      readonly thresholds = [0];
      private readonly record: {
        readonly callback: ObserverCallback;
        readonly elements: Element[];
      };

      constructor(callback: IntersectionObserverCallback) {
        this.record = {
          callback: (entries) => callback(entries, this),
          elements: [],
        };
        observers.push(this.record);
      }

      observe(target: Element): void {
        this.record.elements.push(target);
      }
      unobserve(): void {}
      disconnect(): void {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }

    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: MockIntersectionObserver,
    });

    try {
      render(
        <InvitationRenderer
          document={docWithCustomSectionMotion}
          viewportMode="desktop"
          backdropMode="frame"
        />,
      );

      const observedVenueWrapper = screen
        .getByTestId('invitation-section-venue_travel')
        .closest('[data-section-type="venue_travel"]');
      expect(observedVenueWrapper).not.toBeNull();
      expect(observedVenueWrapper).toHaveAttribute('data-in-view', 'false');

      const matchingObserver = observers.find((obs) =>
        obs.elements.includes(observedVenueWrapper!),
      );
      expect(matchingObserver).toBeDefined();

      act(() => {
        matchingObserver!.callback([
          {
            isIntersecting: true,
            target: observedVenueWrapper!,
          } as IntersectionObserverEntry,
        ]);
      });

      expect(observedVenueWrapper).toHaveAttribute('data-in-view', 'true');
    } finally {
      Object.defineProperty(window, 'IntersectionObserver', {
        configurable: true,
        writable: true,
        value: originalIntersectionObserver,
      });
    }
  });
});
