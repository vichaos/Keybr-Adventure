import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import { createAccess } from "./access.mjs";
import { openProfiles } from "./profiles.mjs";
import { handleProgress } from "./progress-api.mjs";

test("profile PINs protect data and only the admin can recover or reset a profile", async () => {
  const store = openProfiles(":memory:");
  const legacy = store.create("Existing");
  store.setCredential("admin", "example-admin-password");
  const access = createAccess(store);
  const server = createServer((request, response) => {
    void handleProgress(store, access, request, response, request.url);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const request = (path, body, token) =>
    fetch(origin + "/api" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  try {
    assert.equal((await request("/profiles", { name: "No PIN" })).status, 400);
    assert.equal(
      (await request("/profiles/" + legacy.id + "/login", { pin: "1234" }))
        .status,
      409,
    );
    const created = await request("/profiles", { name: "Player", pin: "2481" });
    assert.equal(created.status, 201);
    const { id, token } = await created.json();
    const route = "/profiles/" + id;
    store.importProgress(id, "demo-progress", {
      stars: 8,
      history: [],
      letterCount: 5,
      recentRounds: [],
    });
    assert.equal((await request("/admin/profiles")).status, 401);
    assert.equal(
      (await request("/admin/profiles", undefined, token)).status,
      401,
    );
    assert.equal((await request(route)).status, 401);
    assert.equal((await request(route + "/garden")).status, 401);
    assert.equal(
      (await request("/profiles/" + legacy.id, undefined, token)).status,
      401,
    );
    assert.equal(
      (await request(route + "/login", { pin: "0000" })).status,
      401,
    );
    assert.equal((await request(route, undefined, token)).status, 200);
    assert.equal(
      (
        await request(
          "/admin/profiles/" + id + "/reset",
          { confirm: true },
          token,
        )
      ).status,
      401,
    );

    const login = await request("/admin/login", {
      password: "example-admin-password",
    });
    assert.equal(login.status, 200);
    const adminToken = (await login.json()).token;
    const readSummary = async () => {
      const response = await request("/admin/profiles", undefined, adminToken);
      assert.equal(response.status, 200);
      return (await response.json()).find((profile) => profile.id === id);
    };
    assert.deepEqual(await readSummary(), {
      id,
      name: "Player",
      stars: 8,
      letterCount: 5,
      latestLetter: "n",
      pinSet: true,
    });
    assert.equal(
      (
        await request(
          "/admin/profiles/" + legacy.id + "/pin",
          { pin: "0456" },
          adminToken,
        )
      ).status,
      200,
    );
    assert.equal(
      (await request("/profiles/" + legacy.id + "/login", { pin: "0456" }))
        .status,
      200,
    );

    assert.equal(
      (
        await request(
          "/admin/profiles/" + id + "/pin",
          { pin: "6391" },
          adminToken,
        )
      ).status,
      200,
    );
    assert.equal((await request(route, undefined, token)).status, 401);
    const updated = await request(route + "/login", { pin: "6391" });
    const current = (await updated.json()).token;
    assert.ok(current);
    assert.equal(
      (await request(route + "/garden", { chapter: 0, slot: 2 }, current))
        .status,
      200,
    );
    assert.equal(
      (
        await request(
          "/admin/profiles/" + id + "/reset",
          { confirm: true },
          adminToken,
        )
      ).status,
      200,
    );
    assert.equal(
      (await request(route + "/garden", undefined, current)).status,
      401,
    );
    const summary = await readSummary();
    assert.equal(summary.stars, 0);
    assert.equal(summary.letterCount, 3);
    assert.equal(summary.latestLetter, "d");
    const afterReset = (
      await (await request(route + "/login", { pin: "6391" })).json()
    ).token;
    assert.deepEqual(
      await (await request(route + "/garden", undefined, afterReset)).json(),
      [],
    );
    assert.equal(
      (await (await request(route, undefined, afterReset)).json()).stars,
      0,
    );
  } finally {
    server.close();
    await once(server, "close");
    store.close();
  }
});
