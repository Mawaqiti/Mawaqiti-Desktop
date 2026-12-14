import type { Method, Prayer } from "./prayer";
import type { Accent, Language } from "./prefs";

const en = {
  app: "Mawaqiti",
  prayers: { fajr: "Fajr", sunrise: "Sunrise", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" } as Record<Prayer, string>,
  methods: {
    MuslimWorldLeague: "Muslim World League",
    Egyptian: "Egyptian General Authority",
    Karachi: "University of Karachi",
    UmmAlQura: "Umm al-Qura, Makkah",
    Dubai: "Dubai",
    MoonsightingCommittee: "Moonsighting Committee",
    NorthAmerica: "ISNA (North America)",
    Kuwait: "Kuwait",
    Qatar: "Qatar",
    Singapore: "Singapore",
    Tehran: "Tehran",
    Turkey: "Diyanet (Turkey)",
    Mawaqiti: "Mawaqiti Calendar (Arab towns)",
  } as Record<Method, string>,
  accents: { emerald: "Emerald", sky: "Sky", indigo: "Indigo", violet: "Violet", rose: "Rose", mono: "Mono" } as Record<Accent, string>,

  // Title bar
  back: "Back (Esc)",
  compact: "Compact view",
  expanded: "Expanded view",
  settings: "Settings",
  minimize: "Minimize",
  closeToTray: "Close to tray",

  // Dashboard
  changeLocation: "Change location",
  nextPrayer: "Next prayer",
  at: "at",
  tomorrow: "tomorrow",
  inHM: "in {h}h {m}m",
  inM: "in {m} min",
  open: "Open Mawaqiti",
  quit: "Quit",
  update: "Install update {v}",
  endOfFajr: "End of Fajr",
  passed: "Passed",
  upcoming: "Upcoming",

  // Welcome
  welcomeTitle: "Where do you pray?",
  welcomeBody: "Pick your city and you're set. Times are calculated right on your PC.",
  welcomeFoot: "The calculation method is picked for your country. You can change it in Settings.",

  // Settings
  autoSaved: "Changes are saved automatically.",
  general: "General",
  accent: "Accent color",
  accentHint: "Highlights, the countdown and reminders.",
  language: "Language",
  languageHint: "The language Mawaqiti is shown in.",
  startup: "Start with Windows",
  startupHint: "Keeps reminders working after you restart your PC. Starts quietly in the tray.",
  prayerTimes: "Prayer times",
  cancel: "Cancel",
  change: "Change",
  method: "Calculation method",
  methodHint: "Use the one your local mosque follows.",
  recommendedHere: "Recommended for your area.",
  usuallyUses: (method: string) => `Your area usually uses ${method}.`,
  useRecommended: "Use recommended",
  recommendedTag: " (recommended)",
  asr: "Asr time",
  asrHint: "Standard: Shafi'i, Maliki, Hanbali. Hanafi: later Asr.",
  standard: "Standard",
  hanafi: "Hanafi",
  previewTitle: "Today with these settings",
  previewFoot: "Reminders come 5 minutes before each prayer, and at the time.",
  testReminder: "Show a test reminder",
  about: "About",
  aboutText: "Never miss a prayer. Gentle reminders for each prayer time, light on your PC. Free and open source.",
  version: "Version {v}",

  // City search
  searchCity: "Search for your city…",
  cities: "Cities",
  noCity: "No city found. Try another spelling.",
  searchFailed: "Search failed. Check your connection.",

  // Alert
  inFive: "In 5 minutes",
  itsTime: "It's time to pray",
  dismiss: "Dismiss reminder",
};

const ar: typeof en = {
  app: "مواقيتي",
  prayers: { fajr: "الفجر", sunrise: "الشروق", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" },
  methods: {
    MuslimWorldLeague: "رابطة العالم الإسلامي",
    Egyptian: "الهيئة المصرية العامة للمساحة",
    Karachi: "جامعة العلوم الإسلامية بكراتشي",
    UmmAlQura: "أم القرى، مكة المكرمة",
    Dubai: "دبي",
    MoonsightingCommittee: "لجنة رصد الأهلّة",
    NorthAmerica: "الجمعية الإسلامية لأمريكا الشمالية",
    Kuwait: "الكويت",
    Qatar: "قطر",
    Singapore: "سنغافورة",
    Tehran: "طهران",
    Turkey: "رئاسة الشؤون الدينية (تركيا)",
    Mawaqiti: "تقويم مواقيتي (البلدات العربية)",
  },
  accents: { emerald: "زمرّدي", sky: "سماوي", indigo: "نيلي", violet: "بنفسجي", rose: "وردي", mono: "أحادي" },

  back: "رجوع (Esc)",
  compact: "عرض مصغّر",
  expanded: "عرض موسّع",
  settings: "الإعدادات",
  minimize: "تصغير",
  closeToTray: "إخفاء إلى شريط المهام",

  changeLocation: "تغيير الموقع",
  nextPrayer: "الصلاة القادمة",
  at: "الساعة",
  tomorrow: "غدًا",
  inHM: "بعد {h} س {m} د",
  inM: "بعد {m} د",
  open: "فتح مواقيتي",
  quit: "إنهاء",
  update: "تثبيت التحديث {v}",
  endOfFajr: "نهاية وقت الفجر",
  passed: "مضت",
  upcoming: "قادمة",

  welcomeTitle: "أين تصلّي؟",
  welcomeBody: "اختر مدينتك وانتهى الأمر. تُحسب المواقيت على جهازك.",
  welcomeFoot: "نختار طريقة الحساب المناسبة لبلدك، ويمكنك تغييرها من الإعدادات.",

  autoSaved: "تُحفظ التغييرات تلقائيًا.",
  general: "عام",
  accent: "لون التمييز",
  accentHint: "للعناصر المميّزة والعدّ التنازلي والتنبيهات.",
  language: "اللغة",
  languageHint: "لغة عرض التطبيق.",
  startup: "التشغيل مع ويندوز",
  startupHint: "لتبقى التنبيهات تعمل بعد إعادة تشغيل الجهاز. يعمل بهدوء في شريط المهام.",
  prayerTimes: "مواقيت الصلاة",
  cancel: "إلغاء",
  change: "تغيير",
  method: "طريقة الحساب",
  methodHint: "اختر الطريقة التي يتّبعها مسجدك.",
  recommendedHere: "الموصى بها لمنطقتك.",
  usuallyUses: (method) => `المعتمد عادةً في منطقتك: ${method}.`,
  useRecommended: "استخدم الموصى بها",
  recommendedTag: " (موصى بها)",
  asr: "وقت العصر",
  asrHint: "الجمهور: الشافعي والمالكي والحنبلي. الحنفي: عصر متأخر.",
  standard: "الجمهور",
  hanafi: "الحنفي",
  previewTitle: "اليوم بهذه الإعدادات",
  previewFoot: "يصلك تنبيه قبل كل صلاة بخمس دقائق، وعند دخول وقتها.",
  testReminder: "عرض تنبيه تجريبي",
  about: "حول التطبيق",
  aboutText: "لا تفوّت صلاتك. تذكير لطيف بمواقيت الصلاة، خفيف على جهازك. مجاني ومفتوح المصدر.",
  version: "الإصدار {v}",

  searchCity: "ابحث عن مدينتك…",
  cities: "المدن",
  noCity: "لم نجد المدينة. جرّب كتابة أخرى.",
  searchFailed: "فشل البحث. تحقّق من اتصالك.",

  inFive: "بعد 5 دقائق",
  itsTime: "حان وقت الصلاة",
  dismiss: "إغلاق التنبيه",
};

export const DICT = { en, ar };

/** Current language; read `DICT[i18n.lang]` in markup and it updates when this changes. */
export const i18n = $state({ lang: "en" as Language });

export function setLang(lang: Language) {
  i18n.lang = DICT[lang] ? lang : "en";
  document.documentElement.lang = i18n.lang;
  document.documentElement.dir = i18n.lang === "ar" ? "rtl" : "ltr";
}

// Arabic keeps Western digits (05:03), as local calendars print them; English follows the system's clock format.
const locale = () => (i18n.lang === "ar" ? "ar-u-nu-latn" : undefined);

export const fmt = (d: Date) => d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
export const fmtDay = (d: Date) => d.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
export const fmtHijri = (d: Date) =>
  new Intl.DateTimeFormat(`${i18n.lang}-u-ca-islamic-umalqura-nu-latn`, { day: "numeric", month: "long", year: "numeric" }).format(d);

/** "in 1h 23m" / "in 5 min" in the current language (the tray builds the same text in Rust from inHM/inM). */
export const inTime = (h: number, m: number) =>
  (h ? DICT[i18n.lang].inHM : DICT[i18n.lang].inM).replace("{h}", String(h)).replace("{m}", String(m));
