import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { processReminders, workerEndpoint, WorkerConfigurationError } from "../scripts/reminder-worker-client.mjs";

test("worker requires an explicit app origin", () => {
  for (const value of [undefined, "", "invalid", "ftp://example.com", "https://user:pass@example.com", "https://example.com/path", "https://example.com?token=secret"]) assert.throws(() => workerEndpoint(value), WorkerConfigurationError);
  assert.equal(workerEndpoint("http://127.0.0.1:3200").href, "http://127.0.0.1:3200/internal/worker/reminders");
  assert.equal(workerEndpoint("http://127.0.0.1:3200/prod").href, "http://127.0.0.1:3200/prod/internal/worker/reminders");
});

test("worker explains HTML, missing APIs, redirects, auth, and malformed responses", async () => {
  let status = 200, contentType = "application/json", body = '{"processed":2}', requests = 0;
  const server = createServer((req, res) => {
    requests++;
    assert.equal(req.headers.authorization, "Bearer test-secret");
    res.writeHead(status, { "Content-Type": contentType, ...(status === 302 ? { Location: "/login" } : {}) }); res.end(body);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const endpoint = workerEndpoint(`http://127.0.0.1:${server.address().port}`);
  try {
    assert.equal(await processReminders(endpoint, "test-secret"), 2);
    status = 404; contentType = "text/html"; body = "<!DOCTYPE html>Not found";
    await assert.rejects(() => processReminders(endpoint, "test-secret"), /HTTP 404.*reminder API not found/);
    status = 200;
    await assert.rejects(() => processReminders(endpoint, "test-secret"), /expected JSON, received text\/html/);
    status = 302; const before = requests;
    await assert.rejects(() => processReminders(endpoint, "test-secret"), /will not forward its secret/);
    assert.equal(requests, before + 1);
    status = 401; contentType = "application/json"; body = '{"error":"Invalid key"}';
    await assert.rejects(() => processReminders(endpoint, "test-secret"), WorkerConfigurationError);
    status = 200; body = "not-json";
    await assert.rejects(() => processReminders(endpoint, "test-secret"), /invalid JSON/);
    body = '{"other":true}';
    await assert.rejects(() => processReminders(endpoint, "test-secret"), /unexpected response/);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
