import assert from "node:assert/strict";
import test from "node:test";
import { resolveLocale } from "../src/i18n.mjs";
import { messages } from "../src/messages.mjs";

test("device language priority and explicit Chinese scripts are respected", () => {
  for (const [preferences, expected] of [
    [["zh-HK"], "zh-Hant"], [["zh-TW"], "zh-Hant"], [["zh-CN"], "zh-Hans"],
    [["zh-Hans-TW"], "zh-Hans"], [["zh-Hant-CN"], "zh-Hant"],
    [["de", "fr-CA", "en"], "fr"], [["en-US", "ko"], "en"], [["ko-KR"], "ko"],
    [["ja-JP"], "ja"], [["es-MX"], "es"], [["bad_tag", "fr"], "fr"], [["de"], "en"],
  ]) assert.equal(resolveLocale(preferences), expected);
});

test("every language covers the same scanner messages and interpolation fields", () => {
  const keys = Object.keys(messages.fr).sort();
  const fields = text => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const catalog of Object.values(messages)) {
    assert.deepEqual(Object.keys(catalog).sort(), keys);
    for (const key of keys) {
      assert.ok(catalog[key].trim());
      assert.deepEqual(fields(catalog[key]), fields(key));
    }
  }
});
