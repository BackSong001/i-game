import assert from "node:assert/strict";
import { openers } from "../game/cards.ts";

const base = new URL(process.argv[2] || "http://127.0.0.1:8787");
if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)) throw new Error("Run this integration check against a local game server.");

function browser() {
  let cookie = "";
  return async (path, payload) => {
    const response = await fetch(new URL(path, base), {
      method: payload ? "POST" : "GET",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const issued = response.headers.getSetCookie().find((line) => line.startsWith("ig_device="));
    if (issued) cookie = issued.split(";")[0];
    return { status: response.status, data: await response.json() };
  };
}

const host = browser(), guest = browser(), late = browser();
const created = await host("/api/rooms", { name: "봄" });
assert.equal(created.status, 201, JSON.stringify(created.data));
const path = "/api/rooms/" + created.data.code;
assert.equal((await host(path)).data.you, 0);
assert.equal((await guest(path)).data.you, -1);
assert.equal((await host(path, { action: "start", revision: 0 })).status, 409);
assert.equal((await guest(path, { action: "join", name: "달" })).data.you, 1);
let state = (await host(path, { action: "start", revision: 1 })).data;
assert.equal(state.phase, "drawing");
assert.equal((await guest(path, { action: "draw", revision: state.revision })).status, 403);
const draws = await Promise.all([1, 2].map(() => host(path, { action: "draw", revision: state.revision })));
assert.deepEqual(draws.map((r) => r.status).sort(), [200, 409]);
state = (await guest(path)).data;
assert.ok(openers.includes(state.card));
assert.equal(state.drawn, 1);
assert.equal(state.you, 1);
assert.equal((await host(path)).data.card, state.card);
const original = state.card;
state = (await late(path, { action: "join", name: "별" })).data;
assert.equal(state.you, 2);
assert.equal(state.card, original);
assert.deepEqual(state.players, ["봄", "달", "별"]);
assert.equal((await guest(path, { action: "end", revision: state.revision })).status, 403);
state = (await host(path, { action: "next", revision: state.revision })).data;
assert.equal(state.turn, 1);
state = (await guest(path, { action: "pass", revision: state.revision })).data;
assert.equal(state.turn, 2);
state = (await host(path, { action: "pass", revision: state.revision })).data;
assert.equal(state.turn, 0);
const seen = new Set([original]);
const players = [host, guest, late];
for (let i = 1; i < 48; i++) {
  const actor = players[state.turn];
  const drawn = await actor(path, { action: "draw", revision: state.revision });
  assert.equal(drawn.status, 200);
  seen.add(drawn.data.card);
  state = (await actor(path, { action: "next", revision: drawn.data.revision })).data;
}
assert.equal(seen.size, 48);
assert.equal(state.phase, "finished");
assert.equal((await guest(path)).data.phase, "finished");
assert.equal((await browser()(path, { action: "join", name: "늦은손님" })).status, 409);
console.log("Independent browser sessions, duplicate draw race, turn permissions, late join, skip and 48-card finish passed.");
