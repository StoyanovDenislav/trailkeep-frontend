// Translations without a library. Messages live in src/locales/<code>.json (flat "screen.thing" keys);
// see src/locales/README.md. English is bundled, every other language loads when it is chosen.
import { Fragment, h, ref } from "vue";
import en from "@/locales/en.json";

// Native names, in the order the picker lists them
const NAMES = {
  en: "English",
  bg: "Български",
  hr: "Hrvatski",
  cs: "Čeština",
  da: "Dansk",
  nl: "Nederlands",
  et: "Eesti",
  fi: "Suomi",
  fr: "Français",
  de: "Deutsch",
  el: "Ελληνικά",
  hu: "Magyar",
  ga: "Gaeilge",
  it: "Italiano",
  lv: "Latviešu",
  lt: "Lietuvių",
  mt: "Malti",
  pl: "Polski",
  pt: "Português",
  ro: "Română",
  sk: "Slovenčina",
  sl: "Slovenščina",
  es: "Español",
  sv: "Svenska",
  nb: "Norsk bokmål",
  is: "Íslenska",
  uk: "Українська",
  ru: "Русский",
  sr: "Српски",
  mk: "Македонски",
  sq: "Shqip",
  bs: "Bosanski",
  tr: "Türkçe",
  ca: "Català",
  gl: "Galego",
  eu: "Euskara",
  zh: "中文（简体）",
  ja: "日本語",
  ko: "한국어",
};

const loaders = Object.fromEntries(
  Object.entries(import.meta.glob(["./locales/*.json", "!./locales/en.json"])).map(([path, load]) => [path.match(/([\w-]+)\.json$/)[1], load]),
);
export const messages = { en }; // exported for tests

/** code → native name, only for languages that have a messages file (the picker grows as translations land). */
export const availableLocales = Object.fromEntries(Object.entries(NAMES).filter(([code]) => code === "en" || loaders[code]));

export const locale = ref("en");

/** Message for key in the current language, else English, else the key. A plural message picks its form by params.count. */
export function t(key, params = {}) {
  const code = locale.value;
  let lang = code;
  let msg = messages[code]?.[key];
  if (msg == null) [lang, msg] = ["en", en[key]];
  if (msg == null) return key;
  if (typeof msg === "object") msg = msg[new Intl.PluralRules(lang).select(params.count)] ?? msg.other;
  return msg.replace(/\{(\w+)\}/g, (m, name) =>
    !(name in params) ? m : typeof params[name] === "number" ? params[name].toLocaleString(code) : params[name],
  );
}

/** <T k="key"> renders a message whose {placeholders} are filled by named slots, e.g. a bold word in a sentence. */
export function T(props, { slots }) {
  return h(
    Fragment,
    t(props.k, props.params)
      .split(/\{(\w+)\}/)
      .map((part, i) => (i % 2 ? slots[part]?.() : part)),
  );
}
T.props = ["k", "params"];

/** First supported language in the browser's list: zh-TW → zh, nn/no → nb, pt-BR → pt; else en. */
export function matchLocale(tags, codes = Object.keys(availableLocales)) {
  for (const tag of tags) {
    const base = String(tag).toLowerCase().split(/[-_]/)[0];
    const code = base === "no" || base === "nn" ? "nb" : base;
    if (codes.includes(code)) return code;
  }
  return "en";
}

const KEY = "trailkeep.lang";

export async function setLocale(code, save = true) {
  if (!availableLocales[code]) code = "en";
  try {
    messages[code] ??= (await loaders[code]()).default;
  } catch {
    code = "en"; // file failed to load: stay readable
  }
  locale.value = code;
  document.documentElement.lang = code === "zh" ? "zh-Hans" : code;
  if (!save) return;
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* storage blocked: the choice lasts until reload */
  }
}

function savedLocale() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

const saved = savedLocale();
/** Resolves once the starting language is loaded (main.js mounts the app after it). */
export const ready = setLocale(
  availableLocales[saved] ? saved : matchLocale(typeof navigator === "undefined" ? [] : navigator.languages || [navigator.language]),
  false,
);
