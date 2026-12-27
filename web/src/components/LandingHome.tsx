"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { BirthDataInput, ChartData, PanchangaData } from "@/lib/types";
import { fetchPanchanga } from "@/lib/api";
import { BirthForm } from "./BirthForm";
import { NorthIndianChart } from "./NorthIndianChart";
import { FaqAccordion } from "@/ui";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { WorkspaceId } from "@/lib/workspaceRouting";
import { houseLabels } from "@/lib/houseLabels";
import { SAMPLE_BIRTH_DATA, SAMPLE_PLACE } from "@/lib/sampleBirth";

interface Props {
  birthData: BirthDataInput;
  sampleChart: ChartData | null;
  loadingChart: boolean;
  onSubmitBirth: (data: BirthDataInput) => void;
  onLoadSample: () => void;
  onNavigateWorkspace: (workspace: WorkspaceId, subTab?: string) => void;
  onOpenLegal: () => void;
}

export const LandingHome: React.FC<Props> = ({
  birthData,
  sampleChart,
  loadingChart,
  onSubmitBirth,
  onLoadSample,
  onNavigateWorkspace,
  onOpenLegal,
}) => {
  const { lang, t } = useLanguage();
  const { openPricingModal } = useAuth();
  const isNe = lang === "ne";
  const [panchanga, setPanchanga] = useState<PanchangaData | null>(null);
  const [panchangaError, setPanchangaError] = useState(false);
  const [selectedHouse, setSelectedHouse] = useState<number | null>(null);
  const [sampleOffline, setSampleOffline] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const scrollToForm = () => {
    const reduce =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    formRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  // A reader-chosen house stays put. No auto-tour: the chart is a document,
  // not a carousel.
  const activeHouse = selectedHouse ?? 1;
  const activeTargets =
    sampleChart && activeHouse !== null
      ? Array.from(
          new Set(
            (sampleChart.vedic_aspects || [])
              .filter((a) => a.source_house === activeHouse)
              .map((a) => a.target_house)
          )
        )
      : [];
  const activePlanets =
    sampleChart && activeHouse !== null
      ? [...sampleChart.planets, sampleChart.rahu, sampleChart.ketu]
          .filter(Boolean)
          .filter((p) => p.house === activeHouse)
          .map((p) => p.name)
      : [];
  const labels = houseLabels(isNe);

  const houseSummary = (() => {
    if (activeHouse === null) return "";
    const label = labels[activeHouse - 1];
    const planets = activePlanets.length > 0 ? activePlanets.join(", ") : null;
    const targets = activeTargets.length > 0 ? activeTargets.join(", ") : null;
    if (isNe) {
      return `${planets ? `${planets} भाव ${activeHouse} (${label}) मा।` : `भाव ${activeHouse}, ${label}।`}${targets ? ` भाव ${targets} मा पनि प्रभाव पार्छ।` : ""}`;
    }
    return `${planets ? `${planets} in House ${activeHouse}, ${label}.` : `House ${activeHouse}, ${label}.`}${targets ? ` Also influences Houses ${targets}.` : ""}`;
  })();

  useEffect(() => {
    if (sampleChart) {
      setSampleOffline(false);
      return;
    }
    const id = window.setTimeout(() => setSampleOffline(true), 7000);
    return () => window.clearTimeout(id);
  }, [sampleChart]);

  // The landing panchanga follows the active chart. Before any chart is cast
  // it uses the fixed sample location and says so, instead of silently using a
  // default city.
  const usingSampleLocation = !(
    birthData.place_name &&
    birthData.timezone &&
    (birthData.latitude !== 0 || birthData.longitude !== 0)
  );
  const panchangaBirth = usingSampleLocation ? SAMPLE_BIRTH_DATA : birthData;

  useEffect(() => {
    let active = true;
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    setPanchangaError(false);
    fetchPanchanga(
      dateStr,
      timeStr,
      panchangaBirth.latitude,
      panchangaBirth.longitude,
      panchangaBirth.timezone,
    )
      .then((data) => {
        if (active) setPanchanga(data);
      })
      .catch(() => {
        if (active) {
          setPanchanga(null);
          setPanchangaError(true);
        }
      });
    return () => {
      active = false;
    };
  }, [panchangaBirth.latitude, panchangaBirth.longitude, panchangaBirth.timezone]);

  const panchangaCells = [
    { label: isNe ? "तिथि" : "Tithi", value: panchanga?.tithi?.name },
    { label: isNe ? "नक्षत्र" : "Nakshatra", value: panchanga?.nakshatra?.name },
    { label: isNe ? "सूर्योदय" : "Sunrise", value: panchanga?.sunrise_time },
    { label: isNe ? "सूर्यास्त" : "Sunset", value: panchanga?.sunset_time },
  ];

  const faqItems = isNe
    ? [
        {
          question: "नक्षत्रको गणना कसरी गरिन्छ?",
          answer: "सबै ग्रह, भाव, षोडशवर्ग र दशा Swiss Ephemeris (JHora Lahiri अयनांश) बाट सिधै गणना गरिन्छ।",
        },
        {
          question: "के प्रयोग गर्न खाता खोल्नुपर्छ?",
          answer: "पर्दैन। कुण्डली, पञ्चाङ्ग, राशिफल, दशा र नमूना चार्ट बिना साइन-इन नै निःशुल्क हेर्न सकिन्छ।",
        },
        {
          question: "मेरो जन्म विवरण कहाँ सुरक्षित रहन्छ?",
          answer: "अतिथि कुण्डली तपाईंको ब्राउजरमै सुरक्षित हुन्छ। कुण्डली गणना गर्न मात्र जन्म विवरण सर्भरमा जान्छ र डेटाबेसमा राखिँदैन। साइन-इन गरेर सुरक्षित गरेपछि मात्र चार्ट खातामा रहन्छ।",
        },
        {
          question: "प्रो (Pro) योजनामा के थपिन्छ?",
          answer: "षड्बल, भावबल, के.पी. (KP) कस्प र सिग्निफिकेटर, विस्तृत दशा, चिना PDF र दैनिक १०० AI परामर्श।",
        },
      ]
    : [
        {
          question: "How are Mero Nakshatra charts calculated?",
          answer: "Every longitude, divisional chart, Shadbala, KP cusp, and Dasha is computed deterministically via Swiss Ephemeris (JHora Lahiri ayanamsa).",
        },
        {
          question: "Do I need an account to try it?",
          answer: "No. You can generate charts, inspect D1–D60 vargas, check daily Panchanga and Rashifal, and load a sample chart without signing in.",
        },
        {
          question: "Is my birth data private?",
          answer: "Guest charts are saved in your browser. Birth details go to our server only to calculate the chart, and they are not stored in our database. Saved charts are stored on your account only when you sign in and save them.",
        },
        {
          question: "What is included in Pro?",
          answer: "Full Shadbala and Bhavabala tables, KP cusps and significators, extended Yogini and Tribhagi dashas, Cheena PDF export, and 100 AI readings per day.",
        },
      ];

  const indexItems: Array<{ n: string; title: string; desc: string; ws: WorkspaceId }> = isNe
    ? [
        { n: "01", title: "प्लानर", desc: "दिनको एउटा अंक, उत्तम समय र गर्ने र टार्ने कुराको छोटो सूची।", ws: "today" },
        { n: "02", title: "पात्रो", desc: "दैनिक अंक, दशा परिवर्तन र ग्रह प्रवेशको महिनावारी दृश्य।", ws: "calendar" },
        { n: "03", title: "लक्ष्य", desc: "कुण्डलीले साथ दिने समय हेरेर सुरुवात र काम योजना गर्नुहोस्।", ws: "goals" },
        { n: "04", title: "चेक-इन", desc: "मनोदशा र ऊर्जा टिप्नुहोस्, अनि गणना गरिएको दैनिक अंकसँग तुलना गर्नुहोस्।", ws: "checkin" },
        { n: "05", title: "कुण्डली", desc: "छोटो सुरुवाती पाठ, D1–D60 वर्ग, षड्बल, के.पी. र अष्टकवर्ग।", ws: "kundali" },
        { n: "06", title: "समय र दशा", desc: "विंशोत्तरी, योगिनी र त्रिभागी दशा, गोचर र मितिसहित साढेसाती।", ws: "timing" },
        { n: "07", title: "मिलान", desc: "स्थिति जाँचिएको मङ्गल दोषसहित ३६ गुण अष्टकूट मिलान।", ws: "milan" },
        { n: "08", title: "परामर्श", desc: "शास्त्र-आधारित उत्तर, सुरुवाती मार्ग र शास्त्रीय पुस्तकालयसहित।", ws: "consult" },
      ]
    : [
        { n: "01", title: "Planner", desc: "One score for the day, the best windows, and a short DO and skip list.", ws: "today" },
        { n: "02", title: "Calendar", desc: "A month view of your daily score, dasha changes and planet ingresses.", ws: "calendar" },
        { n: "03", title: "Goals", desc: "Plan launches and big asks around the periods your chart supports.", ws: "goals" },
        { n: "04", title: "Check-in", desc: "Log mood and energy, then see them next to your computed daily score.", ws: "checkin" },
        { n: "05", title: "Kundali", desc: "Short opening reading, D1 to D60 vargas, Shadbala, KP and Ashtakavarga.", ws: "kundali" },
        { n: "06", title: "Timing", desc: "Vimshottari, Yogini and Tribhagi dashas, live gochar and dated Sade Sati windows.", ws: "timing" },
        { n: "07", title: "Match", desc: "36-point Ashtakoota compatibility with placement-verified Kuja dosha checks.", ws: "milan" },
        { n: "08", title: "Consult", desc: "Scripture-grounded answers with a beginner path and a classical library.", ws: "consult" },
      ];

  const steps = isNe
    ? [
        { n: "01", title: "जन्म विवरण राख्नुहोस्", desc: "मिति, समय र स्थान, AD वा BS मा। अक्षांश र DST आईएएनए समयक्षेत्रबाट मिलाइन्छ।" },
        { n: "02", title: "गणना जाँच्नुहोस्", desc: "D1 र D9 छेउछाउमा खुल्छन्: डिग्री, नक्षत्र, पद, वर्ग र सक्रिय दशा।" },
        { n: "03", title: "स्रोतसहित पढ्नुहोस्", desc: "हरेक उत्तरले शास्त्र, तपाईंको कुण्डली र व्यावहारिक मार्गदर्शन अलग देखाउँछ।" },
      ]
    : [
        { n: "01", title: "Enter birth details", desc: "Date, time, and place in AD or BS. Coordinates and DST resolve from the IANA timezone." },
        { n: "02", title: "Inspect the calculation", desc: "D1 and D9 open side by side with degrees, nakshatras, padas, vargas, and active dashas." },
        { n: "03", title: "Read with sources", desc: "Every reading separates scripture, your chart placements, and practical guidance." },
      ];

  const proFeatures = isNe
    ? [
        "षड्बल र भावबल शक्ति तालिका",
        "के.पी. (KP) कस्प र सिग्निफिकेटर",
        "योगिनी र त्रिभागी विस्तृत दशा",
        "प्रिन्ट-रेडी चिना (PDF) र दैनिक १०० AI परामर्श",
      ]
    : [
        "Shadbala and Bhavabala strength tables",
        "KP house cusps, sub-lords, and significators",
        "Extended Yogini and Tribhagi dashas",
        "Print-ready Cheena PDF and 100 AI readings a day",
      ];

  const trustItems = isNe
    ? ["Swiss Ephemeris प्रमाणित गणना", "सुरु गर्न खाता चाहिँदैन", "अंग्रेजी र नेपाली दुवै भाषा"]
    : ["Swiss Ephemeris verified", "No account needed to begin", "English and Nepali throughout"];

  return (
    <div className="landing-page" data-landing-root>
      {/* Hero: short promise, two clear actions, then the birth form */}
      <section className="tg-hero" aria-label={isNe ? "जन्म कुण्डली सुरुवात" : "Birth chart calculator"}>
        <div className="tg-hero-stars" aria-hidden="true" />
        <div className="tg-hero-rings" aria-hidden="true">
          <span className="tg-ring tg-ring-1" />
          <span className="tg-ring tg-ring-2" />
          <span className="tg-ring tg-ring-3" />
          <span className="tg-ring-dot tg-ring-dot-1" />
          <span className="tg-ring-dot tg-ring-dot-2" />
          <span className="tg-ring-dot tg-ring-dot-3" />
        </div>
        <div className="tg-hero-inner">
          <p className="tg-hero-eyebrow">
            {isNe ? "वैदिक ज्योतिष, स्पष्ट र सुन्दर" : "Vedic astrology, clear and beautiful"}
          </p>
          <h1 className="tg-hero-title">
            {isNe ? (
              <>
                आकाश पढ्नुहोस्।
                <span className="tg-hero-title-accent">दिन आफ्नै बनाउनुहोस्।</span>
              </>
            ) : (
              <>
                Read your sky.
                <span className="tg-hero-title-accent">Plan your day.</span>
              </>
            )}
          </h1>
          <p className="tg-hero-dek">
            {isNe
              ? "जन्म कुण्डली, दैनिक स्कोर, महत्त्वपूर्ण कामका लागि उत्तम समय र शास्त्र-आधारित AI परामर्श, एउटै शान्त ठाउँमा। गणना Swiss Ephemeris ले गर्छ, बुझाइ सरल भाषामा आउँछ।"
              : "Your birth chart, a daily score, the best hours for what matters, and scripture-grounded AI guidance in one calm place. Computed with Swiss Ephemeris, explained in plain language."}
          </p>
          <div className="tg-hero-actions">
            <button type="button" className="tg-btn tg-btn-primary tg-btn-lg" onClick={scrollToForm}>
              {isNe ? "निःशुल्क कुण्डली बनाउनुहोस्" : "Cast my free chart"}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="tg-btn tg-btn-outline tg-btn-lg"
              onClick={onLoadSample}
              disabled={loadingChart}
            >
              {loadingChart
                ? (isNe ? "नमूना लोड हुँदैछ..." : "Loading sample...")
                : (isNe ? "नमूना कुण्डली हेर्नुहोस्" : "See a sample chart")}
            </button>
          </div>
          <ul className="tg-hero-chips" aria-label={isNe ? "गणना विशेषता" : "What you get"}>
            <li>{isNe ? "स्विस एफिमरिस गणना" : "Swiss Ephemeris"}</li>
            <li>{isNe ? "सुरुमै खाता चाहिँदैन" : "No account needed"}</li>
            <li>{isNe ? "अंग्रेजी र नेपाली" : "English and Nepali"}</li>
            <li>{isNe ? "शास्त्रीय पुस्तकालय" : "Classical library"}</li>
          </ul>
        </div>
      </section>

      <section className="tg-start" id="birth-details" aria-label={isNe ? "जन्म विवरण" : "Birth details"}>
        <div className="tg-start-head">
          <p className="tg-eyebrow">{isNe ? "सुरु गर्नुहोस्" : "Start here"}</p>
          <h2 className="tg-start-title">
            {isNe ? "आफ्नो जन्म विवरण राख्नुहोस्" : "Enter your birth details"}
          </h2>
          <p className="tg-start-sub">
            {isNe
              ? "मिति, समय र स्थान मात्र। करिब २० सेकेन्ड लाग्छ र खाता चाहिँदैन।"
              : "Just date, time and place. It takes about 20 seconds and needs no account."}
          </p>
        </div>
        <div className="tg-form-card landing-form" ref={formRef}>
          <BirthForm
            initialData={birthData}
            onSubmit={onSubmitBirth}
            loading={loadingChart}
            headingLevel={3}
          />
        </div>
      </section>

      {/* Live sample chart and today's almanac */}
      <section className="landing-chart-feature" aria-label={isNe ? "नमूना कुण्डली र आजको पञ्चाङ्ग" : "Sample chart and today's panchanga"}>
        <div className="landing-chart-panel">
          <div className="landing-panel-head">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <p className="editorial-kicker" style={{ margin: 0 }}>{isNe ? "नमूना D1 कुण्डली" : "Sample D1 chart"}</p>
                <button
                  type="button"
                  onClick={onLoadSample}
                  disabled={loadingChart}
                  className="btn-ghost"
                  style={{
                    fontSize: "var(--type-micro)",
                    padding: "2px 8px",
                    color: "var(--gold-vivid)",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <span>{isNe ? "नमूना कुण्डली गणना गर्नुहोस्" : "Cast sample chart"}</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </button>
              </div>
              <h2 className="landing-panel-title">
                {isNe ? "एक वास्तविक लग्न कुण्डली" : "A working Lagna chart"}
              </h2>
            </div>
            {sampleChart && (
              <span className="badge badge-gold">
                {isNe ? (t.zodiac.signs[sampleChart.ascendant.sign as keyof typeof t.zodiac.signs] || sampleChart.ascendant.sign) : sampleChart.ascendant.sign} {isNe ? "लग्न" : "Lagna"}
              </span>
            )}
          </div>

          <div className="landing-chart-stage">
            {sampleChart ? (
              <NorthIndianChart
                chart={sampleChart}
                varga="D1"
                size={470}
                selectedHouse={activeHouse}
                onSelectHouse={setSelectedHouse}
                aspectTargets={activeTargets}
              />
            ) : sampleOffline ? (
              <div className="chart-placeholder" role="status">
                <span className="editorial-kicker">{isNe ? "नमूना उपलब्ध छैन" : "Sample unavailable"}</span>
                <p>
                  {isNe
                    ? "गणना इन्जिनसँग सम्पर्क हुँदैन। जन्म विवरण राखेर प्रयास गर्नुहोस्।"
                    : "The calculation engine is not reachable from this preview. Enter birth details to try the form."}
                </p>
              </div>
            ) : (
              <div className="chart-placeholder is-loading" role="status" aria-live="polite">
                <span className="editorial-kicker">{isNe ? "नमूना लोड हुँदैछ" : "Loading sample chart"}</span>
              </div>
            )}
          </div>

          {/* Always keep the caption and house-key footprint in flow so the
              sample chart loading in does not push the almanac and content
              below it. The placeholder copy stays hidden until the chart is ready. */}
          <div
            className={`landing-chart-meta${sampleChart ? "" : " is-placeholder"}`}
            aria-hidden={sampleChart ? undefined : true}
          >
            <p className="landing-chart-caption">{sampleChart ? houseSummary : "\u00a0"}</p>
            <div
              className="hero-house-labels"
              role="group"
              aria-label={isNe ? "भाव अर्थहरू" : "House meanings"}
            >
              {labels.map((label, i) => (
                <span key={label} className="hero-house-label">
                  <b>H{i + 1}</b>
                  <span>{label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="landing-almanac">
          <div className="landing-panel-head">
            <div>
              <p className="editorial-kicker">{isNe ? "आजको पञ्चाङ्ग" : "Today's panchanga"}</p>
              <h2 className="landing-panel-title">
                {isNe ? "दिनका पाँच अंग" : "The day in five limbs"}
              </h2>
              {usingSampleLocation && (
                <p style={{ margin: "4px 0 0", fontSize: "var(--type-micro)", color: "var(--text-low)" }}>
                  {isNe ? "नमूना स्थान" : "Sample location"}: {SAMPLE_PLACE.name}
                </p>
              )}
            </div>
            <button
              type="button"
              className="text-link"
              onClick={() => onNavigateWorkspace("today", "panchanga")}
            >
              <span>{isNe ? "पूरा हेर्नुहोस्" : "Full panchanga"}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          {panchangaError && !panchanga ? (
            <p
              role="status"
              style={{
                margin: "var(--space-3) 0",
                fontSize: "var(--type-small)",
                color: "var(--text-mid)",
              }}
            >
              {isNe
                ? "पञ्चाङ्ग अहिले उपलब्ध छैन। पछि फेरि प्रयास गर्नुहोस्।"
                : "Panchanga is unavailable right now. Try again in a moment."}
            </p>
          ) : (
            <dl className="panchanga-preview">
              {panchangaCells.map((cell) => (
                <div key={cell.label} className="panchanga-cell">
                  <dt>{cell.label}</dt>
                  <dd>{cell.value || "Not available"}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="landing-trust">
            <ul>
              {trustItems.map((item) => (
                <li key={item}>
                  <Check size={14} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-3)" }}>
              <button type="button" className="text-link text-link-muted" onClick={onOpenLegal}>
                {isNe ? "गणना स्रोत र लाइसेन्स" : "Calculation sources and licensing"}
              </button>
              <Link href="/privacy" className="text-link text-link-muted">
                {isNe ? "गोपनीयता नीति" : "Privacy Policy"}
              </Link>
              <Link href="/terms" className="text-link text-link-muted">
                {isNe ? "प्रयोग सर्तहरू" : "Terms of Use"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Workspace index */}
      <section className="landing-section" aria-label={isNe ? "कार्यक्षेत्रहरू" : "Workspaces"}>
        <div className="landing-section-head">
          <div>
            <p className="editorial-kicker">{isNe ? "कार्यक्षेत्र" : "The workspace"}</p>
            <h2 className="landing-section-title">
              {isNe ? "आठ कार्यक्षेत्र, एउटै पूरा अध्ययन।" : "Eight workspaces, one complete reading."}
            </h2>
          </div>
        </div>
        <div className="landing-index-grid">
          {indexItems.map((item) => (
            <button
              key={item.n}
              type="button"
              className="landing-index-item"
              onClick={() => onNavigateWorkspace(item.ws)}
            >
              <span className="landing-index-num">{item.n}</span>
              <span className="landing-index-copy">
                <span className="landing-index-title">{item.title}</span>
                <span className="landing-index-desc">{item.desc}</span>
              </span>
              <ArrowRight className="landing-index-arrow" size={17} aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      {/* Method */}
      <section className="landing-method" aria-label={isNe ? "गणना विधि" : "Calculation method"}>
        <div className="landing-method-head">
          <p className="editorial-kicker">{isNe ? "गणना कसरी हुन्छ" : "How the calculation is made"}</p>
          <h2 className="landing-section-title">
            {isNe ? "जन्म विवरणबाट प्रमाणित कुण्डलीसम्म।" : "From birth data to a verified chart."}
          </h2>
        </div>
        <ol className="landing-steps">
          {steps.map((step) => (
            <li key={step.n} className="landing-step">
              <span className="landing-index-num">{step.n}</span>
              <h3>{step.title}</h3>
              <p>{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Pro band */}
      <section className="landing-pro" aria-label={isNe ? "मेरो नक्षत्र प्रो" : "Mero Nakshatra Pro"}>
        <div>
          <p className="editorial-kicker editorial-kicker-onband">Mero Nakshatra Pro</p>
          <h2 className="landing-section-title">
            {isNe ? "जिज्ञासाभन्दा अभ्यासका लागि।" : "For practice, not just curiosity."}
          </h2>
          <ul className="landing-pro-list">
            {proFeatures.map((feat) => (
              <li key={feat}>{feat}</li>
            ))}
          </ul>
        </div>
        <button type="button" onClick={openPricingModal} className="btn-band">
          <span>{isNe ? "योजना हेर्नुहोस्" : "Compare plans"}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </section>

      {/* FAQ */}
      <section className="landing-faq" aria-label={isNe ? "सामान्य प्रश्नहरू" : "Common questions"}>
        <div>
          <p className="editorial-kicker">{isNe ? "प्रश्नहरू" : "Questions"}</p>
          <h2 className="landing-section-title">
            {isNe ? "सामान्य जिज्ञासाहरू" : "Common questions"}
          </h2>
        </div>
        <FaqAccordion items={faqItems} />
      </section>

      <p
        role="note"
        style={{
          margin: "var(--space-6) auto 0",
          maxWidth: "var(--size-container-lg)",
          padding: "var(--space-4) var(--space-5) 0",
          borderTop: "1px solid var(--border-subtle)",
          fontSize: "var(--type-micro)",
          lineHeight: 1.55,
          color: "var(--text-low)",
        }}
      >
        {isNe
          ? "ज्योतिष मार्गदर्शन र आत्मचिन्तनका लागि हो। यो चिकित्सा, कानुनी, वित्तीय वा मानसिक स्वास्थ्य सल्लाहको विकल्प होइन।"
          : `${t.consultation.disclaimer} Astrology is for guidance and reflection only. It is not a substitute for medical, legal, financial, or mental-health advice.`}
      </p>
    </div>
  );
};
