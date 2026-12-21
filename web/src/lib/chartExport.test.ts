import assert from "node:assert/strict";
import test from "node:test";
import { resolveCssVarsInMarkup } from "./chartExport.ts";

test("resolveCssVarsInMarkup replaces tokens and uses fallbacks", () => {
  const out = resolveCssVarsInMarkup(
    '<rect fill="var(--chart-bg)" stroke="var(--missing, #abc)" /><text fill="var(--text-high)">',
    { "--chart-bg": "#fffdf7", "--text-high": "var(--ink)", "--ink": "#1b1b1b" },
  );
  assert.equal(
    out,
    '<rect fill="#fffdf7" stroke="#abc" /><text fill="#1b1b1b">',
  );
});

test("resolveCssVarsInMarkup keeps font stacks valid inside XML attributes", () => {
  const out = resolveCssVarsInMarkup(
    '<text font-family="var(--font-serif)">x</text>',
    { "--font-serif": '"Marcellus", "Marcellus Fallback", Georgia, serif' },
  );
  assert.equal(
    out,
    "<text font-family=\"'Marcellus', 'Marcellus Fallback', Georgia, serif\">x</text>",
  );
  assert.ok(!out.includes('font-family=""'));
});
