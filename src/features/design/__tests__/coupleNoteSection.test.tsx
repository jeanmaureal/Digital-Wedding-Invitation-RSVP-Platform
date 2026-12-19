import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CoupleNoteSectionEditor } from '@/features/design/components/editors/CoupleNoteSectionEditor';
import { InvitationRenderer } from '@/features/design/components/InvitationRenderer';
import {
  createStarterInvitationDocument,
  SECTION_REGISTRY,
} from '@/features/design/registry/sectionRegistry';
import {
  type InvitationDocument,
  parseInvitationDocument,
} from '@/features/design/schemas/designSchemas';

const sampleWedding = {
  title: 'Sherwin & Jelly',
  partnerOneName: 'Sherwin',
  partnerTwoName: 'Jelly',
  slug: 'sherwin-jelly-online',
  eventDate: '2027-01-25',
  venueName: 'Zoom Livestream',
  venueLocation: 'Online Worldwide',
  timezone: 'Asia/Manila',
  rsvpDeadline: null,
  isRsvpOpen: false,
};

describe('CoupleNoteSection, Schema & Editor', () => {
  it('validates couple_note content and rejects unsafe scripts, empty fields, and unknown keys', () => {
    const baseDoc = createStarterInvitationDocument({ wedding: sampleWedding });
    expect(parseInvitationDocument(baseDoc).ok).toBe(true);

    // Valid multiline markdown payload
    const validWithMarkdown = {
      ...baseDoc,
      sections: baseDoc.sections.map((section) =>
        section.sectionType === 'couple_note'
          ? {
              ...section,
              isVisible: true,
              content: {
                ...section.content,
                message: 'With **all our hearts**, join us via `Zoom`.\n\nThank you!',
                alignment: 'left' as const,
              },
            }
          : section,
      ),
    };
    expect(parseInvitationDocument(validWithMarkdown).ok).toBe(true);

    // Rejects <script> tag
    expect(
      parseInvitationDocument({
        ...baseDoc,
        sections: baseDoc.sections.map((section) =>
          section.sectionType === 'couple_note'
            ? { ...section, content: { ...section.content, message: 'Hi <script>x()</script>' } }
            : section,
        ),
      }).ok,
    ).toBe(false);

    // Rejects empty heading
    expect(
      parseInvitationDocument({
        ...baseDoc,
        sections: baseDoc.sections.map((section) =>
          section.sectionType === 'couple_note'
            ? { ...section, content: { ...section.content, heading: '   ' } }
            : section,
        ),
      }).ok,
    ).toBe(false);

    // Rejects empty message
    expect(
      parseInvitationDocument({
        ...baseDoc,
        sections: baseDoc.sections.map((section) =>
          section.sectionType === 'couple_note'
            ? { ...section, content: { ...section.content, message: '' } }
            : section,
        ),
      }).ok,
    ).toBe(false);

    // Rejects unknown strictObject key
    expect(
      parseInvitationDocument({
        ...baseDoc,
        sections: baseDoc.sections.map((section) =>
          section.sectionType === 'couple_note'
            ? { ...section, content: { ...section.content, extraField: 'nope' } }
            : section,
        ),
      }).ok,
    ).toBe(false);
  });

  it('renders couple_note on standard themes when visible with Markdown and alignment, and hides when isVisible is false', () => {
    const baseDoc = createStarterInvitationDocument({
      presetId: 'editorial_ivory',
      wedding: sampleWedding,
    });

    // Hidden by default
    const { unmount: unmountHidden } = render(<InvitationRenderer document={baseDoc} />);
    expect(screen.queryByTestId('invitation-section-couple_note')).not.toBeInTheDocument();
    unmountHidden();

    // Visible with left alignment and markdown formatting
    const visibleDoc: InvitationDocument = {
      ...baseDoc,
      sections: baseDoc.sections.map((section) =>
        section.sectionType === 'couple_note'
          ? {
              ...section,
              isVisible: true,
              content: {
                eyebrow: 'A Special Message',
                heading: 'Thank You for Celebrating',
                salutation: 'Dearest Friends,',
                message: 'Due to **limited capacity**, please join us via `Zoom`.\n\nWe love you!',
                closing: 'With gratitude,',
                signature: 'Sherwin & Jelly',
                alignment: 'left',
              },
            }
          : section,
      ),
    };

    render(<InvitationRenderer document={visibleDoc} />);
    const section = screen.getByTestId('invitation-section-couple_note');
    expect(section).toHaveTextContent('A Special Message');
    expect(section).toHaveTextContent('Thank You for Celebrating');
    expect(section).toHaveTextContent('Dearest Friends,');
    expect(section).toHaveTextContent('With gratitude,');
    expect(section).toHaveTextContent('Sherwin & Jelly');
    expect(within(section).getByText('limited capacity').tagName).toBe('STRONG');
    expect(within(section).getByText('Zoom')).toBeInTheDocument();
    expect(within(section).getByTestId('couple-note-card')).toBeInTheDocument();
    expect(within(section).getByText('Dearest Friends,').closest('div')).toHaveClass('text-left');
  });

  it('renders RoyalCoupleNoteCard wrapped in ScrollAnimatedSection and adds NOTE to the Royal Botanical topbar nav', () => {
    const baseDoc = createStarterInvitationDocument({
      presetId: 'royal_botanical',
      wedding: sampleWedding,
    });
    const visibleRoyalDoc: InvitationDocument = {
      ...baseDoc,
      sections: baseDoc.sections.map((section) =>
        section.sectionType === 'couple_note' ? { ...section, isVisible: true } : section,
      ),
    };

    render(
      <InvitationRenderer document={visibleRoyalDoc} viewportMode="desktop" backdropMode="frame" />,
    );

    const topbar = screen.getByTestId('royal-botanical-topbar');
    expect(within(topbar).getByRole('button', { name: 'NOTE' })).toBeInTheDocument();

    const section = screen.getByTestId('invitation-section-couple_note');
    const wrapper = section.closest('[data-section-type="couple_note"]');
    expect(wrapper).not.toBeNull();
    expect(wrapper).toHaveAttribute('data-card-motion', 'rise');
    expect(wrapper).toHaveAttribute('data-in-view', 'true');
    expect(section).toHaveTextContent('With All Our Love');
    expect(section).toHaveTextContent('Sherwin & Jelly');
  });

  it('allows editing couple_note fields and alignment in CoupleNoteSectionEditor', async () => {
    const user = userEvent.setup();
    const onValidChange = vi.fn();
    const onValidationIssue = vi.fn();
    const starter = SECTION_REGISTRY.couple_note.createStarterContent(sampleWedding);

    render(
      <CoupleNoteSectionEditor
        content={starter}
        canEdit={true}
        onValidChange={onValidChange}
        onValidationIssue={onValidationIssue}
      />,
    );

    await user.clear(screen.getByTestId('couple-note-heading-input'));
    await user.type(screen.getByTestId('couple-note-heading-input'), 'From Our Hearts');
    await user.clear(screen.getByTestId('couple-note-salutation-input'));
    await user.type(screen.getByTestId('couple-note-salutation-input'), 'Dear Loved Ones,');
    await user.clear(screen.getByTestId('couple-note-message-textarea'));
    await user.type(
      screen.getByTestId('couple-note-message-textarea'),
      'We are so grateful for you.',
    );
    await user.clear(screen.getByTestId('couple-note-signature-input'));
    await user.type(screen.getByTestId('couple-note-signature-input'), 'S & J');
    await user.selectOptions(screen.getByTestId('couple-note-alignment-select'), 'left');

    const latestCall = onValidChange.mock.calls[onValidChange.mock.calls.length - 1]?.[0];
    expect(latestCall).toMatchObject({
      heading: 'From Our Hearts',
      salutation: 'Dear Loved Ones,',
      message: 'We are so grateful for you.',
      signature: 'S & J',
      alignment: 'left',
    });
  });
});
