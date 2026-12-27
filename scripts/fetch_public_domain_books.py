#!/usr/bin/env python3
"""Download and build the public-domain classical Vedic astrology corpus works.

Run from the repository root:

    python scripts/fetch_public_domain_books.py

The script downloads the exact Internet Archive OCR full text for each work,
trims archive front matter and trailing advertisements, and writes:

    corpus/<slug>/<slug>.txt
    corpus/<slug>/meta.json

All sources are public domain (published before 1929, or carrying a Public
Domain Mark / CC0 dedication on Internet Archive). Modern copyrighted
translations are deliberately excluded. Existing corpus works are untouched.

Requires only the Python standard library for downloading and writing.
Chunk counts are printed when nakshatra is importable.
"""

from __future__ import annotations

import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CORPUS_DIR = ROOT / "corpus"

WORKS: list[dict[str, object]] = [
    {
        "slug": "brihat_jataka",
        "work": "Brihat Jataka",
        "translator": "N. Chidambaram Iyer (1885)",
        "license": (
            "Public domain. Published 1885 (pre-1929); Internet Archive item "
            "carries Public Domain Mark 1.0."
        ),
        "source": "https://archive.org/details/b2488442x",
        "category": "Predictive classic (natal horoscopy)",
        "note": (
            "Varahamihira, Brihat Jataka, translated by N. Chidambaram Iyer, "
            "Madras: Foster Press, 1885. Cleaned OCR; translator's introduction "
            "and reference tables retained."
        ),
        "url": "https://archive.org/download/b2488442x/b2488442x_djvu.txt",
        "start_marker": "INTRODUCTION.",
        "end_marker": None,
        "include_end_marker": False,
    },
    {
        "slug": "brihat_samhita",
        "work": "Brihat Samhita",
        "translator": "N. Chidambaram Iyer (1884)",
        "license": (
            "Public domain. Published 1884-1885 (pre-1929); Internet Archive item "
            "carries Public Domain Mark 1.0."
        ),
        "source": "https://archive.org/details/b29353130",
        "category": "Classical samhita (mundane and predictive astrology)",
        "note": (
            "Varahamihira, The Brihat Samhita, translated by N. Chidambaram Iyer, "
            "Madras, 1884-1885. Cleaned OCR; translator's introduction retained."
        ),
        "url": "https://archive.org/download/b29353130/b29353130_djvu.txt",
        "start_marker": "INTRODUCTION.",
        "end_marker": None,
        "include_end_marker": False,
    },
    {
        "slug": "jataka_parijata_notes",
        "work": "Jataka Parijata Notes",
        "translator": "V. Subrahmanya Sastri (1915)",
        "license": "Public domain. Published 1915 (pre-1929); Irish Press, Madras.",
        "source": "https://archive.org/details/ksu.h1288.notestojatakapar0000vsub",
        "category": "Predictive classic commentary (Jataka Parijata)",
        "note": (
            "V. Subrahmanya Sastri, Notes to Jatakaparijata, Adhyayas 1-7, "
            "Irish Press, 1915. English commentary on Vaidyanatha Dikshita's "
            "Jataka Parijata. Cleaned OCR; garbled Sanskrit glyph runs are "
            "dropped by the corpus filter."
        ),
        "url": (
            "https://archive.org/download/ksu.h1288.notestojatakapar0000vsub/"
            "ksu.h1288.notestojatakapar0000vsub_djvu.txt"
        ),
        "start_marker": "Jyotisha Sastra, the science of the planets",
        "end_marker": None,
        "include_end_marker": False,
    },
    {
        "slug": "surya_siddhanta",
        "work": "Surya Siddhanta",
        "translator": "Rev. Ebenezer Burgess (1860)",
        "license": (
            "Public domain. Published 1860 (pre-1929); Internet Archive item "
            "carries Public Domain Mark 1.0."
        ),
        "source": "https://archive.org/details/bub_gb_AhXKVWQ_1ZsC",
        "category": "Astronomy foundation",
        "note": (
            "Translation of the Surya-Siddhanta, a text-book of Hindu astronomy, "
            "with notes and appendix, Journal of the American Oriental Society "
            "vol. 6, New Haven, 1860. Cleaned OCR."
        ),
        "url": "https://archive.org/download/bub_gb_AhXKVWQ_1ZsC/bub_gb_AhXKVWQ_1ZsC_djvu.txt",
        "start_marker": "A TEXT-BOOK OF HINDU ASTRONOMY",
        "end_marker": None,
        "include_end_marker": False,
    },
    {
        "slug": "hindu_astronomy",
        "work": "Hindu Astronomy",
        "translator": "W. Brennand (1896)",
        "license": "Public domain. Published 1896 (pre-1929); London: Chas. Straker & Sons.",
        "source": "https://archive.org/details/brennand-hindu-astronomy",
        "category": "Astronomy foundation",
        "note": (
            "W. Brennand, Hindu Astronomy, London: Chas. Straker & Sons, 1896. "
            "Covers Hindu astronomical methods, planets, nakshatras, and the "
            "Surya Siddhanta. Cleaned OCR."
        ),
        "url": (
            "https://archive.org/download/brennand-hindu-astronomy/"
            "BRENNAND%20Hindu%20astronomy%20_djvu.txt"
        ),
        "start_marker": "PREFACE.",
        "end_marker": None,
        "include_end_marker": False,
    },
    {
        "slug": "hindu_book_of_astrology",
        "work": "The Hindu Book of Astrology",
        "translator": "Bhakti Seva (1902)",
        "license": (
            "Public domain. Published 1902 (pre-1929); copyright notice dated "
            "1902 by The New York Magazine of Mysteries."
        ),
        "source": "https://archive.org/details/hindubookastrol00sevagoog",
        "category": "Predictive (early 20th century)",
        "note": (
            "Bhakti Seva, The Hindu Book of Astrology, or, Yogic Knowledge of the "
            "Stars and Planetary Forces, New York, 1902. Sign-by-sign predictive "
            "text and Yogic rules; magazine advertisements trimmed."
        ),
        "url": (
            "https://archive.org/download/hindubookastrol00sevagoog/"
            "hindubookastrol00sevagoog_djvu.txt"
        ),
        "start_marker": "CONTENTS.",
        "end_marker": "THE MAGAZINE OF MYSTERIES IS THE PHENOME-",
        "include_end_marker": False,
    },
    {
        "slug": "astrology_and_vedanta",
        "work": "Astrology and Its Connection with Vedanta",
        "translator": "C. Venkata Rao (1899)",
        "license": (
            "Public domain. Published 1899 (pre-1929); Bellary: Rama Vilasa Press."
        ),
        "source": "https://archive.org/details/astrologyitsconn00venk",
        "category": "Predictive and philosophical",
        "note": (
            "C. Venkata Rao, Astrology and its Connection with Vedanta, Part I, "
            "Bellary: Rama Vilasa Press, 1899. Plain-language introduction to "
            "Hindu predictive astrology. Cleaned OCR."
        ),
        "url": "https://archive.org/download/astrologyitsconn00venk/astrologyitsconn00venk_djvu.txt",
        "start_marker": "PREFACE.",
        "end_marker": "Finis",
        "include_end_marker": True,
    },
]

NOISE_LINE = re.compile(
    r"^\s*(?:Digitized by (?:Google|Microsoft|the Internet Archive).*|"
    r"https?://(?:www\.)?archive\.org/\S*)\s*$",
    re.IGNORECASE,
)


def _download(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "MeroNakshatra-corpus-builder/1.0"})
    with urllib.request.urlopen(request, timeout=120) as response:
        return str(response.read().decode("utf-8", errors="ignore"))


def _find_from_line_start(text: str, marker: str) -> int:
    pos = text.find(marker)
    if pos < 0:
        return 0
    return text.rfind("\n", 0, pos) + 1


def trim_text(
    text: str,
    start_marker: str | None,
    end_marker: str | None,
    include_end_marker: bool = False,
) -> str:
    """Trim archive front matter and trailing non-book pages."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    if start_marker:
        pos = _find_from_line_start(text, start_marker)
        if pos:
            text = text[pos:]
    if end_marker:
        pos = text.find(end_marker)
        if pos >= 0:
            text = text[: pos + len(end_marker)] if include_end_marker else text[:pos]
    lines = [line.rstrip() for line in text.splitlines()]
    lines = [line for line in lines if not NOISE_LINE.match(line)]
    cleaned = "\n".join(lines)
    cleaned = re.sub(r"\n{4,}", "\n\n\n", cleaned)
    return cleaned.strip() + "\n"


def build_meta(spec: dict[str, object]) -> dict[str, str]:
    return {
        "work": str(spec["work"]),
        "translator": str(spec["translator"]),
        "license": str(spec["license"]),
        "source": str(spec["source"]),
        "category": str(spec["category"]),
        "note": str(spec["note"]),
    }


def fetch_work(spec: dict[str, object], raw_cache: Path | None = None) -> tuple[Path, str]:
    slug = str(spec["slug"])
    work_dir = CORPUS_DIR / slug
    work_dir.mkdir(parents=True, exist_ok=True)

    raw_text = ""
    if raw_cache is not None:
        cached = raw_cache / f"{slug}_raw.txt"
        if cached.is_file():
            raw_text = cached.read_text(encoding="utf-8", errors="ignore")
    if not raw_text:
        raw_text = _download(str(spec["url"]))
        if raw_cache is not None:
            raw_cache.mkdir(parents=True, exist_ok=True)
            (raw_cache / f"{slug}_raw.txt").write_text(raw_text, encoding="utf-8")

    text = trim_text(
        raw_text,
        spec.get("start_marker") if isinstance(spec.get("start_marker"), str) else None,
        spec.get("end_marker") if isinstance(spec.get("end_marker"), str) else None,
        bool(spec.get("include_end_marker")),
    )
    text_path = work_dir / f"{slug}.txt"
    text_path.write_text(text, encoding="utf-8")
    (work_dir / "meta.json").write_text(
        json.dumps(build_meta(spec), indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return text_path, text


def main(argv: list[str]) -> int:
    raw_cache = Path(argv[1]) if len(argv) > 1 else None
    try:
        from nakshatra.ai.corpus import chunk_text
    except Exception:  # pragma: no cover - optional reporting only
        chunk_text = None

    total_chunks = 0
    for spec in WORKS:
        path, text = fetch_work(spec, raw_cache=raw_cache)
        line = f"{spec['slug']}: {len(text) // 1024} KB written to {path.relative_to(ROOT)}"
        if chunk_text is not None:
            chunks, _stats = chunk_text(
                text, work=str(spec["work"]), source_file=path.name
            )
            total_chunks += len(chunks)
            line += f", {len(chunks)} chunks"
        print(line)
    if chunk_text is not None:
        print(f"Total new chunks: {total_chunks}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
