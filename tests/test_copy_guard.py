"""Copy guard: user-visible text stays plain.

Scans the frontend source and the backend package for em dashes, smart
quotes, planet/dignity/retrograde glyphs, and a short list of filler
words. Corpus parsing code is excluded because its regular expressions
must match those characters in classical texts. The AI prompt module is
excluded from the filler-word scan because it names the banned words in
its style rule.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

BANNED_CHARS = {
    "\u2014": "em dash",
    "\u201c": "smart quote",
    "\u201d": "smart quote",
    "\u2018": "smart quote",
    "\u2019": "smart quote",
    "\u2609": "Sun glyph",
    "\u263d": "Moon glyph",
    "\u2642": "Mars glyph",
    "\u263f": "Mercury glyph",
    "\u2643": "Jupiter glyph",
    "\u2640": "Venus glyph",
    "\u2644": "Saturn glyph",
    "\u260a": "Rahu glyph",
    "\u260b": "Ketu glyph",
    "\u27d0": "Ascendant glyph",
    "\u2605": "star symbol",
    "\u211e": "retrograde symbol",
}

BANNED_WORDS = re.compile(
    r"\b(delve|unlock|tapestry|seamless|cutting-edge|revolutionary|"
    r"embark|cosmic|celestial)\b",
    re.IGNORECASE,
)

# Regexes that must match punctuation in classical corpus text.
CHAR_EXEMPT = {
    ROOT / "nakshatra" / "ai" / "corpus.py",
    ROOT / "nakshatra" / "ai" / "validate.py",
}
# Names the banned words in its style rule.
WORD_EXEMPT = {ROOT / "nakshatra" / "ai" / "prompts.py"}


def _scoped_files():
    for base in (ROOT / "web" / "src", ROOT / "nakshatra"):
        for path in sorted(base.rglob("*")):
            if path.is_file() and path.suffix in {".ts", ".tsx", ".py", ".css"}:
                yield path


def test_no_em_dashes_smart_quotes_or_glyphs_in_user_visible_source():
    offenders = []
    for path in _scoped_files():
        if path in CHAR_EXEMPT:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for char, label in BANNED_CHARS.items():
            if char in text:
                offenders.append(f"{path.relative_to(ROOT)}: {label}")
    assert offenders == []


def test_no_filler_words_in_user_visible_source():
    offenders = []
    for path in _scoped_files():
        if path in WORD_EXEMPT:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for match in BANNED_WORDS.finditer(text):
            offenders.append(f"{path.relative_to(ROOT)}: {match.group(0)}")
    assert offenders == []
