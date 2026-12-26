import React from "react";

/**
 * Fixed-seed starfield background. Same sky on every load, three
 * depths, no twinkle. Pure decoration: pointer-events none, hidden
 * from assistive tech, near-invisible in the light theme.
 *
 * Rendered on the server with module-level data, so it adds no client JS.
 */
function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

const STARS = (() => {
  const rand = seededRandom(19970522);
  return Array.from({ length: 150 }, (_, i) => {
    const depth = rand();
    return {
      key: i,
      cx: Math.round(rand() * 1600),
      cy: Math.round(rand() * 1000),
      r: depth > 0.92 ? 1.6 : depth > 0.7 ? 1.1 : 0.7,
      opacity: 0.15 + depth * 0.65,
      fill: rand() > 0.85 ? "#e8ecff" : rand() > 0.6 ? "#ffe9c4" : "#fff7e6",
    };
  });
})();

export const Starfield: React.FC = () => {
  return (
    <svg
      className="starfield"
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {STARS.map((s) => (
        <circle key={s.key} cx={s.cx} cy={s.cy} r={s.r} fill={s.fill} opacity={s.opacity} />
      ))}
    </svg>
  );
};
