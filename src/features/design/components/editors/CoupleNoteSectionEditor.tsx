import { zodResolver } from '@hookform/resolvers/zod';
import type { JSX } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { FormFieldError } from '@/components/forms/FormFieldError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import {
  type CoupleNoteSectionContent,
  coupleNoteSectionContentSchema,
} from '@/features/design/schemas/designSchemas';

type CoupleNoteFormInput = z.input<typeof coupleNoteSectionContentSchema>;

export interface CoupleNoteSectionEditorProps {
  readonly content: CoupleNoteSectionContent;
  readonly canEdit: boolean;
  readonly onValidChange: (next: CoupleNoteSectionContent) => void;
  readonly onValidationIssue: (message: string | null) => void;
}

export function CoupleNoteSectionEditor({
  content,
  canEdit,
  onValidChange,
  onValidationIssue,
}: CoupleNoteSectionEditorProps): JSX.Element {
  const {
    register,
    getValues,
    formState: { errors },
  } = useForm<CoupleNoteFormInput, unknown, CoupleNoteSectionContent>({
    resolver: zodResolver(coupleNoteSectionContentSchema),
    mode: 'onChange',
    defaultValues: {
      eyebrow: content.eyebrow,
      heading: content.heading,
      salutation: content.salutation,
      message: content.message,
      closing: content.closing,
      signature: content.signature,
      alignment: content.alignment ?? 'center',
    },
  });

  const emitCurrentDraft = () => {
    if (!canEdit) {
      return;
    }
    const parsed = coupleNoteSectionContentSchema.safeParse(getValues());
    if (parsed.success) {
      onValidChange(parsed.data);
    } else {
      onValidationIssue(
        parsed.error.issues[0]?.message ?? 'Please fix validation errors in Notes from the Couple.',
      );
    }
  };

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      onChange={emitCurrentDraft}
      data-testid="section-editor-couple_note"
      className="space-y-4"
      noValidate
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="couple-note-eyebrow">Eyebrow label (optional)</Label>
          <Input
            id="couple-note-eyebrow"
            disabled={!canEdit}
            data-testid="couple-note-eyebrow-input"
            aria-invalid={Boolean(errors.eyebrow)}
            {...register('eyebrow')}
          />
          <FormFieldError message={errors.eyebrow?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="couple-note-heading">Heading</Label>
          <Input
            id="couple-note-heading"
            disabled={!canEdit}
            data-testid="couple-note-heading-input"
            aria-invalid={Boolean(errors.heading)}
            {...register('heading')}
          />
          <FormFieldError message={errors.heading?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="couple-note-salutation">Salutation (optional)</Label>
        <Input
          id="couple-note-salutation"
          placeholder="Dearest Family and Friends,"
          disabled={!canEdit}
          data-testid="couple-note-salutation-input"
          aria-invalid={Boolean(errors.salutation)}
          {...register('salutation')}
        />
        <FormFieldError message={errors.salutation?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="couple-note-message">Message</Label>
        <Textarea
          id="couple-note-message"
          rows={6}
          disabled={!canEdit}
          data-testid="couple-note-message-textarea"
          aria-invalid={Boolean(errors.message)}
          {...register('message')}
        />
        <FormFieldError message={errors.message?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="couple-note-closing">Closing line (optional)</Label>
          <Input
            id="couple-note-closing"
            placeholder="With love and gratitude,"
            disabled={!canEdit}
            data-testid="couple-note-closing-input"
            aria-invalid={Boolean(errors.closing)}
            {...register('closing')}
          />
          <FormFieldError message={errors.closing?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="couple-note-signature">Signature (optional)</Label>
          <Input
            id="couple-note-signature"
            disabled={!canEdit}
            data-testid="couple-note-signature-input"
            aria-invalid={Boolean(errors.signature)}
            {...register('signature')}
          />
          <FormFieldError message={errors.signature?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="couple-note-alignment">Letter alignment</Label>
        <NativeSelect
          id="couple-note-alignment"
          disabled={!canEdit}
          data-testid="couple-note-alignment-select"
          {...register('alignment')}
        >
          <option value="center">Centered editorial</option>
          <option value="left">Left-aligned letter</option>
        </NativeSelect>
        <FormFieldError message={errors.alignment?.message} />
      </div>
    </form>
  );
}
