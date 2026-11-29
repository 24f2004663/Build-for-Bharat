import { MealRelation, SupportedLanguage } from '@/types/domain';

export const LANGUAGE_META: Record<
  SupportedLanguage,
  { code: SupportedLanguage; label: string; nativeLabel: string; shortLabel: string }
> = {
  'en-IN': {
    code: 'en-IN',
    label: 'Indian English',
    nativeLabel: 'English (India)',
    shortLabel: 'EN',
  },
  'hi-IN': {
    code: 'hi-IN',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    shortLabel: 'HI',
  },
  'ta-IN': {
    code: 'ta-IN',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    shortLabel: 'TA',
  },
};

export function mealRelationLabel(relation: MealRelation): string {
  switch (relation) {
    case 'before_food':
      return 'Before food';
    case 'after_food':
      return 'After food';
    case 'no_meal_relation':
      return 'No meal restriction';
  }
}
