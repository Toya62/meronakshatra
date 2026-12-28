"""Tests for GET /rag/library and manifest provenance fields."""

from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

import nakshatra.api as api_module
from nakshatra.ai.corpus import ingest_corpus
from nakshatra.ai.retrieval import ConceptMap
from nakshatra.api import app

MANIFEST = {
    "reports": [
        {
            "work": "BPHS",
            "files": 2,
            "chunks": 3475,
            "verse_chunks": 3000,
            "paragraph_chunks": 475,
            "translator": "R. Santhanam",
            "license": "Public Domain",
            "source": "https://archive.org/details/BPHSEnglish",
            "category": "Classical",
        },
        {
            "work": "Brihat Jataka",
            "files": 1,
            "chunks": 820,
            "verse_chunks": 760,
            "paragraph_chunks": 60,
            "translator": "N. Chidambaram Iyer",
            "license": "Public Domain",
            "source": "https://archive.org/details/brihatjataka",
            "category": "Classical",
        },
    ],
    "total_chunks": 4295,
    "total_files": 3,
    "embedding_model": "intfloat/multilingual-e5-base",
}


@pytest.fixture()
def client() -> TestClient:
    return TestClient(app)


class TestRagLibrary:
    def test_library_lists_works_sorted_by_chunks(
        self, client: TestClient, tmp_path, monkeypatch
    ):
        (tmp_path / "manifest.json").write_text(json.dumps(MANIFEST), encoding="utf-8")
        monkeypatch.setattr(api_module, "DEFAULT_INDEX_DIR", str(tmp_path))

        r = client.get("/rag/library")
        assert r.status_code == 200
        body = r.json()
        assert body["success"] is True
        data = body["data"]
        assert data["total_chunks"] == 4295
        assert data["total_works"] == 2
        assert data["embedding_model"] == "intfloat/multilingual-e5-base"
        assert [w["work"] for w in data["works"]] == ["BPHS", "Brihat Jataka"]
        first = data["works"][0]
        assert first == {
            "work": "BPHS",
            "translator": "R. Santhanam",
            "license": "Public Domain",
            "source": "https://archive.org/details/BPHSEnglish",
            "category": "Classical",
            "chunks": 3475,
            "verse_chunks": 3000,
            "paragraph_chunks": 475,
        }
        assert body["meta"]["index_dir"] == str(tmp_path)

    def test_old_manifest_without_source_still_works(
        self, client: TestClient, tmp_path, monkeypatch
    ):
        old = {
            "reports": [
                {
                    "work": "Saravali",
                    "files": 1,
                    "chunks": 26,
                    "verse_chunks": 10,
                    "paragraph_chunks": 16,
                    "translator": "Old Translator",
                    "license": "Public Domain",
                }
            ],
            "total_chunks": 26,
            "total_files": 1,
            "embedding_model": "intfloat/multilingual-e5-base",
        }
        (tmp_path / "manifest.json").write_text(json.dumps(old), encoding="utf-8")
        monkeypatch.setattr(api_module, "DEFAULT_INDEX_DIR", str(tmp_path))

        r = client.get("/rag/library")
        assert r.status_code == 200
        work = r.json()["data"]["works"][0]
        assert work["work"] == "Saravali"
        assert work["source"] == ""
        assert work["category"] == ""
        assert r.json()["data"]["total_works"] == 1

    def test_missing_manifest_returns_404(
        self, client: TestClient, tmp_path, monkeypatch
    ):
        monkeypatch.setattr(api_module, "DEFAULT_INDEX_DIR", str(tmp_path))
        r = client.get("/rag/library")
        assert r.status_code == 404
        assert r.json()["detail"] == "Scripture library not loaded"

    def test_invalid_manifest_returns_404(
        self, client: TestClient, tmp_path, monkeypatch
    ):
        (tmp_path / "manifest.json").write_text("{not json", encoding="utf-8")
        monkeypatch.setattr(api_module, "DEFAULT_INDEX_DIR", str(tmp_path))
        r = client.get("/rag/library")
        assert r.status_code == 404


class TestBeginnerConceptExpansion:
    def test_learning_question_expands_to_foundations(self):
        expanded = ConceptMap().expand("How do I read my chart as a beginner?")
        assert expanded != "How do I read my chart as a beginner?"
        for term in ("Lagna", "Moon", "Nakshatra", "Dasha", "Yogas"):
            assert term in expanded

    def test_nepali_learning_question_expands(self):
        expanded = ConceptMap().expand("ज्योतिष कसरी पढ्ने?")
        assert "Lagna" in expanded and "Dasha" in expanded

    def test_plain_timing_question_has_no_learning_terms(self):
        expanded = ConceptMap().expand("When will I get a promotion?")
        assert "Lagna lord" not in expanded


class TestManifestProvenance:
    def test_ingest_writes_source_and_category(self, tmp_path):
        corpus = tmp_path / "corpus"
        work_dir = corpus / "brihat_jataka"
        work_dir.mkdir(parents=True)
        (work_dir / "meta.json").write_text(
            json.dumps(
                {
                    "work": "Brihat Jataka",
                    "translator": "N. Chidambaram Iyer",
                    "license": "Public Domain",
                    "source": "https://archive.org/details/brihatjataka",
                    "category": "Classical",
                }
            ),
            encoding="utf-8",
        )
        (work_dir / "brihat_jataka.txt").write_text(
            "Chapter 1, Verse 1: The Sun in the first house gives a steady nature.",
            encoding="utf-8",
        )
        out = tmp_path / "index"
        result = ingest_corpus(corpus, out)
        assert result.total_chunks >= 1
        manifest = json.loads((out / "manifest.json").read_text(encoding="utf-8"))
        report = manifest["reports"][0]
        assert report["source"] == "https://archive.org/details/brihatjataka"
        assert report["category"] == "Classical"
        assert report["work"] == "Brihat Jataka"
