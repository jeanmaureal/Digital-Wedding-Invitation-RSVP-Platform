import { zodResolver } from '@hookform/resolvers/zod';
import type { JSX } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { FormFieldError } from '@/components/forms/FormFieldError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import {
  type HeroSectionContent,
  heroSectionContentSchema,
  nullableHttpsUrlSchema,
} from '@/features/design/schemas/designSchemas';

const httpsUrlInputSchema = z
  .string()
  .transform((val): string | null => val)
  .pipe(nullableHttpsUrlSchema);

const heroFormSchema = z
  .strictObject({
    eyebrow: z.string(),
    coupleHeadline: z.string(),
    celebrationSubtitle: z.string(),
    displayDateLabel: z.string(),
    locationSummary: z.string(),
    primaryCtaLabel: z.string(),
    showPrimaryCta: z.boolean().optional(),
    primaryCtaUrl: httpsUrlInputSchema.optional(),
    showCountdownBadge: z.boolean(),
    alignment: z.enum(['center', 'split']),
  })
  .pipe(heroSectionContentSchema);

type HeroFormInput = z.input<typeof heroFormSchema>;

export interface HeroSectionEditorProps {
  readonly content: HeroSectionContent;
  readonly canEdit: boolean;
  readonly onValidChange: (next: HeroSectionContent) => void;
  readonly onValidationIssue: (message: string | null) => void;
}

export function HeroSectionEditor({
  content,
  canEdit,
  onValidChange,
  onValidationIssue,
}: HeroSectionEditorProps): JSX.Element {
  const {
    register,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<HeroFormInput, unknown, HeroSectionContent>({
    resolver: zodResolver(heroFormSchema),
    mode: 'onChange',
    defaultValues: {
      eyebrow: content.eyebrow,
      coupleHeadline: content.coupleHeadline,
      celebrationSubtitle: content.celebrationSubtitle,
      displayDateLabel: content.displayDateLabel,
      locationSummary: content.locationSummary,
      primaryCtaLabel: content.primaryCtaLabel,
      showPrimaryCta: content.showPrimaryCta !== false,
      primaryCtaUrl: content.primaryCtaUrl ?? '',
      showCountdownBadge: content.showCountdownBadge,
      alignment: content.alignment,
    },
  });

  const showPrimaryCta = useWatch({ control, name: 'showPrimaryCta' }) !== false;

  const emitCurrentDraft = () => {
    if (!canEdit) {
      return;
    }
    const raw = getValues();
    const normalized: HeroFormInput = {
      ...raw,
    };

    if (raw.showPrimaryCta === false) {
      normalized.showPrimaryCta = false;
      const trimmedUrl = (raw.primaryCtaUrl ?? '').trim();
      if (trimmedUrl.length === 0 || !httpsUrlInputSchema.safeParse(trimmedUrl).success) {
        delete normalized.primaryCtaUrl;
      }
    } else {
      delete normalized.showPrimaryCta;
      if ((raw.primaryCtaUrl ?? '').trim().length === 0) {
        delete normalized.primaryCtaUrl;
      }
    }

    const parsed = heroFormSchema.safeParse(normalized);
    if (parsed.success) {
      onValidChange(parsed.data);
    } else {
      onValidationIssue(
        parsed.error.issues[0]?.message ?? 'Please fix validation errors in Hero Cover.',
      );
    }
  };

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      onChange={emitCurrentDraft}
      data-testid="section-editor-hero"
      className="space-y-4"
      noValidate
    >
      <div className="space-y-1.5">
        <Label htmlFor="hero-eyebrow">Eyebrow line (optional)</Label>
        <Input
          id="hero-eyebrow"
          disabled={!canEdit}
          data-testid="hero-eyebrow-input"
          aria-invalid={Boolean(errors.eyebrow)}
          {...register('eyebrow')}
        />
        <FormFieldError message={errors.eyebrow?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="hero-couple-headline">Couple headline</Label>
        <Input
          id="hero-couple-headline"
          disabled={!canEdit}
          data-testid="hero-couple-headline-input"
          aria-invalid={Boolean(errors.coupleHeadline)}
          {...register('coupleHeadline')}
        />
        <FormFieldError message={errors.coupleHeadline?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="hero-subtitle">Celebration subtitle (optional)</Label>
        <Input
          id="hero-subtitle"
          disabled={!canEdit}
          data-testid="hero-subtitle-input"
          aria-invalid={Boolean(errors.celebrationSubtitle)}
          {...register('celebrationSubtitle')}
        />
        <FormFieldError message={errors.celebrationSubtitle?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="hero-date-label">Custom date label override (optional)</Label>
          <Input
            id="hero-date-label"
            placeholder="Uses wedding event date when blank"
            disabled={!canEdit}
            data-testid="hero-date-label-input"
            aria-invalid={Boolean(errors.displayDateLabel)}
            {...register('displayDateLabel')}
          />
          <FormFieldError message={errors.displayDateLabel?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="hero-location-summary">Location summary (optional)</Label>
          <Input
            id="hero-location-summary"
            disabled={!canEdit}
            data-testid="hero-location-summary-input"
            aria-invalid={Boolean(errors.locationSummary)}
            {...register('locationSummary')}
          />
          <FormFieldError message={errors.locationSummary?.message} />
        </div>
      </div>

      <div className="space-y-3 rounded-lg border p-3.5">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            disabled={!canEdit}
            data-testid="hero-show-cta-checkbox"
            checked={showPrimaryCta}
            onChange={(event) => {
              event.stopPropagation();
              const checked = event.target.checked;
              setValue('showPrimaryCta', checked, { shouldDirty: true });
              emitCurrentDraft();
            }}
            className="accent-primary size-4 rounded border"
          />
          <span className="font-medium">Show primary button</span>
        </label>

        {showPrimaryCta ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="hero-primary-cta">Primary button label</Label>
              <Input
                id="hero-primary-cta"
                placeholder="Respond to Invitation or Join via Zoom"
                disabled={!canEdit}
                data-testid="hero-primary-cta-input"
                aria-invalid={Boolean(errors.primaryCtaLabel)}
                {...register('primaryCtaLabel')}
              />
              <FormFieldError message={errors.primaryCtaLabel?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hero-primary-cta-url">Primary button link (https://, optional)</Label>
              <Input
                id="hero-primary-cta-url"
                type="url"
                placeholder="Leave blank for RSVP, or https://zoom.us/j/..."
                disabled={!canEdit}
                data-testid="hero-primary-cta-url-input"
                aria-invalid={Boolean(errors.primaryCtaUrl)}
                {...register('primaryCtaUrl')}
              />
              <FormFieldError
                id="hero-primary-cta-url-error"
                message={errors.primaryCtaUrl?.message}
              />
              <p className="text-muted-foreground text-[11px]">
                Leave blank to trigger RSVP; enter an https:// URL to open a Zoom or livestream link
                in a new tab.
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="hero-alignment">Hero layout alignment</Label>
        <NativeSelect
          id="hero-alignment"
          disabled={!canEdit}
          data-testid="hero-alignment-select"
          {...register('alignment')}
        >
          <option value="center">Centered editorial</option>
          <option value="split">Left-aligned split</option>
        </NativeSelect>
        <FormFieldError message={errors.alignment?.message} />
      </div>

      <label className="flex items-center gap-2.5 rounded-lg border p-3 text-sm">
        <input
          type="checkbox"
          disabled={!canEdit}
          data-testid="hero-countdown-checkbox"
          className="size-4 rounded border"
          {...register('showCountdownBadge')}
        />
        <span>Display days-until-celebration badge when event date is in the future</span>
      </label>
    </form>
  );
}
