/**
 * Chart Export Utilities
 * Export Vedic charts (North / South Indian) to clean SVG or 2x high-resolution PNG.
 *
 * The chart SVG paints with CSS custom properties (`var(--chart-bg)` etc.).
 * Standalone SVG/PNG files have no page stylesheet, so exports resolve every
 * `var(...)` to its computed value first and paint the active theme's chart
 * background. Without this the SVG opened with black strokes and the PNG
 * always had a dark navy background, even in the light theme.
 */

const CSS_VAR_PATTERN = /var\(\s*(--[a-zA-Z0-9-_]+)\s*(?:,\s*([^()]*(?:\([^()]*\)[^()]*)*))?\)/g;

/** Attribute-safe substitution: quotes inside values (font stacks) use single quotes. */
function sanitizeValue(value: string): string {
  return value.replace(/"/g, "'");
}

/** Replace `var(--token[, fallback])` references with resolved values. Pure. */
export function resolveCssVarsInMarkup(
  markup: string,
  styles: Record<string, string>,
): string {
  let output = markup;
  for (let pass = 0; pass < 8; pass += 1) {
    const next = output.replace(
      CSS_VAR_PATTERN,
      (_match, name: string, fallback?: string) => {
        const value = styles[name];
        if (value && value.trim()) return sanitizeValue(value.trim());
        const fb = (fallback ?? "").trim();
        return fb ? sanitizeValue(fb) : "none";
      },
    );
    if (next === output) break;
    output = next;
  }
  return output;
}

function collectThemeVars(svgElement: SVGSVGElement, source: string): Record<string, string> {
  const computed = getComputedStyle(svgElement);
  const vars: Record<string, string> = {};
  const names = new Set<string>();
  for (const match of source.matchAll(/var\(\s*(--[a-zA-Z0-9-_]+)/g)) {
    names.add(match[1]);
  }
  names.forEach((name) => {
    const value = computed.getPropertyValue(name).trim();
    if (value) vars[name] = value;
  });
  return vars;
}

function resolveThemeColor(varName: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const probe = document.createElement("span");
  probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;color:var(${varName}, ${fallback})`;
  document.body.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color || fallback;
}

/** Serialize the chart to a self-contained SVG string with resolved colors. */
export function buildStandaloneSvg(svgElement: SVGSVGElement): string {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

  const viewBox = svgElement.viewBox?.baseVal;
  const width = viewBox && viewBox.width ? viewBox.width : 520;
  const height = viewBox && viewBox.height ? viewBox.height : 520;
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  // Inline styles carry page-only filters and CSS-var borders; drop them.
  clone.removeAttribute("style");

  const background = resolveThemeColor(
    "--chart-bg",
    document.documentElement.getAttribute("data-theme") === "dark" ? "#0c1222" : "#fffdf7",
  );
  const bgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bgRect.setAttribute("x", "0");
  bgRect.setAttribute("y", "0");
  bgRect.setAttribute("width", String(width));
  bgRect.setAttribute("height", String(height));
  bgRect.setAttribute("fill", background);
  clone.insertBefore(bgRect, clone.firstChild);

  const source = new XMLSerializer().serializeToString(clone);
  const vars = collectThemeVars(svgElement, source);
  let resolved = resolveCssVarsInMarkup(source, vars);
  // Any token that only resolves against :root still comes through the probe.
  resolved = resolved.replace(CSS_VAR_PATTERN, (match) => {
    const name = /var\(\s*(--[a-zA-Z0-9-_]+)/.exec(match)?.[1];
    if (!name) return "none";
    return sanitizeValue(resolveThemeColor(name, "#8a6d3b"));
  });
  return resolved;
}

export function exportSvgToFile(svgElement: SVGSVGElement, filename: string): void {
  const source = buildStandaloneSvg(svgElement);
  const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".svg") ? filename : `${filename}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportPngToFile(
  svgElement: SVGSVGElement,
  filename: string,
  scale = 2,
): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const source = buildStandaloneSvg(svgElement);
      const viewBox = svgElement.viewBox?.baseVal;
      const logicalWidth = viewBox && viewBox.width ? viewBox.width : 520;
      const logicalHeight = viewBox && viewBox.height ? viewBox.height : 520;

      const svgBlob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();

      img.onload = () => {
        try {
          const width = Math.round(logicalWidth * scale);
          const height = Math.round(logicalHeight * scale);

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            URL.revokeObjectURL(url);
            reject(new Error("Canvas 2D context not available"));
            return;
          }

          ctx.fillStyle = resolveThemeColor("--chart-bg", "#fffdf7");
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              URL.revokeObjectURL(url);
              if (blob) {
                const pngUrl = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = pngUrl;
                a.download = filename.endsWith(".png") ? filename : `${filename}.png`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(pngUrl);
                resolve();
              } else {
                reject(new Error("Failed to create PNG blob"));
              }
            },
            "image/png",
          );
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Could not render chart image"));
      };

      img.src = url;
    } catch (err) {
      reject(err);
    }
  });
}
