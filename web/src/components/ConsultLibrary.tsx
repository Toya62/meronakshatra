"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronDown, RefreshCw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { fetchRagLibrary } from "@/lib/api";
import type { RagLibraryData } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface Props {
  disabled?: boolean;
  onAsk: (question: string) => void;
}

let libraryCache: RagLibraryData | null = null;

/**
 * Beginner path plus the classical library that grounds AI answers. Shown in
 * the Consult workspace until the reader asks a question.
 */
export const ConsultLibrary: React.FC<Props> = ({ disabled = false, onAsk }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const [library, setLibrary] = useState<RagLibraryData | null>(libraryCache);
  const [loading, setLoading] = useState(!libraryCache);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (libraryCache && reload === 0) return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    fetchRagLibrary(controller.signal)
      .then((data) => {
        if (!active) return;
        libraryCache = data;
        setLibrary(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : t.consultation.library.error);
        setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [reload, t.consultation.library.error]);

  const guide = t.consultation.guide;
  const lib = t.consultation.library;
  // Group thousands for readability, then map digits to the active language.
  const countText = (value: number): string =>
    new Intl.NumberFormat("en-US")
      .format(value)
      .split("")
      .map((ch) => (ch >= "0" && ch <= "9" ? num(ch) : ch))
      .join("");
  const steps = [
    { n: "1", title: guide.step1Title, body: guide.step1Body, prompt: guide.step1Prompt },
    { n: "2", title: guide.step2Title, body: guide.step2Body, prompt: guide.step2Prompt },
    { n: "3", title: guide.step3Title, body: guide.step3Body, prompt: guide.step3Prompt },
    { n: "4", title: guide.step4Title, body: guide.step4Body, prompt: guide.step4Prompt },
  ];

  return (
    <div className="tg-learn">
      <Card as="section" padding="lg" className="tg-learn-guide" aria-labelledby="consult-guide-title">
        <p className="tg-eyebrow">{isNe ? "सुरुवाती मार्ग" : "Beginner path"}</p>
        <h3 id="consult-guide-title" className="tg-learn-title">
          {guide.title}
        </h3>
        <p className="tg-learn-sub">{guide.subtitle}</p>
        <ol className="tg-learn-steps">
          {steps.map((step) => (
            <li key={step.n} className="tg-learn-step">
              <span className="tg-learn-num" aria-hidden="true">{num(step.n)}</span>
              <div className="tg-learn-copy">
                <h4>{step.title}</h4>
                <p>{step.body}</p>
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={() => onAsk(step.prompt)}
                  disabled={disabled}
                  aria-label={`${guide.tryStep}: ${step.title}`}
                >
                  <span>{guide.tryStep}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Card as="section" padding="lg" className="tg-library" aria-labelledby="consult-library-title">
        <div className="tg-library-head">
          <span className="tg-library-icon" aria-hidden="true">
            <BookOpen size={18} />
          </span>
          <div className="tg-library-head-copy">
            <h3 id="consult-library-title" className="tg-learn-title">
              {lib.title}
            </h3>
            <p className="tg-learn-sub">{lib.subtitle}</p>
          </div>
        </div>

        {loading && !library ? (
          <p className="tg-library-status" role="status" aria-live="polite">
            {lib.loading}
          </p>
        ) : error && !library ? (
          <div className="tg-library-status is-error" role="alert">
            <span>{lib.error}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setReload((n) => n + 1)}>
              <RefreshCw size={14} aria-hidden="true" />
              {lib.retry}
            </Button>
          </div>
        ) : library ? (
          <>
            <div className="tg-library-stats">
              <Badge tone="neutral">
                <strong>{countText(library.total_works)}</strong> {lib.worksCount}
              </Badge>
              <Badge tone="neutral">
                <strong>{countText(library.total_chunks)}</strong> {lib.passagesCount}
              </Badge>
            </div>
            <Button
              type="button"
              variant={open ? "soft" : "secondary"}
              size="sm"
              className="tg-library-toggle"
              aria-expanded={open}
              aria-controls="consult-library-list"
              onClick={() => setOpen((v) => !v)}
            >
              <span>{open ? lib.hide : lib.show}</span>
              <ChevronDown size={16} aria-hidden="true" className={open ? "is-open" : ""} />
            </Button>
            {open && (
              <div id="consult-library-list" className="tg-library-body">
                <ul className="tg-library-list">
                  {library.works.map((work) => (
                    <li key={work.work} className="tg-library-work">
                      <div className="tg-library-work-head">
                        <span className="tg-library-work-title">{work.work}</span>
                        <Badge
                          tone={/modern|compilation/i.test(work.category) ? "gold" : "neutral"}
                          title={work.category}
                        >
                          {/modern|compilation/i.test(work.category) ? lib.modern : lib.classical}
                        </Badge>
                      </div>
                      <p className="tg-library-meta">
                        {work.translator ? `${lib.translatedBy}: ${work.translator}. ` : ""}
                        {countText(work.chunks)} {lib.passages}
                      </p>
                    </li>
                  ))}
                </ul>
                <p className="tg-library-note">{lib.licenseNote}</p>
              </div>
            )}
          </>
        ) : null}
      </Card>
    </div>
  );
};
