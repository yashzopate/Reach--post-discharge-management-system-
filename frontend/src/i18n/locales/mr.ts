import type { TranslationDictionary } from "./en";

/**
 * Marathi UI & medical copy.
 * NOTE: Medical terms are marked `pending_clinical_review` until verified by a bilingual clinician.
 */
export const mr: TranslationDictionary = {
  meta: {
    code: "mr",
    nativeLabel: "मराठी (Marathi)",
    englishLabel: "Marathi",
    medicalReviewStatus: "pending_clinical_review",
  },
  header: {
    title: "PostCare AI",
    subtitle: "डिस्चार्जनंतर औषधे, रिकव्हरी आणि ट्रायएज सेवा",
    badge: "SurakshaPost डिझाइन • FastAPI + SQLite",
    resetDemo: "डेमो डेटा रीसेट करा",
    resetting: "रीसेट होत आहे...",
  },
  status: {
    backendConnected: "बॅकएंड आणि SQLite जोडलेले आहेत",
    backendDisconnected: "बॅकएंडशी संपर्क होऊ शकला नाही",
    sqliteLabel: "सामायिक मध्यवर्ती डेटा स्रोत",
    retry: "पुन्हा प्रयत्न करा",
    pollingNote: "दर १० सेकंदांनी ऑटो-सिंक • फक्त काल्पनिक डेमो रुग्ण",
  },
  foundation: {
    cohortHeading: "सामायिक काल्पनिक डिस्चार्ज यादी (SQLite मधून)",
    cohortSubheading: "FastAPI कडून थेट डेटा — वैद्यकीय माहिती localStorage मध्ये नाही.",
    rolesHeading: "पाच-भूमिका रचना (फाउंडेशन तयार)",
    rolesSubheading: "पुढील टप्प्यात लॉगिन आणि भूमिकांनुसार डॅशबोर्ड जोडले जातील.",
    dayAtHome: "घरी दिवस",
    teachBackVerified: "टीच-बॅक पडताळलेले",
    nextModuleNote: "फाउंडेशन तपासले गेले. पुढील मॉड्यूल: प्रमाणीकरण आणि भूमिका-आधारित प्रवेश.",
  },
  risk: {
    RED: "लाल • तातडीचे",
    AMBER: "अंबर • तपासणी",
    GREEN: "हिरवा • सामान्य",
  },
};
