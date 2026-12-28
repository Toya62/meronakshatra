# Classical Jyotish Library

The AI consultation answers from a local corpus of classical Vedic astrology
treatises. Each work lives in `corpus/<slug>/` with a `meta.json` license record
and one or more text files. `nakshatra/ai/corpus.py` refuses to ingest a work
without `work`, `translator` and `license` fields (the license gate), chunks the
text with a verse-aware splitter, and tags every chunk with planets, houses,
nakshatras and yogas for retrieval.

This page lists the works in the library and the public-domain sources added
on 2026-12-27.

## Added on 2026-12-27 (public domain only)

All seven works below were downloaded from Internet Archive OCR full text and
trimmed to the book itself (archive covers, library stamps, Google notices and
trailing magazine advertisements removed). The reproducible downloader is
`scripts/fetch_public_domain_books.py` (standard library only; run
`python scripts/fetch_public_domain_books.py` from the repository root).

| Slug | Work | Author / translator | Published | License basis | Source | Chunks |
| --- | --- | --- | --- | --- | --- | --- |
| `brihat_jataka` | Brihat Jataka | Varahamihira; trans. N. Chidambaram Iyer | 1885, Madras: Foster Press | Public domain (pre-1929); Internet Archive Public Domain Mark 1.0 | https://archive.org/details/b2488442x | 1178 |
| `brihat_samhita` | Brihat Samhita | Varahamihira; trans. N. Chidambaram Iyer | 1884-1885, Madras | Public domain (pre-1929); Internet Archive Public Domain Mark 1.0 | https://archive.org/details/b29353130 | 2728 |
| `jataka_parijata_notes` | Jataka Parijata Notes (Adhyayas 1-7) | V. Subrahmanya Sastri | 1915, Irish Press, Madras | Public domain (pre-1929) | https://archive.org/details/ksu.h1288.notestojatakapar0000vsub | 694 |
| `surya_siddhanta` | Surya Siddhanta | Trans. Rev. Ebenezer Burgess | 1860, New Haven (Journal of the American Oriental Society, vol. 6) | Public domain (pre-1929); Internet Archive Public Domain Mark 1.0 | https://archive.org/details/bub_gb_AhXKVWQ_1ZsC | 2070 |
| `hindu_astronomy` | Hindu Astronomy | W. Brennand | 1896, London: Chas. Straker & Sons | Public domain (pre-1929) | https://archive.org/details/brennand-hindu-astronomy | 1174 |
| `hindu_book_of_astrology` | The Hindu Book of Astrology | Bhakti Seva | 1902, New York Magazine of Mysteries | Public domain (pre-1929); copyright notice dated 1902 | https://archive.org/details/hindubookastrol00sevagoog | 212 |
| `astrology_and_vedanta` | Astrology and Its Connection with Vedanta | C. Venkata Rao | 1899, Bellary: Rama Vilasa Press | Public domain (pre-1929) | https://archive.org/details/astrologyitsconn00venk | 211 |

Total new chunks: 8,267. With the existing 7,147 chunks, a full re-ingest
produces 15,414 chunks.

## Existing works

Chunk counts are from `index/manifest.json` before the 2026-12-27 additions.
License text is quoted from each work's `meta.json`; the two modern excerpts
listed as excerpts are pre-existing reference material, not part of the new
public-domain additions.

| Work | Author / translator | License basis (from meta.json) | Chunks |
| --- | --- | --- | --- |
| BPHS | R. Santhanam | Sanskrit original public domain; English translation (R. Santhanam, 1984) freely distributed via Internet Archive | 3475 |
| Lal Kitab | Pt. B. M. Goswami, Pt. L. K. Vashisth, Pt. R. C. Joshi (1952) | Public domain classical treatise; educational compilation of traditional Upayas and precautions | 3483 |
| Phaladeepika | V. Subrahmanya Sastri (1937) | Public domain classical Sanskrit treatise; English translation published 1937, recorded as public domain | 58 |
| Vedic Classical Rules | Nakshatra app compilation | Original app compilation of classical rules from public-domain treatises (BPHS, Phaladeepika, Saravali, Jaimini Upadesha Sutras) | 57 |
| Saravali | R. Santhanam | Public domain classical Sanskrit treatise; English translation recorded as freely distributed | 26 |
| Hindu Science of the Future | Harihar Majumdar | Public reference / classical commentary excerpt | 15 |
| Jaimini Upadesha Sutras | Classical translation (B. Suryanarain Rao) | Public domain classical Sanskrit aphorisms | 13 |
| Ancient Hindu Astrology | James T. Braha | Educational excerpt / modern synthesis reference | 11 |
| Uttara Kalamrita | Kalidasa (classical translation) | Public domain classical Sanskrit treatise | 9 |

## Candidates reviewed and not added

| Candidate | Reason |
| --- | --- |
| Jataka Parijata, trans. V. Subrahmanya Sastri (1932, 2 vols) | Archive uploader applied Public Domain Mark, but a 1932 translation is not clearly public domain in the United States until 2028. The 1915 notes on the same work are included instead. |
| Hora Sara, trans. V. Subrahmanya Sastri (1949) | 1949 translation is still under copyright. |
| Prashna Tantra / Prashna Marga English editions | Available English editions are 20th century (B. V. Raman) or Sanskrit/Hindi; the one Public Domain Marked item found is a Portuguese translation, not usable for English retrieval. |
| Jataka Parijata (Digital Library of India item 2015.303816) | Gujarati script scan, not English. |
| Muhurta Chintamani (Digital Library of India item 2015.344818) | Sanskrit scan, no English translation text. |
| Sarvartha Chintamani (Digital Library of India item 2015.241659) | Mislabeled scan: the file contains an unrelated foreword (Upakhyanamala), not the treatise. |
| Brihat Samhita CC0 upload from Sat Guru Publications | OCR is garbled legacy-font text (unreadable). Used the 1884 Iyer Internet Archive scan instead. |
| Surya Siddhanta, Calcutta University 1935 reprint | Reprint adds a 1935 introduction and notes. Used Burgess's 1860 translation (Google Books scan, Public Domain Mark 1.0) instead. |
| Brihat Jataka, B. Suryanarain Rao translation (1919) | OCR is legacy-font gibberish in the available DLI scans. Used the readable 1885 Iyer translation. |
| Hora Sara / Garga Hora uploads with CC BY-ND | No-derivatives and non-commercial licenses do not fit the corpus reuse terms. |

## How the library is used

1. `POST /rag/ingest` (or `python -m nakshatra.cli ingest`) reads every work
   directory under `corpus/`, enforces `meta.json` (license gate), cleans OCR
   noise, splits verses and paragraphs into 300-600 character chunks, and tags
   topics such as `Sun`, `House 10`, `Rohini`, `Raja Yoga` and `Sade Sati`.
2. The index is stored in `index/` (`corpus.jsonl`, `manifest.json`,
   `records.json`, `vectors.npy`). Dense vectors use `intfloat/multilingual-e5-base`
   and are fused with BM25 through Reciprocal Rank Fusion.
3. Consultation questions expand to classical significators through
   `ConceptMap`, filter out rules for placements the native does not have, and
   return numbered references. Answers cite those references as `[1]`, `[2]`
   and only use chart facts from the computed Swiss Ephemeris chart context.
4. For beginners, the AI prompts add a plain-language coach rule: define each
   Sanskrit term once, name the chart factor behind a claim, cite the supporting
   passage, give one practical step, and never invent dates or transits.

When the corpus changes, rebuild the committed index and verify that
`index/vectors.npy` row count equals `index/manifest.json` `total_chunks`
(CI checks this).
