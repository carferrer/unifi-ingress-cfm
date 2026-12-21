const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const config = require("../../renovate.json");

test("Renovate tracks one Home Assistant Core pin and only accepts stable releases", () => {
    const source = "home-assistant/core";
    const manager = config.customManagers.find(m => m.depNameTemplate === source);
    const rule = config.packageRules.find(r => r.matchPackageNames?.includes(source));
    assert.equal(manager.datasourceTemplate, "github-releases");
    assert.ok(rule.matchDatasources.includes(manager.datasourceTemplate));
    assert.equal(rule.ignoreUnstable, true);
    assert.equal(rule.automerge, false);

    const path = "tests/ha-core/run.sh";
    const filePattern = new RegExp(manager.managerFilePatterns[0].slice(1, -1));
    assert.ok(filePattern.test(path));
    const script = readFileSync(join(__dirname, "run.sh"), "utf8");
    const pins = [...script.matchAll(new RegExp(manager.matchStrings[0], "g"))];
    assert.equal(pins.length, 1);
    const allowed = new RegExp(rule.allowedVersions.slice(1, -1));
    for (const tag of [pins[0].groups.currentValue, "2026.12.3", "2027.1.0", "2027.2.10"]) {
        assert.ok(allowed.test(tag), tag);
    }
    for (const tag of ["2026.12.0b7", "2027.1.0a1", "2027.1.0rc1", "2027.1.0.dev0",
        "2027.1.0-beta.1", "2027.1", "2027.13.0", "dev", "latest", "stable"]) {
        assert.ok(!allowed.test(tag), tag);
    }
});
