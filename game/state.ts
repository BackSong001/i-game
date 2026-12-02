import { cards, openers } from "./cards.ts";

export type Phase = "lobby" | "drawing" | "answering" | "finished";
export type Move = "start" | "draw" | "next" | "pass" | "end";

type Player = { key: string; name: string };
export type Game = {
  phase: Phase;
  players: Player[];
  deck: number[];
  drawn: number;
  turn: number;
};

export type RoomView = {
  code: string;
  revision: number;
  phase: Phase;
  you: number;
  players: string[];
  turn: number;
  drawn: number;
  card: number | null;
};

export class GameError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function nickname(input: unknown) {
  const name = typeof input === "string" ? input.normalize("NFC").trim() : "";
  if (!name || [...name].length > 16 || /[\p{Cc}\p{Cf}]/u.test(name)) {
    throw new GameError(400, "닉네임은 1~16자로 입력해 주세요.");
  }
  return name;
}

export function newGame(key: string, name: string): Game {
  const first = openers[Math.floor(Math.random() * openers.length)];
  const deck = cards.map((_, i) => i).filter((i) => i !== first);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  deck.unshift(first);
  return { phase: "lobby", players: [{ key, name }], turn: 0, deck, drawn: 0 };
}

export function joinGame(game: Game, key: string, name: string): Game {
  if (game.players.some((p) => p.key === key)) return game;
  if (game.phase === "finished") throw new GameError(409, "이미 끝난 방이에요. 새 방에서 만나요.");
  if (game.players.some((p) => p.name === name)) throw new GameError(409, "이 방에서 쓰고 있는 닉네임이에요. 다른 이름을 골라 주세요.");
  if (game.players.length >= 64) throw new GameError(409, "이 방의 자리가 모두 찼어요.");
  return { ...game, players: [...game.players, { key, name }] };
}

export function play(game: Game, key: string, move: Move): Game {
  const actor = game.players.findIndex((p) => p.key === key);
  if (actor < 0) throw new GameError(403, "먼저 닉네임으로 입장해 주세요.");
  if ((move === "end" || move === "start") && actor !== 0) throw new GameError(403, "방장만 할 수 있어요.");
  if (game.phase === "finished") throw new GameError(409, "이미 끝난 게임이에요.");
  if (move === "end") return { ...game, phase: "finished" };
  if (move === "start" && game.phase === "lobby") {
    if (game.players.length < 2) throw new GameError(409, "두 명이 모이면 시작할 수 있어요.");
    return { ...game, phase: "drawing" };
  }
  if (actor !== game.turn && !(actor === 0 && move === "pass")) throw new GameError(403, "지금은 다른 사람의 차례예요.");
  if (move === "draw" && game.phase === "drawing") return { ...game, drawn: game.drawn + 1, phase: "answering" };
  if ((move === "next" && game.phase === "answering") || (move === "pass" && game.phase !== "lobby")) {
    return { ...game, phase: game.drawn === game.deck.length ? "finished" : "drawing", turn: (game.turn + 1) % game.players.length };
  }
  throw new GameError(409, "지금은 이 동작을 할 수 없어요.");
}

export function roomView(code: string, revision: number, game: Game, key: string): RoomView {
  const you = game.players.findIndex((p) => p.key === key);
  return {
    code, revision, phase: game.phase, you,
    players: you < 0 ? [] : game.players.map((p) => p.name),
    turn: game.turn, drawn: game.drawn,
    card: you >= 0 && game.phase === "answering" ? game.deck[game.drawn - 1] : null,
  };
}
