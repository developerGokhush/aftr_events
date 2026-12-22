import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/utils/backend-url.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { resolveBackendUrl, selectBackendBaseUrl } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("selects local, dev, and prod backend endpoints based on environment and overrides", () => {
  assert.equal(
    resolveBackendUrl("/internal/health", { NODE_ENV: "development" }).href,
    "http://localhost:5010/internal/health",
  );
  assert.equal(
    resolveBackendUrl("/internal/health", {
      NODE_ENV: "development",
      AFTR_BACKEND_URL_LOCAL: "http://127.0.0.1:5011/dev/",
    }).href,
    "http://127.0.0.1:5011/dev/internal/health",
  );
  assert.equal(
    resolveBackendUrl("/internal/health", {
      NODE_ENV: "production",
      AFTR_PUBLIC_ORIGIN: "http://localhost:3100",
    }).href,
    "http://localhost:3200/internal/health",
  );
  assert.equal(
    resolveBackendUrl("/internal/health", {
      NODE_ENV: "production",
      AFTR_PUBLIC_ORIGIN: "https://dev.aftr.wtf",
    }).href,
    "https://api.aftr.wtf/dev/internal/health",
  );
  assert.equal(
    resolveBackendUrl("/internal/health", {
      NODE_ENV: "production",
      AFTR_PUBLIC_ORIGIN: "https://aftr.wtf",
    }).href,
    "https://api.aftr.wtf/prod/internal/health",
  );
  assert.equal(
    resolveBackendUrl("/internal/health", {
      NODE_ENV: "production",
      AFTR_PUBLIC_ORIGIN: "https://aftr.wtf",
      AFTR_BACKEND_URL_PROD: "https://api.aftr.wtf/prod/",
      AFTR_BACKEND_URL_DEV: "https://api.aftr.wtf/dev",
      AFTR_BACKEND_URL_LOCAL: "http://localhost:5010",
    }).href,
    "https://api.aftr.wtf/prod/internal/health",
  );
  assert.equal(
    selectBackendBaseUrl({
      NODE_ENV: "production",
      AFTR_PUBLIC_ORIGIN: "https://aftr.wtf",
      AFTR_BACKEND_URL: "http://127.0.0.1:4321/dev",
      AFTR_BACKEND_URL_PROD: "https://api.aftr.wtf/prod",
    }),
    "http://127.0.0.1:4321/dev",
  );
});

test("rejects disallowed hosts, schemes, credentials, queries, and hashes", () => {
  for (const invalid of [
    "https://evil.example/prod",
    "http://api.aftr.wtf/prod",
    "https://api.aftr.wtf/other",
    "https://user:pass@api.aftr.wtf/prod",
    "https://api.aftr.wtf/prod?x=1",
    "https://api.aftr.wtf/prod#hash",
    "http://127.0.0.1:5010/other",
  ]) {
    assert.throws(() => resolveBackendUrl("/internal/health", { AFTR_BACKEND_URL: invalid }), invalid);
  }
});
