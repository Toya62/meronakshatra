"""AI provider failures must never be silent.

When Gemini/OpenAI/Ollama returns 429/503/invalid-key or any provider error,
the chained synthesizer must fall back explicitly:

- streamed output starts with a user-facing notice (AI_UNAVAILABLE_NOTICE)
- ``last_notice`` / ``pop_fallback_notice()`` expose the notice
- ``last_fallback_reason`` records the provider error for logs
- ``fallback_used`` is True
- ``Answer.fallback_reason`` marks non-streaming fallback answers

When a provider succeeds, none of the fallback markers are set.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

from nakshatra.ai.corpus import CorpusChunk
from nakshatra.ai.retrieval import SearchResult
from nakshatra.ai.service import ChainedSynthesizer
from nakshatra.ai.synthesize import (
    AI_UNAVAILABLE_NOTICE,
    Answer,
    BaseSynthesizer,
    FallbackSynthesizer,
    LLMSynthesizer,
)


def _results() -> list[SearchResult]:
    chunk = CorpusChunk(
        work="Brihat Parashara Hora Shastra",
        chapter="12",
        verse="5",
        text="Jupiter in the first house gives wisdom and noble character.",
        source_file="bphs.txt",
        char_start=0,
        char_end=60,
        tier="verse",
    )
    return [SearchResult(chunk=chunk, score=0.9)]


class _FailingProvider(BaseSynthesizer):
    """Provider that raises like a Gemini 429/503 or invalid-key error."""

    def __init__(self, label: str, model: str, error: Exception) -> None:
        self.provider = label
        self.model = model
        self.error = error

    def synthesize(self, question: str, results: list[SearchResult], *args: Any, **kwargs: Any) -> Answer:
        raise self.error

    def synthesize_stream(self, question: str, results: list[SearchResult], *args: Any, **kwargs: Any) -> Iterator[str]:
        raise self.error
        yield ""  # pragma: no cover - keeps this a generator


class _WorkingProvider(BaseSynthesizer):
    def __init__(self, label: str, model: str, tokens: list[str]) -> None:
        self.provider = label
        self.model = model
        self.tokens = tokens

    def synthesize(self, question: str, results: list[SearchResult], *args: Any, **kwargs: Any) -> Answer:
        return Answer(question=question, answer="".join(self.tokens), model=self.model)

    def synthesize_stream(self, question: str, results: list[SearchResult], *args: Any, **kwargs: Any) -> Iterator[str]:
        yield from self.tokens


def test_chain_fallback_stream_is_explicit_on_429_and_503() -> None:
    p1 = _FailingProvider("google", "gemini-3.8-flash", Exception("429 RESOURCE_EXHAUSTED: quota exceeded"))
    p2 = _FailingProvider("openai", "gpt-4o-mini", Exception("503 UNAVAILABLE: service overloaded"))
    chain = ChainedSynthesizer([p1, p2])

    tokens = list(chain.synthesize_stream("What does Jupiter in 1st house do?", _results()))
    full = "".join(tokens)

    assert full.startswith(f"*[Notice: {AI_UNAVAILABLE_NOTICE}]*")
    assert "Brihat Parashara Hora Shastra" in full
    assert chain.fallback_used is True
    assert chain.model == "fallback"
    assert chain.last_notice == AI_UNAVAILABLE_NOTICE
    reason = chain.last_fallback_reason or ""
    assert "429 RESOURCE_EXHAUSTED" in reason
    assert "503 UNAVAILABLE" in reason
    # The notice is consumed once so the API emits it for exactly one request.
    assert chain.pop_fallback_notice() == AI_UNAVAILABLE_NOTICE
    assert chain.pop_fallback_notice() is None


def test_chain_fallback_complete_marks_answer() -> None:
    p1 = _FailingProvider("google", "gemini-3.8-flash", Exception("429 RESOURCE_EXHAUSTED"))
    p2 = _FailingProvider("openai", "gpt-4o-mini", Exception("Invalid API key"))
    chain = ChainedSynthesizer([p1, p2])

    ans = chain.synthesize("Career outlook?", _results())

    assert ans.model == "fallback"
    assert ans.fallback_reason is not None
    assert "429 RESOURCE_EXHAUSTED" in ans.fallback_reason
    assert "Invalid API key" in ans.fallback_reason
    assert ans.answer.startswith(f"*[Notice: {AI_UNAVAILABLE_NOTICE}]*")
    assert chain.fallback_used is True
    assert chain.last_notice == AI_UNAVAILABLE_NOTICE


def test_chain_success_sets_no_fallback_markers() -> None:
    p1 = _FailingProvider("google", "gemini-3.8-flash", Exception("429 RESOURCE_EXHAUSTED"))
    p2 = _WorkingProvider("openai", "gpt-4o-mini", ["Your 10th house Sun ", "supports leadership [1]."])
    chain = ChainedSynthesizer([p1, p2])

    tokens = list(chain.synthesize_stream("Career?", _results()))
    assert "".join(tokens) == "Your 10th house Sun supports leadership [1]."
    assert chain.model == "gpt-4o-mini"
    assert chain.fallback_used is False
    assert chain.last_notice is None
    assert chain.pop_fallback_notice() is None

    ans = chain.synthesize("Career?", _results())
    assert ans.model == "gpt-4o-mini"
    assert ans.fallback_reason is None
    assert chain.last_notice is None
    assert chain.fallback_used is False


def test_single_gemini_429_sets_notice_and_fallback_reason(monkeypatch) -> None:
    """Single-provider config (no chain) still reports the failure."""

    synth = LLMSynthesizer(provider="google", model="gemini-3.8-flash", api_key="bad-key")

    def _boom(*args: Any, **kwargs: Any) -> Any:
        raise RuntimeError("429 RESOURCE_EXHAUSTED")

    monkeypatch.setattr(synth, "_complete", _boom)
    monkeypatch.setattr(synth, "_stream_google", _boom)

    tokens = list(synth.synthesize_stream("Career?", _results()))
    full = "".join(tokens)
    assert "service temporarily unavailable" in full
    assert synth.last_notice == AI_UNAVAILABLE_NOTICE
    assert synth.fallback_used is True
    assert "429 RESOURCE_EXHAUSTED" in (synth.last_fallback_reason or "")
    assert synth.pop_fallback_notice() == AI_UNAVAILABLE_NOTICE

    ans = synth.synthesize("Career?", _results())
    assert ans.model == "fallback"
    assert ans.fallback_reason is not None
    assert "429 RESOURCE_EXHAUSTED" in ans.fallback_reason
    assert "service temporarily unavailable" in ans.answer


def test_google_429_stream_then_chain_falls_back_with_notice(monkeypatch) -> None:
    """Real LLMSynthesizer zero-token failure inside a chain yields a notice."""

    p1 = LLMSynthesizer(provider="google", model="gemini-3.8-flash", api_key="bad-key")
    p2 = LLMSynthesizer(provider="openai", model="gpt-4o-mini", base_url="http://127.0.0.1:1/v1")
    p2._api_key = "bad-key"

    def _fail_google(*args: Any, **kwargs: Any) -> Any:
        raise Exception("429 RESOURCE_EXHAUSTED")

    def _fail_openai(*args: Any, **kwargs: Any) -> str:
        raise ConnectionError("503 UNAVAILABLE")

    monkeypatch.setattr(p1, "_stream_google", _fail_google)
    monkeypatch.setattr(p2, "_complete", _fail_openai)
    monkeypatch.setattr(p1, "_complete", _fail_openai)

    chain = ChainedSynthesizer([p1, p2])
    tokens = list(chain.synthesize_stream("Career?", _results()))
    full = "".join(tokens)

    assert AI_UNAVAILABLE_NOTICE in full
    assert chain.last_notice == AI_UNAVAILABLE_NOTICE
    assert chain.pop_fallback_notice() == AI_UNAVAILABLE_NOTICE
    assert "429 RESOURCE_EXHAUSTED" in (chain.last_fallback_reason or "")
    assert chain.fallback_used is True
    assert chain.model == "fallback"


def test_fallback_synthesizer_has_no_failure_notice() -> None:
    fb = FallbackSynthesizer()
    ans = fb.synthesize("Career?", _results())
    assert ans.model == "fallback"
    assert ans.fallback_reason is None
    assert fb.last_notice is None
    assert fb.fallback_used is False
    # make sure the constant is user-friendly and non-fatal
    assert "retry" in AI_UNAVAILABLE_NOTICE.lower()
    assert "reference" in AI_UNAVAILABLE_NOTICE.lower()
