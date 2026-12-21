"use client";

import React from "react";
import { X } from "lucide-react";
import { ChartData, PlanetPosition } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { formatNakshatra } from "@/lib/i18n/formatters";
import { HOUSE_GUIDE, KEY_TERMS, PLANET_GUIDE, SIGN_LORDS, ZODIAC_ORDER } from "@/lib/beginnerGuide";
import { houseLabels } from "@/lib/houseLabels";
import { getGrahaDignity } from "@/lib/chart/dignity";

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
  const incoming = aspects.filter(
    (a) => a.target_house === house && a.source_house !== house
  );
  const outgoing = aspects.filter(
    (a) => a.source_house === house && a.target_house !== house
  );
  const outgoingByPlanet = (name: string) =>
    Array.from(
      new Set(
        aspects
          .filter((a) => a.source_house === house && a.planet === name)
          .map((a) => a.target_house),
      ),
    );
  const ruledHousesByPlanet = (name: string) => {
    const ruled: number[] = [];
    for (let h = 1; h <= 12; h++) {
      const s = ZODIAC_ORDER[(ascIdx + h - 1) % 12];
      if (SIGN_LORDS[s] === name) ruled.push(h);
    }
    return ruled;
  };
  const nakName = (n: string) => formatNakshatra(n, t.nakshatras.names, lang);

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
      className="card house-sidebar-in"
      aria-label={isNe ? `भाव ${num(house)} विवरण` : `House ${house} details`}
      style={{
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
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
            title={isNe ? "बन्द गर्नुहोस्" : "Close"}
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
            {planetsHere.map((p) => {
              const signIdx = ZODIAC_ORDER.indexOf(p.sign) + 1;
              const dignity = getGrahaDignity(p.name, signIdx);
              const ruled = ruledHousesByPlanet(p.name);
              const outAspects = outgoingByPlanet(p.name);
              return (
                <div
                  key={p.name}
                  style={{
                    background: "var(--bg-subtle)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-sm)",
                    padding: "var(--space-2) var(--space-3)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px", flexWrap: "wrap" }}>
                    <div style={{ fontWeight: 700, fontSize: "var(--type-small)", color: "var(--text-high)" }}>
                      {planetName(p.name)}
                      <span style={{ color: "var(--text-mid)", fontWeight: 500 }} className="tabular-nums">
                        {" · "}
                        {signName(p.sign)} {num(p.degree_in_sign.toFixed(1))}°
                        {p.retrograde ? (isNe ? " · वक्री" : " · Retro") : ""}
                        {p.combust ? (isNe ? " · अस्त" : " · Combust") : ""}
                      </span>
                    </div>
                    {dignity.label && (
                      <span
                        className={`badge ${dignity.isDebilitated ? "badge-amber" : "badge-emerald"}`}
                        style={{ fontSize: "10px" }}
                      >
                        {dignity.symbol} {dignity.label}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: "11px", color: "var(--text-mid)", display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    <span>
                      {nakName(p.nakshatra)} · {isNe ? `पाद ${num(p.pada)}` : `Pada ${p.pada}`} ({planetName(p.nakshatra_lord)})
                    </span>
                    {ruled.length > 0 && (
                      <>
                        <span>·</span>
                        <span>
                          {isNe
                            ? `स्वामित्व: ${ruled.map((h) => `H${num(h)}`).join(", ")}`
                            : `Rules: ${ruled.map((h) => `H${h}`).join(", ")}`}
                        </span>
                      </>
                    )}
                    {outAspects.length > 0 && (
                      <>
                        <span>·</span>
                        <span style={{ color: "var(--cyan-vivid)" }}>
                          {isNe
                            ? `दृष्टि → ${outAspects.map((h) => `H${num(h)}`).join(", ")}`
                            : `Aspects → ${outAspects.map((h) => `H${h}`).join(", ")}`}
                        </span>
                      </>
                    )}
                  </div>
                  <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", lineHeight: 1.5, margin: 0 }}>
                    {isNe ? PLANET_GUIDE[p.name]?.ne : PLANET_GUIDE[p.name]?.en}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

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

      {/* Outgoing aspects */}
      {outgoing.length > 0 && (
        <div>
          <h4 style={sectionTitle}>
            {isNe ? "यस भावबाट हेर्ने दृष्टि" : "Aspects from this house"}
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            {outgoing.map((a, i) => (
              <div
                key={`${a.planet}-${a.target_house}-${i}`}
                style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}
              >
                <span style={{ fontSize: "var(--type-small)", fontWeight: 600, color: "var(--text-high)" }}>
                  {planetName(a.planet)}
                </span>
                <span style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>
                  {isNe ? "देखि" : "to"}
                </span>
                {houseChip(a.target_house)}
                {a.aspected_planets && a.aspected_planets.length > 0 && (
                  <span style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>
                    ({a.aspected_planets.map(planetName).join(", ")})
                  </span>
                )}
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

interface PlanetSidebarProps {
  chart: ChartData;
  planet: string;
  onClose: () => void;
  onSelectHouse: (house: number) => void;
}

/**
 * Planet inspector: everything a reader or astrologer needs about one graha
 * without leaving the chart -- position, dignity, star, houses it rules,
 * aspects it gives and receives, its sign lord, and a plain sentence.
 */
export const PlanetSidebar: React.FC<PlanetSidebarProps> = ({ chart, planet, onClose, onSelectHouse }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const labels = houseLabels(isNe);
  const allPlanets: PlanetPosition[] = [...chart.planets, chart.rahu, chart.ketu].filter(Boolean);
  const normalize = (name: string): string => {
    const lower = name.toLowerCase();
    if (lower.includes("rahu") || lower.includes("north node")) return "Rahu";
    if (lower.includes("ketu") || lower.includes("south node")) return "Ketu";
    return SIGN_LORDS[name] ? name : name.replace(/\(.*\)/, "").trim();
  };
  const planetKey = normalize(planet);
  const p = allPlanets.find((x) => normalize(x.name) === planetKey);
  if (!p) return null;

  const ascIdx = ZODIAC_ORDER.indexOf(chart.ascendant.sign);
  const signNum = ZODIAC_ORDER.indexOf(p.sign) + 1;
  const dignity = getGrahaDignity(p.name, signNum || 1);
  const dignityLabel = !dignity.label
    ? (isNe ? "सामान्य" : "Neutral")
    : isNe
      ? dignity.isExalted ? "उच्च" : dignity.isDebilitated ? "नीच" : dignity.isOwnSign ? "स्वराशि" : dignity.label
      : dignity.label;

  const planetName = (name: string) =>
    isNe ? t.planets.names[normalize(name) as keyof typeof t.planets.names] || name : name;
  const signName = (s: string) =>
    isNe ? t.zodiac.signs[s as keyof typeof t.zodiac.signs] || s : s;

  const ruledHouses: number[] = [];
  for (let h = 1; h <= 12; h++) {
    const hSign = ZODIAC_ORDER[(ascIdx + h - 1 + 12) % 12];
    if (SIGN_LORDS[hSign] === planetKey) ruledHouses.push(h);
  }

  const aspects = chart.vedic_aspects || [];
  const given = aspects.filter((a) => normalize(a.planet) === planetKey);
  const received = aspects.filter(
    (a) => normalize(a.planet) !== planetKey && a.target_house === p.house
  );

  const dispositorName = SIGN_LORDS[p.sign];
  const dispositor = allPlanets.find((x) => normalize(x.name) === dispositorName);
  const guide = PLANET_GUIDE[p.name] || PLANET_GUIDE[planetKey];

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
      className="card house-sidebar-in"
      aria-label={isNe ? `${planetName(p.name)} विवरण` : `${p.name} details`}
      style={{
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
        alignSelf: "start",
        position: "sticky",
        top: "var(--space-4)",
      }}
    >
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--space-2)" }}>
          <span style={{ fontSize: "var(--type-micro)", fontWeight: 700, letterSpacing: "0.1em", color: "var(--text-mid)" }}>
            {isNe ? `ग्रह · ${signName(p.sign)}` : `PLANET · ${p.sign.toUpperCase()}`}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={isNe ? "बन्द गर्नुहोस्" : "Close planet details"}
            title={isNe ? "बन्द गर्नुहोस्" : "Close"}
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
          {planetName(p.name)}
        </h3>
        <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", lineHeight: 1.55, margin: 0 }}>
          {isNe ? guide?.ne : guide?.en}
        </p>
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "var(--space-2)" }}>
          <span className="badge badge-gold" style={{ fontSize: "var(--type-micro)" }}>
            {signName(p.sign)} {num(p.degree_in_sign.toFixed(1))}°
          </span>
          <span className="badge" style={{ fontSize: "var(--type-micro)" }}>
            {isNe ? `भाव ${num(p.house)}` : `House ${num(p.house)}`}
          </span>
          {dignityLabel && (
            <span className="badge" style={{ fontSize: "var(--type-micro)" }}>
              {dignity.symbol ? `${dignity.symbol} ` : ""}{dignityLabel}
            </span>
          )}
          {p.retrograde && <span className="badge badge-gold" style={{ fontSize: "var(--type-micro)" }}>{isNe ? "वक्री" : "Retrograde"}</span>}
          {p.combust && <span className="badge badge-gold" style={{ fontSize: "var(--type-micro)" }}>{isNe ? "अस्त" : "Combust"}</span>}
        </div>
      </div>

      <div>
        <h4 style={sectionTitle}>{isNe ? "स्थिति" : "Position"}</h4>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
          <div>
            {isNe ? "राशि" : "Sign"}: <strong style={{ color: "var(--text-high)" }}>{signName(p.sign)}</strong>{" · "}
            {num(p.degree_in_sign.toFixed(2))}°
          </div>
          <div>
            {isNe ? "नक्षत्र" : "Nakshatra"}: <strong style={{ color: "var(--text-high)" }}>{formatNakshatra(p.nakshatra, t.nakshatras.names, lang)}</strong>{" · "}
            {isNe ? `पद ${num(p.pada)}` : `Pada ${num(p.pada)}`}
            {p.nakshatra_lord ? ` · ${isNe ? "स्वामी" : "lord"} ${planetName(p.nakshatra_lord)}` : ""}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <span>{isNe ? "भाव" : "House"}:</span>
            {houseChip(p.house)}
          </div>
        </div>
      </div>

      {ruledHouses.length > 0 && (
        <div>
          <h4 style={sectionTitle}>{isNe ? "यसले शासन गर्ने भाव" : "Houses it rules"}</h4>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {ruledHouses.map((h) => houseChip(h))}
          </div>
        </div>
      )}

      <div>
        <h4 style={sectionTitle}>{isNe ? "दिने दृष्टि" : "Aspects given"}</h4>
        {given.length === 0 ? (
          <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", margin: 0 }}>
            {isNe ? "यस ग्रहको दृष्टि विवरण उपलब्ध छैन।" : "No aspect data is available for this planet."}
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            {given.map((a, i) => (
              <div key={`${a.target_house}-${i}`} style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                {houseChip(a.target_house)}
                {a.aspected_planets && a.aspected_planets.length > 0 && (
                  <span style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>
                    ({a.aspected_planets.map(planetName).join(", ")})
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h4 style={sectionTitle}>{isNe ? "यसमा पर्ने दृष्टि" : "Aspected by"}</h4>
        {received.length === 0 ? (
          <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", margin: 0 }}>
            {isNe ? "यस भावमा अरू कुनै ग्रहको दृष्टि छैन।" : "No other planet aspects this house."}
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            {received.map((a, i) => (
              <div key={`${a.planet}-${a.source_house}-${i}`} style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "var(--type-small)", fontWeight: 600, color: "var(--text-high)" }}>{planetName(a.planet)}</span>
                <span style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>{isNe ? "बाट" : "from"}</span>
                {houseChip(a.source_house)}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h4 style={sectionTitle}>{isNe ? "राशि स्वामी (अधिपति)" : "Sign lord (dispositor)"}</h4>
        <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", lineHeight: 1.55, margin: "0 0 var(--space-2)" }}>
          {isNe
            ? `${signName(p.sign)} राशिको स्वामी ${planetName(dispositorName)} हो${dispositor ? `, जो ${signName(dispositor.sign)} मा भाव ${num(dispositor.house)} (${labels[dispositor.house - 1]}) मा बसेको छ` : ""}। ${planetName(p.name)} ले आफ्नो स्वामीको स्थान अनुसार फल दिन्छ।`
            : `${p.sign} is ruled by ${dispositorName}${dispositor ? `, who sits in ${dispositor.sign}, house ${dispositor.house} (${labels[dispositor.house - 1]})` : ""}. ${p.name} acts through where its sign lord sits.`}
        </p>
        {dispositor && houseChip(dispositor.house)}
      </div>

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
            ? `${planetName(p.name)} ${signName(p.sign)} राशिमा, भाव ${num(p.house)} (${labels[p.house - 1]}) मा छ${dignityLabel ? ` र ${dignityLabel} अवस्थामा` : ""}। ${ruledHouses.length > 0 ? `यो ${ruledHouses.map((h) => `भाव ${num(h)}`).join(", ")} को स्वामी हो। ` : ""}${guide?.ne || ""}`
            : `${p.name} sits in ${p.sign}, house ${p.house} (${labels[p.house - 1]})${dignityLabel ? `, ${dignityLabel.toLowerCase()}` : ""}. ${ruledHouses.length > 0 ? `It rules house ${ruledHouses.join(", ")}. ` : ""}${guide?.en || ""}`}
        </p>
      </div>

      <p style={{ fontSize: "var(--type-micro)", color: "var(--text-low)", lineHeight: 1.5, margin: 0 }}>
        {isNe ? KEY_TERMS.Lagna.ne : KEY_TERMS.Lagna.en}
      </p>
    </aside>
  );
};
