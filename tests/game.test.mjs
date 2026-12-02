import test from "node:test";
import assert from "node:assert/strict";
import { cards, categories, openers } from "../game/cards.ts";
import { nickname, newGame, joinGame, play, roomView } from "../game/state.ts";

function ready() {
  return joinGame(newGame("a", "하나"), "b", "두리");
}

test("48 unique questions, four balanced categories, easy opener and no repeats until the game ends", () => {
  assert.equal(new Set(cards.map((c) => c.text)).size, 48);
  for (const category of categories) assert.equal(cards.filter((c) => c.category === category).length, 12);
  let game = play(ready(), "a", "start");
  const drawn = new Set();
  for (let i = 0; i < 48; i++) {
    const actor = game.players[game.turn].key;
    game = play(game, actor, "draw");
    const { card } = roomView("test", i, game, actor);
    if (i === 0) assert.ok(openers.includes(card));
    drawn.add(card);
    game = play(game, actor, i % 2 ? "pass" : "next");
  }
  assert.equal(drawn.size, 48);
  assert.equal(game.phase, "finished");
  assert.throws(() => joinGame(game, "c", "세나"));
  assert.throws(() => play(game, "a", "draw"));
});

test("one player cannot start, guest cannot draw out of turn or end; host can skip an absent turn", () => {
  assert.throws(() => play(newGame("a", "하나"), "a", "start"));
  let game = ready();
  assert.throws(() => play(game, "b", "start"));
  game = play(game, "a", "start");
  assert.throws(() => play(game, "b", "draw"));
  assert.throws(() => play(game, "b", "end"));
  assert.throws(() => play(game, "stranger", "pass"));
  game = play(game, "a", "pass");
  assert.equal(game.drawn, 0);
  assert.equal(game.turn, 1);
  game = play(game, "a", "pass");
  assert.equal(game.turn, 0);
  assert.equal(play(game, "a", "end").phase, "finished");
});

test("late joins append, returning players retain their seat, snapshots hide identities and future cards", () => {
  let game = play(play(ready(), "a", "start"), "a", "draw");
  const first = game.deck[0];
  game = joinGame(game, "c", "세나");
  assert.equal(joinGame(game, "b", "두리"), game);
  assert.throws(() => joinGame(game, "d", "두리"));
  const view = roomView("TEST", 7, game, "b");
  assert.deepEqual(view.players, ["하나", "두리", "세나"]);
  assert.equal(view.you, 1);
  assert.equal(view.card, first);
  assert.ok(!("deck" in view));
  const outsider = roomView("TEST", 7, game, "stranger");
  assert.deepEqual(outsider.players, []);
  assert.equal(outsider.card, null);
  game = play(play(game, "a", "next"), "b", "pass");
  assert.equal(game.turn, 2);
});

test("nicknames are normalized and validated on the server", () => {
  assert.equal(nickname("  하늘  "), "하늘");
  for (const bad of [" ", "ㄱ".repeat(17), {}, "가\n나"]) assert.throws(() => nickname(bad));
});
