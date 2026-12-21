from __future__ import annotations

from nakshatra.ai.service import (
    ChainedSynthesizer,
    DEFAULT_OPENROUTER_BASE_URL,
    DEFAULT_OPENROUTER_MODEL,
    _default_synthesizer,
)
from nakshatra.ai.synthesize import LLMSynthesizer


def test_openrouter_provider_configured_from_env(monkeypatch):
    monkeypatch.delenv("OPENAI_BASE_URL", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("HF_API_KEY", raising=False)
    monkeypatch.delenv("USE_OLLAMA", raising=False)
    monkeypatch.delenv("OLLAMA_HOST", raising=False)
    monkeypatch.delenv("OLLAMA_MODEL", raising=False)
    monkeypatch.setenv("AI_PROVIDER", "openrouter")
    monkeypatch.setenv("OPENROUTER_API_KEY", "or-test-key")

    synth = _default_synthesizer()
    llm_providers = (
        [p for p in synth._providers if isinstance(p, LLMSynthesizer)]
        if isinstance(synth, ChainedSynthesizer)
        else ([synth] if isinstance(synth, LLMSynthesizer) else [])
    )
    assert len(llm_providers) == 1
    assert llm_providers[0]._base_url == DEFAULT_OPENROUTER_BASE_URL
    assert llm_providers[0].model == DEFAULT_OPENROUTER_MODEL
    assert llm_providers[0]._api_key == "or-test-key"
