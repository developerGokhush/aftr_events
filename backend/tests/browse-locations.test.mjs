import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/common/location/browse-locations.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { eventLocation, isPublicEvent, listingLocation, locationKey } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("location uses an explicit locality or recognizes legacy venue and event names", () => {
  assert.equal(eventLocation({ name: "AFTR Run – Sainikpuri" }), "Sainikpuri");
  assert.equal(eventLocation({ name: "Meetup", venue: "Café, Hi-Tech City" }), "HITEC City");
  assert.equal(eventLocation({ name: "Meetup at Madhapuram" }), "");
  assert.equal(eventLocation({ name: "Meetup in Madhapur", locality: "Gandipet" }), "Gandipet");
  assert.equal(eventLocation({ name: "Wellness", venue: "Golkonda Resorts, Gandipet, Hyderabad" }), "Gandipet");
  assert.equal(listingLocation("New Bowenpally, Hyderabad"), "New Bowenpally");
  assert.equal(listingLocation("Hyderabad"), "");
  assert.equal(locationKey("HI-TECH City"), locationKey("HITEC City"));
});

test("draft and private event records do not contribute public locations", () => {
  assert.equal(isPublicEvent({ publication_status: "draft", is_active: true }), false);
  assert.equal(isPublicEvent({ publication_status: null, is_active: null }), false);
  assert.equal(isPublicEvent({ publication_status: "archived", is_active: false }), true);
  assert.equal(isPublicEvent({ is_active: true }), true);
});
