---
name: vedic-beginner-prediction
description: Use when reading a Vedic birth chart for a beginner, writing or reviewing consultation answers, extending the classical RAG corpus, or changing the chart opening insight. Covers the four-step prediction method, citation rules, bilingual copy, and the app modules that hold the computed facts.
license: Same as this repository (original project skill, not copied from another repository)
---

# Vedic Beginner Prediction

A working method for this repository. It joins three things:

1. Computed chart facts (Swiss Ephemeris engine). These are ground truth.
2. The classical library (public-domain works in `corpus/`, indexed in `index/`).
3. Plain-language coaching so a beginner can repeat the reasoning themselves.

Never invent a placement, a date, a transit, or a verse. If a value is not in
the computed chart or a retrieved passage, say it is not available.

## When to use this skill

- Writing or reviewing an AI consultation answer, prompt, or starter question.
- Explaining a chart to a beginner, in English or Nepali.
- Extending the corpus (`corpus/<slug>/`), the retriever, or the index.
- Changing the opening reading (`nakshatra/insight.py`, `POST /chart/insight`).
- Restyling the Kundali, Consult, Planner, or landing UI that shows these facts.

## Step 1: Read the promise

Start with Lagna, the Moon (nakshatra, pada, sign), and the Sun.

- Which houses do they rule? Where do they sit?
- What does the Lagna lord do? (house, sign, dignity, nakshatra)
- Classical basis: Brihat Parashara Hora Shastra on the Lagna and its lord,
  Phaladeepika on the three pillars (Lagna, Moon, Sun), Saravali on planetary
  placements, Brihat Jataka on sign qualities.

Say each Sanskrit term once in plain words. Example: "Lagna (the rising sign
at birth) is Leo."

## Step 2: Check the strength

Read dignity, retrogression, combustion, house placement, and the relevant
divisional chart (D9 for marriage and dharma, D10 for career).

- A planet with a promise but weak strength gives fruit late or with effort.
- A strong planet in a difficult house still carries the difficulty.
- Use the computed Shadbala and dignity fields; never estimate them by feel.

## Step 3: Find the yogas

Look for conjunctions, aspects, and exchanges that link houses of wealth (2, 11),
work (10), family (4), and fortune (9).

- Name the yoga the way the classical text names it, then explain the logic.
- Check for cancellation (neecha bhanga, dosha exceptions) before calling
  something a problem.
- `build_chart_insight()` reports one signature yoga from the computed chart.
  If it is null, do not force one.

## Step 4: Time it with dasha

- Mahadasha sets the chapter; Antardasha sets the subplot; Pratyantardasha
  refines the timing.
- Read the dasha lord as the house lord it is in the natal chart, then add
  transits (gochar) on top.
- Use only dates from the computed Vimshottari tree (for example
  `md_end`, `ad_end`). Never round or guess a date.
- For daily advice, use the planner engine (`POST /planner/day`) instead of
  making claims about the day.

## Answer shape for beginners

1. One-line answer in plain words.
2. Chart factor: name the placement, house, and dasha from the computed context.
3. Classical voice: cite the retrieved passage as `[n]` with work and chapter
   or verse when the reference gives one.
4. One practical step the reader can take today.
5. Invite a follow-up in the reader's language.

Keep the app's copy rules: no em dashes, no smart quotes, no planet or star
glyphs, and none of the filler words blocked by `tests/test_copy_guard.py`
(see that file for the list). English is plain and calm; Nepali uses natural
Devanagari with the same facts and dates.

## Where the facts live

| Need | Module or endpoint |
| --- | --- |
| Natal chart, vargas, dashas | `nakshatra/engine.py`, `POST /chart` |
| Short opening reading | `nakshatra/insight.py`, `POST /chart/insight` |
| Daily score, windows, transits | `nakshatra/planner.py`, `POST /planner/day` |
| Library list for the UI | `GET /rag/library` (reads `index/manifest.json`) |
| Ask with citations | `nakshatra/ai/retrieval.py`, `POST /rag/ask/stream` |
| AI voice rules | `nakshatra/ai/prompts.py` (base prompt plus beginner coach) |
| Corpus gate and chunking | `nakshatra/ai/corpus.py` (`meta.json` requires work, translator, license, source, category) |
| Corpus inventory and rejected scans | `docs/classical-library.md` |

## Adding a classical work

1. Confirm the work and the specific translation are public domain or CC0.
   Record the evidence (publication year, archive item, licence mark) in
   `meta.json` and in `docs/classical-library.md`. When a translation is still
   in copyright, do not add it; list it under "Candidates reviewed and not added".
2. Put the text under `corpus/<slug>/` with `meta.json` fields: `work`,
   `translator`, `license`, `source`, `category` (`classical` or `modern`).
3. Trim archive covers, library stamps, and trailing advertisements with
   `scripts/fetch_public_domain_books.py` (standard library only).
4. Re-ingest without re-embedding unchanged chunks: keep old vectors by matching
   `(work, source_file, char_start, char_end, text)` from `records.json`, embed
   only the new chunks with `intfloat/multilingual-e5-base`, and save
   `records.json`, `vectors.npy`, `corpus.jsonl`, and `manifest.json`.
5. Check that `vectors.npy` rows equal `manifest.json` `total_chunks`, then
   update the counts in `tests/test_golden_eval.py`, `docs/ai-deploy-checklist.md`,
   and `docs/classical-library.md`.

## Guardrails

- The opening reading is deterministic and template-built. It must not call a
  language model, and it must not mix in live transits.
- Planner windows and the 24-hour rhythm strip come only from computed
  `best_windows` and `avoid_windows`. Do not add invented hours or scores.
- In Nepali answers, do not emit citation markers that the UI cannot parse;
  the prompt layer already enforces this. Keep the same citation rules in the
  text.
- Keep both languages in step. Every new UI string goes into
  `web/src/lib/i18n/types.ts`, `dictionaries/en.ts`, and `dictionaries/ne.ts`;
  `parity.test.ts` checks the key sets.
- Run the smallest relevant checks: `pytest tests/test_insight.py
  tests/test_rag_library.py tests/test_copy_guard.py -q`, `ruff check`,
  `mypy nakshatra`, and in `web/`: `npx tsc --noEmit`, `npm run test:i18n`,
  `npm run test:lib`.
