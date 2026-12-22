import assert from "node:assert/strict";
import { test } from "node:test";
import { allowedOriginsConfig, createOriginMiddleware, isAllowedOrigin, parseOrigin } from "../dist/config/origin.config.js";

function invokeMiddleware(middleware, { method = "GET", headers = {} } = {}) {
  const normalized = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  const responseHeaders = new Map();
  let statusCode = 200;
  let body;
  let ended = false;
  let nextCalled = false;

  const req = {
    method,
    get(name) {
      return normalized[name.toLowerCase()];
    },
  };
  const res = {
    vary(field) {
      const current = responseHeaders.get("vary");
      responseHeaders.set("vary", current ? `${current}, ${field}` : field);
      return res;
    },
    setHeader(name, value) {
      responseHeaders.set(name.toLowerCase(), value);
      return res;
    },
    status(code) {
      statusCode = code;
      return res;
    },
    json(payload) {
      body = payload;
      ended = true;
      return res;
    },
    end() {
      ended = true;
      return res;
    },
  };

  middleware(req, res, () => { nextCalled = true; });
  return { statusCode, body, ended, nextCalled, headers: responseHeaders };
}

test("parseOrigin accepts canonical HTTPS and loopback HTTP origins and rejects unsafe forms", () => {
  assert.equal(parseOrigin("https://aftr.wtf", "AFTR_PUBLIC_ORIGIN"), "https://aftr.wtf");
  assert.equal(parseOrigin(" https://dev.aftr.wtf ", "AFTR_PUBLIC_ORIGIN"), "https://dev.aftr.wtf");
  assert.equal(parseOrigin("http://localhost:3100", "AFTR_PUBLIC_ORIGIN"), "http://localhost:3100");
  assert.equal(parseOrigin("http://127.0.0.1:3100", "AFTR_PUBLIC_ORIGIN"), "http://127.0.0.1:3100");

  for (const invalid of [
    "",
    "*",
    "https://*.aftr.wtf",
    "https://aftr.wtf/",
    "https://aftr.wtf/path",
    "https://aftr.wtf?x=1",
    "https://aftr.wtf#hash",
    "https://user:pass@aftr.wtf",
    "http://aftr.wtf",
    "null",
    "not-a-url",
  ]) {
    assert.throws(() => parseOrigin(invalid, "AFTR_PUBLIC_ORIGIN"), invalid);
  }
});

test("allowedOriginsConfig combines AFTR_PUBLIC_ORIGIN with AFTR_ALLOWED_ORIGINS", () => {
  const allowed = allowedOriginsConfig({
    AFTR_PUBLIC_ORIGIN: "https://dev.aftr.wtf",
    AFTR_ALLOWED_ORIGINS: " http://localhost:3100, https://aftr.wtf , ",
  });
  assert.deepEqual([...allowed], ["https://dev.aftr.wtf", "http://localhost:3100", "https://aftr.wtf"]);
  assert.throws(() => allowedOriginsConfig({
    AFTR_PUBLIC_ORIGIN: "https://dev.aftr.wtf",
    AFTR_ALLOWED_ORIGINS: "*",
  }));
});

test("isAllowedOrigin requires strict canonical origin match", () => {
  const allowed = new Set(["https://aftr.wtf", "https://dev.aftr.wtf", "http://localhost:3100"]);
  assert.equal(isAllowedOrigin("https://aftr.wtf", allowed), true);
  assert.equal(isAllowedOrigin("https://dev.aftr.wtf", allowed), true);
  assert.equal(isAllowedOrigin("http://localhost:3100", allowed), true);

  for (const rejected of [
    "",
    "null",
    "https://aftr.wtf/",
    "https://aftr.wtf.evil.com",
    "https://evil-aftr.wtf",
    "http://aftr.wtf",
    "http://localhost:3101",
    "https://evil.example",
  ]) {
    assert.equal(isAllowedOrigin(rejected, allowed), false, rejected);
  }
});

test("origin middleware allows server-to-server requests without Origin, blocks disallowed/cross-site origins, and handles preflight", () => {
  const middleware = createOriginMiddleware(new Set(["https://dev.aftr.wtf", "https://aftr.wtf"]));

  const serverCall = invokeMiddleware(middleware, { method: "POST" });
  assert.equal(serverCall.nextCalled, true);
  assert.equal(serverCall.ended, false);

  const allowedPost = invokeMiddleware(middleware, {
    method: "POST",
    headers: { Origin: "https://dev.aftr.wtf", "Sec-Fetch-Site": "same-origin" },
  });
  assert.equal(allowedPost.nextCalled, true);
  assert.equal(allowedPost.headers.get("access-control-allow-origin"), "https://dev.aftr.wtf");
  assert.equal(allowedPost.headers.get("access-control-allow-credentials"), "true");
  assert.equal(allowedPost.headers.get("vary"), "Origin");

  const allowedSameSite = invokeMiddleware(middleware, {
    method: "POST",
    headers: { Origin: "https://dev.aftr.wtf", "Sec-Fetch-Site": "same-site" },
  });
  assert.equal(allowedSameSite.nextCalled, true);

  const preflight = invokeMiddleware(middleware, {
    method: "OPTIONS",
    headers: { Origin: "https://aftr.wtf" },
  });
  assert.equal(preflight.nextCalled, false);
  assert.equal(preflight.statusCode, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "https://aftr.wtf");
  assert.match(preflight.headers.get("access-control-allow-methods"), /OPTIONS/);

  const disallowed = invokeMiddleware(middleware, {
    method: "POST",
    headers: { Origin: "https://aftr.wtf.evil.com" },
  });
  assert.equal(disallowed.nextCalled, false);
  assert.equal(disallowed.statusCode, 403);
  assert.equal(disallowed.headers.get("access-control-allow-origin"), undefined);

  const nullOrigin = invokeMiddleware(middleware, {
    method: "GET",
    headers: { Origin: "null" },
  });
  assert.equal(nullOrigin.nextCalled, false);
  assert.equal(nullOrigin.statusCode, 403);

  const crossSiteWithAllowedOrigin = invokeMiddleware(middleware, {
    method: "POST",
    headers: { Origin: "https://aftr.wtf", "Sec-Fetch-Site": "cross-site" },
  });
  assert.equal(crossSiteWithAllowedOrigin.nextCalled, false);
  assert.equal(crossSiteWithAllowedOrigin.statusCode, 403);

  const crossSiteWithoutOrigin = invokeMiddleware(middleware, {
    method: "POST",
    headers: { "Sec-Fetch-Site": "cross-site" },
  });
  assert.equal(crossSiteWithoutOrigin.nextCalled, false);
  assert.equal(crossSiteWithoutOrigin.statusCode, 403);
});
