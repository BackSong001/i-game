import "server-only";
import { and, eq, gt, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { rooms } from "@/db/schema";
import { GameError, joinGame, newGame, nickname, play, roomView, type Move, type RoomView } from "./state";

const DAY = 86_400_000;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const deviceCookie = "ig_device";
const codePattern = /^[A-HJ-NP-Z2-9]{8}$/;
const moves: readonly string[] = ["start", "draw", "next", "pass", "end"];

function randomCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (v) => alphabet[v % alphabet.length]).join("");
}

function identity(request: Request) {
  const existing = request.headers.get("cookie")?.match(/(?:^|;\s*)ig_device=([0-9a-f-]{36})(?:;|$)/)?.[1];
  const secret = existing ?? crypto.randomUUID();
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return { secret, cookie: `${deviceCookie}=${secret}; Path=/; HttpOnly; SameSite=Lax; Max-Age=172800${secure}` };
}

async function memberKey(code: string, secret: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code + secret));
  return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
}

async function body(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") throw new GameError(403, "게임 화면에서 다시 시도해 주세요.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") throw new GameError(415, "요청 형식을 확인해 주세요.");
  if (Number(request.headers.get("content-length")) > 2048) throw new GameError(413, "입력한 내용이 너무 길어요.");
  const raw = await request.text();
  if (raw.length > 2048) throw new GameError(413, "입력한 내용이 너무 길어요.");
  try {
    const value = JSON.parse(raw);
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch { /* Invalid inputs share the same response. */ }
  throw new GameError(400, "입력한 내용을 다시 확인해 주세요.");
}

async function respond(request: Request, handle: (secret: string) => Promise<RoomView>, status = 200) {
  const { secret, cookie } = identity(request);
  const headers = new Headers({ "cache-control": "private, no-store" });
  headers.set("set-cookie", cookie);
  try {
    return Response.json(await handle(secret), { status, headers });
  } catch (error) {
    if (!(error instanceof GameError)) console.error("Room request failed", error);
    return Response.json({ error: error instanceof GameError ? error.message : "방에 연결하지 못했어요. 잠시 후 다시 시도해 주세요." },
      { status: error instanceof GameError ? error.status : 503, headers });
  }
}

export function createRoom(request: Request) {
  return respond(request, async (secret) => {
    const name = nickname((await body(request)).name);
    const db = getDb();
    const now = Date.now();
    await db.delete(rooms).where(lt(rooms.expiresAt, now));
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = randomCode();
      const key = await memberKey(code, secret);
      const game = newGame(key, name);
      const saved = await db.insert(rooms).values({ code, game, revision: 0, expiresAt: now + DAY })
        .onConflictDoNothing().returning({ code: rooms.code });
      if (saved.length) return roomView(code, 0, game, key);
    }
    throw new GameError(503, "방을 만들지 못했어요. 다시 시도해 주세요.");
  }, 201);
}

export function roomRequest(request: Request, code: string) {
  return respond(request, async (secret) => {
    if (!codePattern.test(code)) throw new GameError(404, "방을 찾을 수 없어요. 초대 코드를 확인해 주세요.");
    const db = getDb();
    const key = await memberKey(code, secret);
    const input = request.method === "GET" ? null : await body(request);
    const active = () => and(eq(rooms.code, code), gt(rooms.expiresAt, Date.now()));
    for (let attempt = 0; attempt < 5; attempt++) {
      const row = await db.select().from(rooms).where(active()).get();
      if (!row) throw new GameError(404, "방이 만료되었거나 코드가 달라요. 초대 링크를 확인해 주세요.");
      const { revision, game } = row;
      if (!input) return roomView(code, revision, game, key);
      let updated;
      if (input.action === "join") {
        updated = joinGame(game, key, nickname(input.name));
        if (updated === game) return roomView(code, revision, game, key);
      } else {
        if (typeof input.action !== "string" || !moves.includes(input.action) || !Number.isSafeInteger(input.revision)) {
          throw new GameError(400, "게임 화면에서 다시 시도해 주세요.");
        }
        if (input.revision !== revision) throw new GameError(409, "방이 업데이트됐어요. 현재 차례를 확인해 주세요.");
        updated = play(game, key, input.action as Move);
      }
      // A join and a card action can race across Workers. Only one may replace this revision.
      const saved = await db.update(rooms).set({ game: updated, revision: revision + 1, expiresAt: Date.now() + DAY })
        .where(and(active(), eq(rooms.revision, revision))).returning({ revision: rooms.revision });
      if (saved.length) return roomView(code, revision + 1, updated, key);
    }
    throw new GameError(409, "여러 명이 동시에 접속했어요. 다시 눌러 주세요.");
  });
}
