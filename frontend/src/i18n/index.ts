import { en, type TranslationDictionary } from "./locales/en";
import { hi } from "./locales/hi";
import { mr } from "./locales/mr";

export type SupportedLanguage = "en" | "hi" | "mr";

export const TRANSLATIONS: Record<SupportedLanguage, TranslationDictionary> = {
  en,
  hi,
  mr,
};

export const LANGUAGE_OPTIONS: Array<{
  code: SupportedLanguage;
  nativeLabel: string;
  medicalReviewStatus: TranslationDictionary["meta"]["medicalReviewStatus"];
}> = [
  { code: "en", nativeLabel: en.meta.nativeLabel, medicalReviewStatus: en.meta.medicalReviewStatus },
  { code: "hi", nativeLabel: hi.meta.nativeLabel, medicalReviewStatus: hi.meta.medicalReviewStatus },
  { code: "mr", nativeLabel: mr.meta.nativeLabel, medicalReviewStatus: mr.meta.medicalReviewStatus },
];

export function getTranslation(lang: SupportedLanguage): TranslationDictionary {
  return TRANSLATIONS[lang] ?? en;
}
