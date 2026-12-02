import { messages } from "./messages.mjs";

export function resolveLocale(preferences) {
  for (const preference of preferences) {
    try {
      const tag = new Intl.Locale(preference);
      if (tag.language === "zh") return tag.maximize().script === "Hant" ? "zh-Hant" : "zh-Hans";
      if (["en", "ja", "ko", "es", "fr"].includes(tag.language)) return tag.language;
    } catch { /* Continue with the next device preference. */ }
  }
  return "en";
}

const languageKey = "size-matter-language";
function savedLanguage() {
  try {
    return globalThis.localStorage?.getItem(languageKey);
  } catch {
    return null;
  }
}

const languageOverride = globalThis.location ? new URL(location.href).searchParams.get("lang") ?? savedLanguage() : null;
const manualLanguage = languageOverride === "en" || Object.hasOwn(messages, languageOverride) ? languageOverride : "";
export const locale = manualLanguage || resolveLocale(globalThis.navigator?.languages ?? [globalThis.navigator?.language]);

export function initializeLanguageSelector(select) {
  select.value = manualLanguage;
  select.addEventListener("change", () => {
    const url = new URL(location.href);
    try {
      if (select.value) localStorage.setItem(languageKey, select.value);
      else localStorage.removeItem(languageKey);
      url.searchParams.delete("lang");
    } catch {
      url.searchParams.set("lang", select.value);
    }
    if (url.href === location.href) location.reload();
    else location.replace(url);
  });
}
export function t(key, values = {}) {
  const template = messages[locale]?.[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (token, name) => values[name] ?? token);
}

export function number(value, digits) {
  return value.toLocaleString(locale, { minimumFractionDigits: digits ?? 0, maximumFractionDigits: digits ?? 2 });
}

export function formatEstimate(pointCm, unit) {
  return unit === "in" ? `${number(pointCm / 2.54, 2)} in` : `${number(pointCm, 1)} cm`;
}

const regions = new Intl.DisplayNames([locale], { type: "region", fallback: "none" });
export function regionName(country) {
  return locale === "en" ? country.name : regions.of(country.code) ?? country.name;
}

// Translate static text without replacing nested controls, highlights or event handlers.
export function localizePage(doc) {
  doc.documentElement.lang = locale;
  doc.title = t(doc.title);
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const key = node.data.trim();
    if (key && messages[locale]?.[key]) node.data = node.data.replace(key, () => t(key));
  }
  for (const attr of ["aria-label", "alt", "placeholder"]) {
    for (const element of doc.querySelectorAll(`[${attr}]`)) {
      element.setAttribute(attr, t(element.getAttribute(attr)));
    }
  }
}
