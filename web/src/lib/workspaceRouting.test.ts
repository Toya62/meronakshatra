import assert from "node:assert/strict";
import test from "node:test";
import {
  WORKSPACE_DEFAULT_SUBTAB,
  resolveHashToWorkspace,
  routeToHash,
} from "./workspaceRouting.ts";
import { WORKSPACE_META, WORKSPACE_ORDER } from "./workspaceMeta.ts";

test("maps legacy hashes to the consolidated workspaces", () => {
  assert.deepEqual(resolveHashToWorkspace("#chart"), { workspace: "kundali", subTab: "overview" });
  assert.deepEqual(resolveHashToWorkspace("#panchanga"), { workspace: "today", subTab: "panchanga" });
  assert.deepEqual(resolveHashToWorkspace("#kalsarp"), { workspace: "milan", subTab: "kalsarp" });
  assert.deepEqual(resolveHashToWorkspace("#varshaphal"), { workspace: "kundali", subTab: "varshaphal" });
  assert.deepEqual(resolveHashToWorkspace("#sapana-fal"), { workspace: "consult", subTab: "sapana-fal" });
  assert.deepEqual(resolveHashToWorkspace("#transits"), { workspace: "timing", subTab: "transits" });
  assert.equal(resolveHashToWorkspace("#unknown-tab"), null);
});

test("planner workspaces have their own routes", () => {
  assert.deepEqual(resolveHashToWorkspace("#planner"), { workspace: "today", subTab: "planner" });
  assert.deepEqual(resolveHashToWorkspace("#today"), { workspace: "today", subTab: "planner" });
  assert.deepEqual(resolveHashToWorkspace("#calendar"), { workspace: "calendar", subTab: "month" });
  assert.deepEqual(resolveHashToWorkspace("#goals"), { workspace: "goals", subTab: "list" });
  assert.deepEqual(resolveHashToWorkspace("#checkin"), { workspace: "checkin", subTab: "log" });
  assert.deepEqual(resolveHashToWorkspace("#check-in"), { workspace: "checkin", subTab: "log" });
  // Legacy Nepali Patro hash stays on the old almanac tab.
  assert.deepEqual(resolveHashToWorkspace("#patro"), { workspace: "today", subTab: "patro" });
  assert.equal(routeToHash({ workspace: "calendar", subTab: "month" }), "calendar");
  assert.equal(routeToHash({ workspace: "goals", subTab: "list" }), "goals");
  assert.equal(routeToHash({ workspace: "checkin", subTab: "log" }), "checkin");
  assert.equal(routeToHash({ workspace: "today", subTab: "planner" }), "today");
});

test("serializes workspace routes to clean URL hashes", () => {
  assert.equal(routeToHash({ workspace: "kundali", subTab: "overview" }), "kundali");
  assert.equal(routeToHash({ workspace: "kundali", subTab: "varshaphal" }), "varshaphal");
  assert.equal(routeToHash({ workspace: "today", subTab: "patro" }), "patro");
  assert.equal(routeToHash({ workspace: "milan", subTab: "doshas" }), "doshas");
});

test("every tab in the shared meta table is reachable and round-trips", () => {
  for (const workspace of WORKSPACE_ORDER) {
    const meta = WORKSPACE_META[workspace];
    assert.equal(meta.id, workspace);
    assert.ok(meta.tabs.length > 0, `${workspace} must list at least one tab`);

    const defaultTab = WORKSPACE_DEFAULT_SUBTAB[workspace];
    assert.ok(
      meta.tabs.some((tab) => tab.id === defaultTab),
      `${workspace} default tab "${defaultTab}" must exist in meta`,
    );

    for (const tab of meta.tabs) {
      const route = resolveHashToWorkspace(`#${tab.id}`);
      assert.deepEqual(
        route,
        { workspace, subTab: tab.id },
        `hash #${tab.id} must open ${workspace}/${tab.id}`,
      );
      assert.equal(
        routeToHash({ workspace, subTab: tab.id }),
        tab.id === defaultTab ? workspace : tab.id,
      );
    }

    // A bare workspace hash always opens that workspace's default tab.
    assert.deepEqual(resolveHashToWorkspace(workspace), { workspace, subTab: defaultTab });
  }
});

test("regression: #bhava-chalit opens the Bhava Chalit tab", () => {
  assert.deepEqual(resolveHashToWorkspace("#bhava-chalit"), {
    workspace: "kundali",
    subTab: "bhava-chalit",
  });
  assert.deepEqual(resolveHashToWorkspace("#Bhava-Chalit "), {
    workspace: "kundali",
    subTab: "bhava-chalit",
  });
});

test("friendly aliases keep old links working", () => {
  assert.deepEqual(resolveHashToWorkspace("#overview"), { workspace: "kundali", subTab: "overview" });
  assert.deepEqual(resolveHashToWorkspace("#gochar"), { workspace: "timing", subTab: "transits" });
  assert.deepEqual(resolveHashToWorkspace("#match"), { workspace: "milan", subTab: "compatibility" });
  assert.deepEqual(resolveHashToWorkspace("#ask"), { workspace: "consult", subTab: "ask" });
  assert.equal(resolveHashToWorkspace(""), null);
  assert.equal(resolveHashToWorkspace(null), null);
});

test("tab ids are unique across workspaces and the palette lists all 26 tabs", () => {
  const seen = new Set<string>();
  for (const workspace of WORKSPACE_ORDER) {
    for (const tab of WORKSPACE_META[workspace].tabs) {
      assert.ok(!seen.has(tab.id), `duplicate tab id: ${tab.id}`);
      seen.add(tab.id);
    }
  }
  assert.equal(seen.size, 26);
  assert.equal(WORKSPACE_ORDER.length, 8);
});

test("planner entry exists in nav meta order and naming", () => {
  assert.equal(WORKSPACE_META.today.nameEn, "Planner");
  assert.equal(WORKSPACE_META.calendar.nameEn, "Calendar");
  assert.equal(WORKSPACE_META.goals.nameEn, "Goals");
  assert.equal(WORKSPACE_META.checkin.nameEn, "Check-in");
  assert.ok(WORKSPACE_ORDER.indexOf("today") < WORKSPACE_ORDER.indexOf("calendar"));
});
