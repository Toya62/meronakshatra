# Retrieval Spot-Check (Phase 3, S2)

Date: 2026-12-07
Branch: `feat/ai-consultation` (tip `7dd43d25` at check time)
Index: 7,147 chunks, 11 files, `intfloat/multilingual-e5-base`

> Update (2026-12-27): the index was rebuilt after adding seven public-domain
> works, so it now holds 15,414 chunks from 18 files. The spot-check numbers
> below were measured on the earlier 7,147-chunk index and are kept as a
> historical record. `tests/test_golden_eval.py` is the live reference for the
> current index.

Method: the committed `index/corpus.jsonl` (7,147 lines) was loaded and run
through the real `HybridRetriever` from the branch, BM25 channel only
(`embedder=None`). The dense channel needs the e5 model downloaded, so the
dense spot-check still needs a live run; the dense floor itself is covered
by the isolated test `test_fix_s2_dense_floor_isolated` in
`tests/test_golden_eval.py`, which runs against the real retrieval code.

## 1. ConceptMap grounding

Every expansion term in `ConceptMap.CONCEPTS` was checked against the corpus
text. 8 terms never occur anywhere in the corpus; they are dead weight in
the expansion (harmless, since the other terms still match):

- career: `D10`, `Dashamsa`
- timing: `Timing of Events`
- health: `Roga Bhava`, `Ayur Bhava`, `Ayurveda`, `Prakriti`
- identity: `Prakriti`

All other expansion terms are present:

| concept | terms present |
|---|---|
| career | 10/12 |
| timing | 7/8 |
| marriage | 8/8 |
| wealth | 6/6 |
| health | 11/15 |
| children | 4/4 |
| education | 5/5 |
| travel | 5/5 |
| spirituality | 7/7 |
| remedies | 5/5 |
| identity | 9/10 |

`CONCEPTS` itself was left unchanged: trimming dead terms is optional
cleanup, not a correctness fix, and the map is covered by the existing
Phase 3 tests.

## 2. Ten-question spot-check (BM25 channel, top 1)

All 10 questions returned an on-topic top chunk. Nonsense control returned
zero chunks (`[]`), so the floor is engaged.

| # | question | top chunk | on-topic |
|---|---|---|---|
| 1 | What does my Saturn period mean for my career? | Phaladeepika 11.5, Timing of Professional Advancement and Career Milestones | yes |
| 2 | When will I get married? | Phaladeepika 10.6, Timing of Marriage via Vimshottari Dasha and Gochara Transits | yes |
| 3 | Tell me about my health and vitality | Ancient Hindu Astrology, The First House (Tanu Bhava) | yes |
| 4 | What are the remedies for Sade Sati? | Lal Kitab 1.1, General Principles of Lal Kitab Upayas | yes |
| 5 | What is Gajakesari Yoga? | BPHS 36.3-4, GAJAKESARI YOGA | yes |
| 6 | What does my 7th house say about my spouse? | Vedic Classical Rules 1.31, Jupiter in the 7th House (Kalatra Bhava) | yes |
| 7 | How is my financial stability this year? | Vedic Classical Rules 4.2, Pratyantardasha Micro-Timing | yes |
| 8 | Explain Neecha Bhanga Raj Yoga | Phaladeepika 6.10, Neechabhanga Raja Yoga Rules | yes |
| 9 | What business or profession suits my 10th house? | Phaladeepika 11.1, Karma Bhava Definition and Scope of Professional Destiny | yes |
| 10 | Give me a Lal Kitab remedy for my Saturn placement | Lal Kitab 1.1, General Principles of Lal Kitab Upayas | yes |

## 3. Floor calibration (re-measured on the 15,414-chunk index)

Re-measured 2026-12-27 after the seven public-domain works were added
(real `intfloat/multilingual-e5-base` embedder, real hybrid retriever):

- Dense floor `DEFAULT_DENSE_FLOOR = 0.837` is unchanged. The 8 off-topic
  probes top out at 0.8335 (all below the floor); the 6 golden retrieval
  queries and 4 classical retrieval queries reach top-1 0.8379-0.8810 and
  each has at least one chunk at or above the floor.
- BM25 floor `DEFAULT_BM25_FLOOR = 12.0` is unchanged. Top-5 BM25 scores
  for the same 10 on-topic queries are all at least 14.05. BM25 scores
  grow with corpus size, so on the larger index two off-topic probes
  ("bread/water/flour" and "car/oil/fix") crossed 12.0.
- Lexical-only confirmation (new): when the dense channel is active and
  no chunk clears the dense floor, a BM25 hit enters fusion only if it
  covers at least half of the query's content tokens (stopwords ignored).
  All 8 off-topic probes now return nothing; for example the
  "bread/water/flour" probe covers at most 2 of 6 content tokens.
- The isolated test `test_fix_s2_dense_floor_isolated` in
  `tests/test_golden_eval.py` still proves the floor mechanism with fixed
  cosine scores (0.80 excluded, 0.90 admitted, BM25 held at zero overlap).


## 4. Still open

- Dense-channel spot-check with the real e5 model: same 10 questions,
  record top chunk and whether it beats the BM25 top chunk.
- Re-measure the floor calibration numbers on the live index.
