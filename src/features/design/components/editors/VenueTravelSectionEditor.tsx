import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, type JSX, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { FormFieldError } from '@/components/forms/FormFieldError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { uploadWeddingDesignAsset } from '@/features/design/api/designAssetsApi';
import {
  nullableHttpsUrlSchema,
  type VenueImage,
  venueImageSchema,
  type VenueTravelSectionContent,
  venueTravelSectionContentSchema,
} from '@/features/design/schemas/designSchemas';
import type { TypedSupabaseClient } from '@/lib/supabase/publicClient';

const httpsUrlInputSchema = z
  .string()
  .transform((val): string | null => val)
  .pipe(nullableHttpsUrlSchema);

const venueTravelFormSchema = z
  .strictObject({
    heading: venueTravelSectionContentSchema.shape.heading,
    isOnlineOnly: z.boolean().optional(),
    sameLocation: z.boolean().optional(),
    ceremonyVenueName: venueTravelSectionContentSchema.shape.ceremonyVenueName,
    ceremonyAddress: venueTravelSectionContentSchema.shape.ceremonyAddress,
    receptionVenueName: venueTravelSectionContentSchema.shape.receptionVenueName,
    receptionAddress: venueTravelSectionContentSchema.shape.receptionAddress,
    directionsNote: venueTravelSectionContentSchema.shape.directionsNote,
    mapUrl: httpsUrlInputSchema,
    mapButtonLabel: venueTravelSectionContentSchema.shape.mapButtonLabel,
    images: z.array(venueImageSchema).max(6).optional(),
    accommodations: z
      .array(
        z.strictObject({
          name: z
            .string()
            .trim()
            .min(1, 'Accommodation name must be at least 1 characters.')
            .max(80),
          note: z.string().trim().max(200),
          bookingUrl: httpsUrlInputSchema,
        }),
      )
      .max(4),
  })
  .pipe(venueTravelSectionContentSchema);

type VenueTravelFormInput = z.input<typeof venueTravelFormSchema>;

export interface VenueTravelSectionEditorProps {
  readonly content: VenueTravelSectionContent;
  readonly canEdit: boolean;
  readonly workspaceId?: string | undefined;
  readonly weddingId?: string | undefined;
  readonly client?: TypedSupabaseClient | null | undefined;
  readonly onValidChange: (next: VenueTravelSectionContent) => void;
  readonly onValidationIssue: (message: string | null) => void;
}

function generateImageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function inferInitialSameLocation(content: VenueTravelSectionContent): boolean {
  if (typeof content.sameLocation === 'boolean') {
    return content.sameLocation;
  }
  const cName = content.ceremonyVenueName.trim().toLowerCase();
  const rName = content.receptionVenueName.trim().toLowerCase();
  const cAddr = content.ceremonyAddress.trim().toLowerCase();
  const rAddr = content.receptionAddress.trim().toLowerCase();
  return Boolean((cName || cAddr) && cName === rName && cAddr === rAddr);
}

export function VenueTravelSectionEditor({
  content,
  canEdit,
  workspaceId,
  weddingId,
  client,
  onValidChange,
  onValidationIssue,
}: VenueTravelSectionEditorProps): JSX.Element {
  const {
    register,
    control,
    getValues,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<VenueTravelFormInput, unknown, VenueTravelSectionContent>({
    resolver: zodResolver(venueTravelFormSchema),
    mode: 'onChange',
    defaultValues: {
      heading: content.heading,
      isOnlineOnly: Boolean(content.isOnlineOnly),
      sameLocation: inferInitialSameLocation(content),
      ceremonyVenueName: content.ceremonyVenueName,
      ceremonyAddress: content.ceremonyAddress,
      receptionVenueName: content.receptionVenueName,
      receptionAddress: content.receptionAddress,
      directionsNote: content.directionsNote,
      mapUrl: content.mapUrl ?? '',
      mapButtonLabel: content.mapButtonLabel ?? '',
      images: (content.images ?? []).map((img) => ({
        id: img.id,
        url: img.url,
        alt: img.alt,
      })),
      accommodations: content.accommodations.map((item) => ({
        name: item.name,
        note: item.note,
        bookingUrl: item.bookingUrl ?? '',
      })),
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'accommodations',
  });

  const isOnlineOnly = Boolean(useWatch({ control, name: 'isOnlineOnly' }));
  const isSameLocation = Boolean(useWatch({ control, name: 'sameLocation' }));
  const watchedImages = useWatch({ control, name: 'images' }) ?? [];
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const emitCurrentDraft = () => {
    if (!canEdit) {
      return;
    }
    const raw = getValues();
    const cleanedImages = (raw.images ?? []).map((img) => ({
      id: img.id,
      url: img.url,
      alt: img.alt ?? '',
    }));
    const useUnifiedDetails = Boolean(raw.isOnlineOnly) || Boolean(raw.sameLocation);
    const base = useUnifiedDetails
      ? {
          ...raw,
          sameLocation: true,
          receptionVenueName: raw.ceremonyVenueName,
          receptionAddress: raw.ceremonyAddress,
        }
      : raw;
    const normalized: VenueTravelFormInput = {
      ...base,
    };
    if (!raw.isOnlineOnly) {
      delete normalized.isOnlineOnly;
    }
    if ((raw.mapButtonLabel ?? '').trim().length === 0) {
      delete normalized.mapButtonLabel;
    }
    if (cleanedImages.length > 0) {
      normalized.images = cleanedImages;
    } else {
      delete normalized.images;
    }

    const parsed = venueTravelFormSchema.safeParse(normalized);
    if (parsed.success) {
      onValidChange(parsed.data);
    } else {
      onValidationIssue(
        parsed.error.issues[0]?.message ?? 'Please fix validation errors in Venue & Travel.',
      );
    }
  };

  const updateVenueImages = (nextImages: VenueImage[]) => {
    setValue('images', nextImages, { shouldDirty: true });
    void trigger('images');
    emitCurrentDraft();
  };

  const handleVenueImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0 || !canEdit) {
      return;
    }
    const files = Array.from(fileList);
    event.target.value = '';

    if (!workspaceId || !weddingId) {
      setUploadError('Workspace context is unavailable for image uploads.');
      return;
    }

    const currentImages = getValues('images') ?? [];
    const remainingSlots = Math.max(0, 6 - currentImages.length);
    const photoNoun = getValues('isOnlineOnly') ? 'background photos' : 'venue photos';
    if (remainingSlots === 0) {
      setUploadError(`You can attach up to 6 ${photoNoun}.`);
      return;
    }

    const filesToUpload = files.slice(0, remainingSlots);
    const truncatedMessage =
      files.length > remainingSlots
        ? `Only ${remainingSlots} ${remainingSlots === 1 ? 'photo' : 'photos'} could be added (maximum 6 ${photoNoun}).`
        : null;

    setIsUploadingImages(true);
    setUploadError(null);

    try {
      const uploadedItems: VenueImage[] = [];
      for (const file of filesToUpload) {
        const uploaded = await uploadWeddingDesignAsset(
          {
            workspaceId,
            weddingId,
            category: 'venues',
            file,
          },
          client,
        );
        uploadedItems.push({
          id: generateImageId(),
          url: uploaded.publicUrl,
          alt: '',
        });
      }

      const latestImages = getValues('images') ?? [];
      updateVenueImages([...latestImages, ...uploadedItems].slice(0, 6));
      if (truncatedMessage) {
        setUploadError(truncatedMessage);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to upload venue photo.';
      setUploadError(message);
    } finally {
      setIsUploadingImages(false);
    }
  };

  const handleMoveVenueImage = (imageIndex: number, direction: 'left' | 'right') => {
    const current = [...(getValues('images') ?? [])];
    const targetIndex = direction === 'left' ? imageIndex - 1 : imageIndex + 1;
    if (targetIndex < 0 || targetIndex >= current.length) {
      return;
    }
    const temp = current[imageIndex]!;
    current[imageIndex] = current[targetIndex]!;
    current[targetIndex] = temp;
    updateVenueImages(current);
  };

  const handleRemoveVenueImage = (imageIndex: number) => {
    const current = [...(getValues('images') ?? [])];
    current.splice(imageIndex, 1);
    updateVenueImages(current);
  };

  const handleChangeVenueImageCaption = (imageIndex: number, alt: string) => {
    const current = [...(getValues('images') ?? [])];
    const target = current[imageIndex];
    if (!target) {
      return;
    }
    current[imageIndex] = { ...target, alt };
    updateVenueImages(current);
  };

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      onChange={emitCurrentDraft}
      data-testid="section-editor-venue_travel"
      className="space-y-4"
      noValidate
    >
      <div className="space-y-1.5">
        <Label htmlFor="venue-heading">Section heading</Label>
        <Input
          id="venue-heading"
          placeholder={isOnlineOnly ? 'e.g. Watch Online' : undefined}
          disabled={!canEdit}
          data-testid="venue-heading-input"
          aria-invalid={Boolean(errors.heading)}
          {...register('heading')}
        />
        <FormFieldError message={errors.heading?.message} />
      </div>

      <label className="bg-muted/20 flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm">
        <input
          type="checkbox"
          disabled={!canEdit}
          data-testid="venue-online-only-checkbox"
          checked={isOnlineOnly}
          onChange={(event) => {
            event.stopPropagation();
            const checked = event.target.checked;
            setValue('isOnlineOnly', checked, { shouldDirty: true });
            if (checked) {
              setValue('sameLocation', true, { shouldDirty: true });
              setValue('receptionVenueName', getValues('ceremonyVenueName'), { shouldDirty: true });
              setValue('receptionAddress', getValues('ceremonyAddress'), { shouldDirty: true });
            }
            emitCurrentDraft();
          }}
          className="accent-primary size-4 rounded border"
        />
        <span className="text-xs font-medium">
          This is an online / livestream venue (e.g. Zoom)
        </span>
      </label>

      {!isOnlineOnly ? (
        <label className="bg-muted/20 flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm">
          <input
            type="checkbox"
            disabled={!canEdit}
            data-testid="venue-same-location-checkbox"
            checked={isSameLocation}
            onChange={(event) => {
              event.stopPropagation();
              const checked = event.target.checked;
              setValue('sameLocation', checked, { shouldDirty: true });
              if (checked) {
                setValue('receptionVenueName', getValues('ceremonyVenueName'), {
                  shouldDirty: true,
                });
                setValue('receptionAddress', getValues('ceremonyAddress'), { shouldDirty: true });
              }
              emitCurrentDraft();
            }}
            className="accent-primary size-4 rounded border"
          />
          <span className="text-xs font-medium">
            Ceremony and reception are at the same location
          </span>
        </label>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="venue-ceremony-name">
            {isOnlineOnly
              ? 'Platform or stream name (optional)'
              : isSameLocation
                ? 'Ceremony & reception venue (optional)'
                : 'Ceremony venue (optional)'}
          </Label>
          <Input
            id="venue-ceremony-name"
            placeholder={isOnlineOnly ? 'e.g. Zoom Meeting or YouTube Live' : undefined}
            disabled={!canEdit}
            data-testid="venue-ceremony-name-input"
            aria-invalid={Boolean(errors.ceremonyVenueName)}
            {...register('ceremonyVenueName')}
          />
          <FormFieldError message={errors.ceremonyVenueName?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="venue-ceremony-address">
            {isOnlineOnly
              ? 'Meeting ID / passcode or note (optional)'
              : isSameLocation
                ? 'Venue address (optional)'
                : 'Ceremony address (optional)'}
          </Label>
          <Input
            id="venue-ceremony-address"
            placeholder={
              isOnlineOnly ? 'e.g. Meeting ID: 123 456 7890 • Passcode: 2027' : undefined
            }
            disabled={!canEdit}
            data-testid="venue-ceremony-address-input"
            aria-invalid={Boolean(errors.ceremonyAddress)}
            {...register('ceremonyAddress')}
          />
          <FormFieldError message={errors.ceremonyAddress?.message} />
        </div>
      </div>

      {!isOnlineOnly && !isSameLocation ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="venue-reception-name">Reception venue (optional)</Label>
            <Input
              id="venue-reception-name"
              disabled={!canEdit}
              data-testid="venue-reception-name-input"
              aria-invalid={Boolean(errors.receptionVenueName)}
              {...register('receptionVenueName')}
            />
            <FormFieldError message={errors.receptionVenueName?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venue-reception-address">Reception address (optional)</Label>
            <Input
              id="venue-reception-address"
              disabled={!canEdit}
              data-testid="venue-reception-address-input"
              aria-invalid={Boolean(errors.receptionAddress)}
              {...register('receptionAddress')}
            />
            <FormFieldError message={errors.receptionAddress?.message} />
          </div>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="venue-directions-note">
          {isOnlineOnly
            ? 'Joining instructions (optional)'
            : 'Directions & parking note (optional)'}
        </Label>
        <Textarea
          id="venue-directions-note"
          rows={3}
          disabled={!canEdit}
          data-testid="venue-directions-note-textarea"
          aria-invalid={Boolean(errors.directionsNote)}
          {...register('directionsNote')}
        />
        <FormFieldError message={errors.directionsNote?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="venue-map-url">
            {isOnlineOnly
              ? 'Meeting or livestream URL (https:// only, optional)'
              : 'External map URL (https:// only, optional)'}
          </Label>
          <Input
            id="venue-map-url"
            type="url"
            placeholder={isOnlineOnly ? 'https://zoom.us/j/...' : 'https://maps.google.com/...'}
            disabled={!canEdit}
            data-testid="venue-map-url-input"
            aria-invalid={Boolean(errors.mapUrl)}
            {...register('mapUrl')}
          />
          <FormFieldError id="venue-map-url-error" message={errors.mapUrl?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="venue-map-button-label">Button label (optional)</Label>
          <Input
            id="venue-map-button-label"
            type="text"
            placeholder={isOnlineOnly ? 'Join Online' : 'Open Venue Map'}
            disabled={!canEdit}
            data-testid="venue-map-button-label-input"
            aria-invalid={Boolean(errors.mapButtonLabel)}
            {...register('mapButtonLabel')}
          />
          <FormFieldError message={errors.mapButtonLabel?.message} />
        </div>
      </div>

      <div className="space-y-3 border-t pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <ImageIcon className="text-muted-foreground size-3.5" aria-hidden="true" />
              <span>
                {isOnlineOnly ? 'Zoom / virtual background photos' : 'Venue photos'} (
                {watchedImages.length}/6)
              </span>
            </p>
            <p className="text-muted-foreground text-xs">
              {isOnlineOnly
                ? 'Upload one or more 16:9 photos (e.g. 1920×1080) that online guests can download and use as their Zoom virtual background.'
                : 'Optional photos to showcase the venue and balance a longer program.'}
            </p>
          </div>

          <label
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              !canEdit || isUploadingImages || watchedImages.length >= 6
                ? 'pointer-events-none opacity-50'
                : 'bg-background hover:bg-accent'
            }`}
          >
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              multiple
              disabled={!canEdit || isUploadingImages || watchedImages.length >= 6}
              data-testid="venue-photo-upload-input"
              onChange={(e) => void handleVenueImageUpload(e)}
              className="sr-only"
            />
            {isUploadingImages ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-3.5" aria-hidden="true" />
            )}
            {isOnlineOnly ? 'Add background' : 'Add photos'}
          </label>
        </div>

        <FormFieldError message={uploadError ?? errors.images?.message} />

        {watchedImages.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {watchedImages.map((img, imgIdx) => (
              <div
                key={img.id}
                data-testid={`venue-editor-image-${imgIdx}`}
                className="bg-background space-y-2 rounded-md border p-2"
              >
                <div
                  className={`relative overflow-hidden rounded border ${
                    isOnlineOnly ? 'bg-muted/30 aspect-video' : 'aspect-[16/10]'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={
                      img.alt ||
                      (isOnlineOnly
                        ? `Virtual background ${imgIdx + 1}`
                        : `Venue photo ${imgIdx + 1}`)
                    }
                    className={`h-full w-full ${isOnlineOnly ? 'object-contain' : 'object-cover'}`}
                  />
                </div>

                <Input
                  placeholder={
                    isOnlineOnly ? 'Label (optional, e.g. Classic Ivory)' : 'Caption (optional)'
                  }
                  maxLength={120}
                  disabled={!canEdit}
                  value={img.alt ?? ''}
                  data-testid={`venue-editor-img-caption-${imgIdx}`}
                  onChange={(e) => {
                    e.stopPropagation();
                    handleChangeVenueImageCaption(imgIdx, e.target.value);
                  }}
                  className="h-7 text-xs"
                />

                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!canEdit || imgIdx === 0}
                      className="h-6 w-6 p-0"
                      aria-label={`Move venue photo ${imgIdx + 1} earlier`}
                      data-testid={`venue-editor-img-move-left-${imgIdx}`}
                      onClick={() => handleMoveVenueImage(imgIdx, 'left')}
                    >
                      <ArrowLeft className="size-3" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!canEdit || imgIdx === watchedImages.length - 1}
                      className="h-6 w-6 p-0"
                      aria-label={`Move venue photo ${imgIdx + 1} later`}
                      data-testid={`venue-editor-img-move-right-${imgIdx}`}
                      onClick={() => handleMoveVenueImage(imgIdx, 'right')}
                    >
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </Button>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!canEdit}
                    className="text-destructive h-6 px-1.5 text-[11px]"
                    aria-label={`Remove venue photo ${imgIdx + 1}`}
                    data-testid={`venue-editor-img-remove-${imgIdx}`}
                    onClick={() => handleRemoveVenueImage(imgIdx)}
                  >
                    <Trash2 className="size-3" aria-hidden="true" />
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {!isOnlineOnly || fields.length > 0 ? (
        <div className="space-y-3 border-t pt-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium">Recommended accommodations ({fields.length}/4)</p>
              <p className="text-muted-foreground text-xs">
                Share nearby hotels and secure https:// booking links.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canEdit || fields.length >= 4}
              data-testid="venue-add-hotel-button"
              onClick={() => {
                append({
                  name: 'Partner Hotel',
                  note: 'Mention the wedding block when booking.',
                  bookingUrl: '',
                });
                void trigger('accommodations');
                emitCurrentDraft();
              }}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add hotel
            </Button>
          </div>

          {fields.map((field, index) => {
            const itemErrors = errors.accommodations?.[index];
            return (
              <div
                key={field.id}
                data-testid={`venue-hotel-item-${index}`}
                className="bg-muted/20 space-y-3 rounded-lg border p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wide uppercase">
                    Accommodation {index + 1}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!canEdit}
                    className="text-destructive h-7 px-2 text-xs"
                    aria-label={`Remove accommodation ${index + 1}`}
                    data-testid={`venue-remove-hotel-${index}`}
                    onClick={() => {
                      remove(index);
                      void trigger('accommodations');
                      emitCurrentDraft();
                    }}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`venue-hotel-name-${index}`}>Hotel name</Label>
                    <Input
                      id={`venue-hotel-name-${index}`}
                      disabled={!canEdit}
                      data-testid={`venue-hotel-name-${index}`}
                      aria-invalid={Boolean(itemErrors?.name)}
                      {...register(`accommodations.${index}.name`)}
                    />
                    <FormFieldError message={itemErrors?.name?.message} />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`venue-hotel-url-${index}`}>Booking URL (https://)</Label>
                    <Input
                      id={`venue-hotel-url-${index}`}
                      type="url"
                      placeholder="https://..."
                      disabled={!canEdit}
                      data-testid={`venue-hotel-url-${index}`}
                      aria-invalid={Boolean(itemErrors?.bookingUrl)}
                      {...register(`accommodations.${index}.bookingUrl`)}
                    />
                    <FormFieldError message={itemErrors?.bookingUrl?.message} />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`venue-hotel-note-${index}`}>Guest note (optional)</Label>
                  <Input
                    id={`venue-hotel-note-${index}`}
                    disabled={!canEdit}
                    data-testid={`venue-hotel-note-${index}`}
                    aria-invalid={Boolean(itemErrors?.note)}
                    {...register(`accommodations.${index}.note`)}
                  />
                  <FormFieldError message={itemErrors?.note?.message} />
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </form>
  );
}
