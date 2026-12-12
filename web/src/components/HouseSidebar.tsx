"use client";

import React from "react";
import { X } from "lucide-react";
import { ChartData } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { HOUSE_GUIDE, PLANET_GUIDE, SIGN_LORDS, ZODIAC_ORDER } from "@/lib/beginnerGuide";
import { houseLabels } from "@/lib/houseLabels";

interface Props {
  chart: ChartData;
  house: number;
  onClose: () => void;
  onSelectHouse: (house: number) => void;
}

/**
 * Beginner sidebar for one tapped house: what the house means, who sits
 * in it, which houses its grahas influence (the lines on the chart),
 * who aspects into it, where its lord sits, and a plain takeaway.
 */
export const HouseSidebar: React.FC<Props> = ({ chart, house, onClose, onSelectHouse }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const guide = HOUSE_GUIDE[house];
  const labels = houseLabels(isNe);

  const ascIdx = ZODIAC_ORDER.indexOf(chart.ascendant.sign);
  const sign = ZODIAC_ORDER[(ascIdx + house - 1) % 12];
  const lord = SIGN_LORDS[sign];
  const allPlanets = [...chart.planets, chart.rahu, chart.ketu].filter(Boolean);
  const lordPlanet = allPlanets.find(
    (p) => p.name === lord || (lord === "Rahu" && p.name.includes("Rahu"))
  );
  const lordHouse = lordPlanet?.house ?? null;
  const planetsHere = allPlanets.filter((p) => p.house === house);

  const aspects = chart.vedic_aspects || [];
  const outgoing = aspects.filter((a) => a.source_house === house);
  const incoming = aspects.filter(
    (a) => a.target_house === house && a.source_house !== house
  );

  const planetName = (name: string) =>
    isNe ? t.planets.names[name as keyof typeof t.planets.names] || name : name;
  const signName = (s: string) =>
    isNe ? t.zodiac.signs[s as keyof typeof t.zodiac.signs] || s : s;

  const sectionTitle: React.CSSProperties = {
    fontSize: "var(--type-micro)",
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "var(--gold-vivid)",
    margin: "0 0 var(--space-2)",
  };

  const houseChip = (h: number) => (
    <button
      key={h}
      type="button"
      onClick={() => onSelectHouse(h)}
      className="native-btn transition-smooth"
      style={{
        padding: "3px 10px",
        borderRadius: "999px",
        fontSize: "var(--type-micro)",
        fontWeight: 600,
        background: "rgba(56, 189, 248, 0.12)",
        color: "var(--cyan-vivid)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {isNe ? `भाव ${num(h)} · ${labels[h - 1]}` : `House ${h} · ${labels[h - 1]}`}
    </button>
  );

  return (
    <aside
      className="card"
      aria-label={isNe ? `भाव ${num(house)} विवरण` : `House ${house} details`}
      style={{
        padding: "var(--space-5)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-4)",
        alignSelf: "start",
        position: "sticky",
        top: "var(--space-4)",
      }}
    >
      {/* Header */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--space-2)" }}>
          <span style={{ fontSize: "var(--type-micro)", fontWeight: 700, letterSpacing: "0.1em", color: "var(--text-mid)" }}>
            {isNe ? `भाव ${num(house)} · ${signName(sign)}` : `HOUSE ${house} · ${sign.toUpperCase()}`}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={isNe ? "बन्द गर्नुहोस्" : "Close house details"}
            className="btn-ghost"
            style={{ padding: "2px 6px", borderRadius: "999px", lineHeight: 1 }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <h3
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--type-title)",
            fontWeight: 700,
            color: "var(--gold-bright)",
            margin: "2px 0 var(--space-1)",
          }}
        >
          {isNe ? guide.titleNe : guide.titleEn}
        </h3>
        <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", lineHeight: 1.55, margin: 0 }}>
          {isNe ? guide.descNe : guide.descEn}
        </p>
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "var(--space-2)" }}>
          {(isNe ? guide.keywordsNe : guide.keywordsEn).map((k) => (
            <span key={k} className="badge badge-gold" style={{ fontSize: "var(--type-micro)" }}>
              {k}
            </span>
          ))}
        </div>
      </div>

      {/* Planets in this house */}
      <div>
        <h4 style={sectionTitle}>
          {isNe ? "यस भावमा रहेका ग्रह" : "Planets in this house"}
        </h4>
        {planetsHere.length === 0 ? (
          <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", lineHeight: 1.55, margin: 0 }}>
            {isNe
              ? "यहाँ कुनै ग्रह छैन। खाली भाव भनेको खाली कथा होइन: यसको स्वामी कहाँ बसेको छ, त्यसले यो क्षेत्र कसरी चल्छ देखाउँछ।"
              : "No planet sits here. An empty house is not an empty story: where its lord sits shows how this area of life plays out."}
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            {planetsHere.map((p) => (
              <div
                key={p.name}
                style={{
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-sm)",
                  padding: "var(--space-2) var(--space-3)",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: "var(--type-small)", color: "var(--text-high)" }}>
                  {planetName(p.name)}
                  <span style={{ color: "var(--text-mid)", fontWeight: 500 }}>
                    {" · "}
                    {signName(p.sign)} {num(p.degree_in_sign.toFixed(1))}°
                    {p.retrograde ? (isNe ? " · वक्री" : " · retrograde") : ""}
                    {p.combust ? (isNe ? " · अस्त" : " · combust") : ""}
                  </span>
                </div>
                <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", lineHeight: 1.55, margin: "2px 0 0" }}>
                  {isNe ? PLANET_GUIDE[p.name]?.ne : PLANET_GUIDE[p.name]?.en}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Outgoing aspects: what the lines show */}
      {outgoing.length > 0 && (
        <div>
          <h4 style={sectionTitle}>
            {isNe ? "रेखाहरूले के देखाउँछन्" : "What these lines show"}
          </h4>
          <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", lineHeight: 1.55, margin: "0 0 var(--space-2)" }}>
            {isNe
              ? "ग्रहले आफू बसेको भाव मात्र होइन, दृष्टि पर्ने भावहरूलाई पनि प्रभाव पार्छ। नीलो भावहरू त्यही हुन्।"
              : "A planet influences not only the house it sits in, but also the houses it aspects. Those are the blue houses on the chart."}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            {outgoing.map((a, i) => (
              <div
                key={`${a.planet}-${a.target_house}-${i}`}
                style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}
              >
                <span style={{ fontSize: "var(--type-small)", fontWeight: 600, color: "var(--text-high)" }}>
                  {planetName(a.planet)} →
                </span>
                {houseChip(a.target_house)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Incoming aspects */}
      {incoming.length > 0 && (
        <div>
          <h4 style={sectionTitle}>
            {isNe ? "यस भावमा दृष्टि दिने ग्रह" : "Aspecting this house"}
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            {incoming.map((a, i) => (
              <div
                key={`${a.planet}-${a.source_house}-${i}`}
                style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}
              >
                <span style={{ fontSize: "var(--type-small)", fontWeight: 600, color: "var(--text-high)" }}>
                  {planetName(a.planet)}
                </span>
                <span style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>
                  {isNe ? "बाट" : "from"}
                </span>
                {houseChip(a.source_house)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* House lord */}
      <div>
        <h4 style={sectionTitle}>{isNe ? "भाव स्वामी" : "House lord"}</h4>
        <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", lineHeight: 1.55, margin: "0 0 var(--space-2)" }}>
          {isNe
            ? `${signName(sign)} राशिको स्वामी ${planetName(lord)} हो। स्वामी बसेको भावले यो क्षेत्रको ऊर्जा कहाँ गएर काम गर्छ देखाउँछ।`
            : `${sign} is ruled by ${lord}. The house ${lord} sits in is where this area's energy goes to work.`}
        </p>
        {lordHouse !== null && lordHouse !== house && houseChip(lordHouse)}
        {lordHouse === house && (
          <span className="badge badge-emerald" style={{ fontSize: "var(--type-micro)" }}>
            {isNe ? "स्वामी आफ्नै भावमा छ" : "Lord in its own house"}
          </span>
        )}
      </div>

      {/* Plain takeaway */}
      <div
        style={{
          background: "var(--gold-dim)",
          border: "1px solid var(--gold-border)",
          borderRadius: "var(--radius-sm)",
          padding: "var(--space-3)",
        }}
      >
        <h4 style={{ ...sectionTitle, marginBottom: "var(--space-1)" }}>
          {isNe ? "सजिलो भाषामा" : "The plain-English takeaway"}
        </h4>
        <p style={{ fontSize: "var(--type-small)", color: "var(--text-high)", lineHeight: 1.6, margin: 0 }}>
          {isNe
            ? `भाव ${num(house)} (${labels[house - 1]}) ${signName(sign)} राशिमा छ, स्वामी ${planetName(lord)}${lordHouse ? ` भाव ${num(lordHouse)} (${labels[lordHouse - 1]}) मा बसेको छ` : ""}। ${planetsHere.length > 0 ? `यहाँ ${planetsHere.map((p) => planetName(p.name)).join(", ")} छ, त्यसैले यो क्षेत्र जीवनमा सक्रिय देखिन्छ।` : "यहाँ ग्रह छैन, त्यसैले स्वामीको स्थान नै मुख्य कथा हो।"}`
            : `House ${house} (${labels[house - 1]}) falls in ${sign}, ruled by ${lord}${lordHouse ? `, who sits in house ${lordHouse} (${labels[lordHouse - 1]})` : ""}. ${planetsHere.length > 0 ? `${planetsHere.map((p) => p.name).join(", ")} ${planetsHere.length === 1 ? "sits" : "sit"} here, so this area is active and visible in your life.` : "No planet sits here, so the lord's placement carries the story."}`}
        </p>
      </div>
    </aside>
  );
};
