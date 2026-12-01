import { expect, test } from "vitest";
import { buildApp } from "../src/app.js";

test("returns the API error shape for unknown routes", async () => {
  const app = await buildApp();
  try {
    const response = await app.inject({ url: "/api/v1/missing" });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      code: "ROUTE_NOT_FOUND",
      message: expect.any(String),
    });
  } finally {
    await app.close();
  }
});

test.each([
  ["malformed JSON", "application/json", '{"token": secret', 400],
  ["an empty JSON body", "application/json", "", 400],
  ["an unsupported content type", "application/xml", "<a/>", 415],
  ["an oversized body", "application/json", " ".repeat(1_100_000), 413],
])("rejects %s without echoing it", async (_name, type, payload, status) => {
  const app = await buildApp();
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/invitations/accept",
      headers: { "content-type": type },
      payload,
    });
    expect(response.statusCode).toBe(status);
    expect(response.json()).toEqual({
      code: "INVALID_REQUEST",
      message: expect.any(String),
    });
    expect(response.body).not.toContain("secret");
    expect(response.headers["cache-control"]).toBe("private, no-store");
  } finally {
    await app.close();
  }
});
