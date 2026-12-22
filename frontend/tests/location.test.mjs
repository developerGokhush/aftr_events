import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/utils/location/areas.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { browseArea } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("saved location labels support new neighborhoods and reject malformed values", () => {
  assert.equal(browseArea("  Sainikpuri "), "Sainikpuri");
  assert.equal(browseArea("New   Bowenpally"), "New Bowenpally");
  assert.equal(browseArea(undefined), "");
  assert.equal(browseArea("bad\nlocation"), "");
  assert.equal(browseArea("a".repeat(121)), "");
});
