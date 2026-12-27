import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Regression guard: no preset places, no silent default city, no random-city
// shortcut. Location always comes from one autocomplete or an explicit sample.
const SRC = join(process.cwd(), "src");
const PRESET_WORDS = ["Ujjain", "New Delhi", "Random place", "Use current location", "Default city", "उज्जैन", "काठमाडौं"];

function read(rel: string): string {
  return readFileSync(join(SRC, rel), "utf8");
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

test("EMPTY_BIRTH_DATA ships with no place, coordinates or timezone", () => {
  const src = read("lib/sampleBirth.ts");
  const block = /EMPTY_BIRTH_DATA[^=]*=\s*\{([\s\S]*?)\};/.exec(src);
  assert.ok(block, "EMPTY_BIRTH_DATA object literal must exist");
  const body = block[1];
  assert.match(body, /latitude:\s*0\b/);
  assert.match(body, /longitude:\s*0\b/);
  assert.match(body, /timezone:\s*""/);
  assert.match(body, /place_name:\s*""/);
  // The sample profile must be clearly separate and never named as a default.
  const emptyPart = src.slice(0, src.indexOf("SAMPLE_BIRTH_DATA"));
  assert.ok(!/Kathmandu|Ujjain|Delhi|Pune/.test(emptyPart), "empty defaults must not mention a city");
});

test("PlacePicker and BirthForm have no preset place chips or random city", () => {
  for (const file of ["components/PlacePicker.tsx", "components/BirthForm.tsx"]) {
    const source = stripComments(read(file));
    assert.ok(!/Ujjain|उज्जैन/.test(source), `${file} must not preset Ujjain`);
    assert.ok(!/Random/i.test(source), `${file} must not offer a random place`);
    assert.ok(!/location\.geolocation|navigator\.geolocation/.test(source), `${file} must not silently use device location`);
    // Chips/quick buttons for cities would look like "quickPlaces", "PRESET_PLACES" etc.
    assert.ok(!/PRESET_PLACES|QUICK_PLACES|POPULAR_CITIES|CITY_CHIPS/i.test(source), `${file} must not define preset city lists`);
  }
  // Kathmandu may appear only as the IANA timezone value (Asia/Kathmandu), never as a place name.
  const form = stripComments(read("components/BirthForm.tsx"));
  const placeNameHits = form.match(/place_name[^,\n]*Kathmandu/gi);
  assert.equal(placeNameHits, null, "BirthForm must not prefill place_name with a city");
});

test("PlacePicker starts empty and only fills from autocomplete selection or saved place", () => {
  const picker = stripComments(read("components/PlacePicker.tsx"));
  assert.ok(/autocomplete/i.test(picker), "PlacePicker should use the autocomplete endpoint");
  // No hardcoded city names in the component.
  for (const word of PRESET_WORDS) {
    assert.ok(!picker.includes(word), `PlacePicker must not contain preset place text: ${word}`);
  }
});

test("planner screens never inject a default place", () => {
  for (const file of ["PlannerToday.tsx", "PlannerCalendar.tsx", "PlannerGoals.tsx", "PlannerCheckin.tsx", "PlannerShared.tsx"]) {
    const source = stripComments(read(`components/${file}`));
    for (const word of ["Kathmandu", "Ujjain", "Asia/Kathmandu", "place_name:"]) {
      assert.ok(!source.includes(word), `${file} must not contain a preset place reference: ${word}`);
    }
  }
});

test("no component silently defaults a cast request to a sample city", () => {
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name) && !name.endsWith("sampleBirth.ts")) {
        const source = stripComments(readFileSync(full, "utf8").replace(SRC, ""));
        if (/SAMPLE_BIRTH_DATA/.test(source)) {
          const rel = full.slice(SRC.length + 1);
          // Only explicit "load sample" entry points may reference it: the app
          // shell, the landing preview button and the chart context action.
          const allowed = ["app/(app)/page.tsx", "components/LandingHome.tsx", "context/ChartContext.tsx"];
          if (!allowed.includes(rel)) offenders.push(rel);
        }
      }
    }
  };
  walk(SRC);
  assert.deepEqual(offenders, [], "only the app shell may wire the explicit sample chart action");
});
