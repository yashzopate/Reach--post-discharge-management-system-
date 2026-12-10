import type { TranslationDictionary } from "./en";

/**
 * Hindi UI & medical copy.
 * NOTE: Medical terms are marked `pending_clinical_review` until verified by a bilingual clinician.
 */
export const hi: TranslationDictionary = {
  meta: {
    code: "hi",
    nativeLabel: "हिन्दी (Hindi)",
    englishLabel: "Hindi",
    medicalReviewStatus: "pending_clinical_review",
  },
  header: {
    title: "PostCare AI",
    subtitle: "डिस्चार्ज के बाद दवा, रिकवरी और ट्राइएज देखभाल प्रणाली",
    badge: "SurakshaPost डिज़ाइन • FastAPI + SQLite",
    resetDemo: "डेमो डेटा रीसेट करें",
    resetting: "रीसेट हो रहा है...",
  },
  status: {
    backendConnected: "बैकएंड और SQLite जुड़े हैं",
    backendDisconnected: "बैकएंड से संपर्क नहीं हो पाया",
    sqliteLabel: "साझा केंद्रीय डेटा स्रोत",
    retry: "पुनः प्रयास करें",
    pollingNote: "हर 10 सेकंड में स्वतः सिंक • केवल काल्पनिक डेमो मरीज़",
  },
  foundation: {
    cohortHeading: "साझा काल्पनिक डिस्चार्ज सूची (SQLite से)",
    cohortSubheading: "FastAPI द्वारा लाइव डेटा — मरीज़ की जानकारी localStorage में नहीं।",
    rolesHeading: "पाँच-भूमिका ढाँचा (फ़ाउंडेशन तैयार)",
    rolesSubheading: "लॉगिन और भूमिका-आधारित डैशबोर्ड अगले चरण में जोड़े जाएंगे।",
    dayAtHome: "घर पर दिन",
    teachBackVerified: "टीच-बैक सत्यापित",
    nextModuleNote: "फ़ाउंडेशन सत्यापित। अगला मॉड्यूल: प्रमाणीकरण और भूमिका-आधारित पहुँच।",
  },
  risk: {
    RED: "लाल • तुरंत ध्यान",
    AMBER: "अंबर • समीक्षा",
    GREEN: "हरा • सामान्य",
  },
};
