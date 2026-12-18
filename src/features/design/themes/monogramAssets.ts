import sjBotanicalDark from '@/assets/monograms/sj-botanical-dark.png';
import sjBotanicalFull from '@/assets/monograms/sj-botanical-full.png';
import sjBotanicalMark from '@/assets/monograms/sj-botanical-mark.png';
import sjSealOlive from '@/assets/monograms/sj-seal-olive.png';
import sjWhiteFull from '@/assets/monograms/sj-white-full.png';
import sjWhiteMark from '@/assets/monograms/sj-white-mark.png';
import type { MonogramOrder, MonogramPresetId } from '@/features/design/schemas/designSchemas';

export interface MonogramPresetDefinition {
  readonly id: MonogramPresetId;
  readonly label: string;
  readonly src: string;
  readonly sealSrc: string;
  readonly previewBg: string;
  readonly isDarkPreview: boolean;
  readonly includesNames: boolean;
}

export const MONOGRAM_PRESETS: Readonly<Record<MonogramPresetId, MonogramPresetDefinition>> = {
  sj_botanical_mark: {
    id: 'sj_botanical_mark',
    label: 'Botanical SJ (Mark)',
    src: sjBotanicalMark,
    sealSrc: sjSealOlive,
    previewBg: '#F1E9DC',
    isDarkPreview: false,
    includesNames: false,
  },
  sj_botanical_full: {
    id: 'sj_botanical_full',
    label: 'Botanical SJ + Names',
    src: sjBotanicalFull,
    sealSrc: sjSealOlive,
    previewBg: '#EFE7DA',
    isDarkPreview: false,
    includesNames: true,
  },
  sj_botanical_dark: {
    id: 'sj_botanical_dark',
    label: 'Botanical SJ + Names (Dark)',
    src: sjBotanicalDark,
    sealSrc: sjSealOlive,
    previewBg: '#0B0C0A',
    isDarkPreview: true,
    includesNames: true,
  },
  sj_white_full: {
    id: 'sj_white_full',
    label: 'White SJ + Names',
    src: sjWhiteFull,
    sealSrc: sjWhiteMark,
    previewBg: '#0B0C0A',
    isDarkPreview: true,
    includesNames: true,
  },
};

export const MONOGRAM_PRESET_LIST: readonly MonogramPresetDefinition[] = [
  MONOGRAM_PRESETS.sj_botanical_mark,
  MONOGRAM_PRESETS.sj_botanical_full,
  MONOGRAM_PRESETS.sj_botanical_dark,
  MONOGRAM_PRESETS.sj_white_full,
];

export function formatMonogramInitials(
  partnerOneName: string,
  partnerTwoName: string,
  order: MonogramOrder = 'partner_one_first',
  separator = '',
): string {
  const firstName = order === 'partner_two_first' ? partnerTwoName : partnerOneName;
  const secondName = order === 'partner_two_first' ? partnerOneName : partnerTwoName;
  const firstInitial = firstName.trim().charAt(0).toUpperCase();
  const secondInitial = secondName.trim().charAt(0).toUpperCase();
  return `${firstInitial}${separator}${secondInitial}`;
}

export interface ResolvedMonogramArtwork {
  readonly imageUrl: string;
  readonly sealImageUrl: string;
  readonly label: string;
  readonly includesNames: boolean;
}

export function resolveMonogramArtwork(
  preset: MonogramPresetId | null,
  customImageUrl: string | null,
): ResolvedMonogramArtwork | null {
  if (preset) {
    const entry = MONOGRAM_PRESETS[preset];
    return {
      imageUrl: entry.src,
      sealImageUrl: entry.sealSrc,
      label: entry.label,
      includesNames: entry.includesNames,
    };
  }
  if (customImageUrl) {
    return {
      imageUrl: customImageUrl,
      sealImageUrl: customImageUrl,
      label: 'Custom wedding monogram',
      includesNames: false,
    };
  }
  return null;
}
