/* Run with `npm test` (Node 18+, nothing to install).

   These cover what would ruin the app: a different quest for two friends on
   the same day, a photo that silently disappears, a wall that fills up without
   saying so, and a streak that counts days that never happened. */

const test = require("node:test");
const assert = require("node:assert/strict");

const L = require("../src/logic.js");
const S = require("../src/store.js");

const DAY = "2026-12-17";
const PHOTO = "data:image/jpeg;base64," + "A".repeat(4000);

function blank() {
  return { version: 1, you: "Muhammed", group: "The Flat", proofs: [] };
}

function withProof(day, photo) {
  return L.addProof(blank(), { day: day, questId: L.questForDay(day).id, caption: "did it", photo: photo || PHOTO }).state;
}

test("every quest is well formed", () => {
  const ids = {};
  L.QUESTS.forEach(function (quest) {
    assert.ok(quest.id && !ids[quest.id], "unique id: " + quest.id);
    ids[quest.id] = true;
    assert.ok(quest.text.length > 20, "text: " + quest.id);
    assert.ok(quest.emoji && quest.tag, "emoji and tag: " + quest.id);
  });
});

test("the same date gives the same quest, in any order and any timezone", () => {
  const first = L.questForDay(DAY);
  for (let i = 0; i < 20; i++) {
    assert.equal(L.questForDay(DAY).id, first.id);
  }
  assert.equal(L.questForDay("2026-12-17"), L.questForDay("2026-12-17"));
});

test("no two days in a row share a quest", () => {
  let day = "2026-01-01";
  let previous = L.questForDay(day).id;
  for (let i = 0; i < 200; i++) {
    day = L.addDays(day, 1);
    const current = L.questForDay(day).id;
    assert.notEqual(current, previous, "repeat on " + day);
    previous = current;
  }
});

test("the quests are actually varied across a month", () => {
  const seen = {};
  let day = "2026-03-01";
  for (let i = 0; i < 30; i++) {
    seen[L.questForDay(day).id] = true;
    day = L.addDays(day, 1);
  }
  assert.ok(Object.keys(seen).length >= 12, "distinct quests: " + Object.keys(seen).length);
});

test("dates cross months and years without slipping", () => {
  assert.equal(L.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(L.addDays("2027-03-01", -1), "2027-02-28");
  assert.equal(L.addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(L.daysBetween("2026-12-30", "2027-01-02"), 3);
  assert.equal(L.formatDay("2026-12-17"), "Thu 17 Dec");
});

test("a proof needs a photo, and one proof per day", () => {
  const refused = L.addProof(blank(), { day: DAY, questId: "q-dog", caption: "no photo" });
  assert.equal(refused.ok, false);

  const first = L.addProof(blank(), { day: DAY, questId: "q-dog", caption: "first", photo: PHOTO });
  assert.equal(first.ok, true, first.reason);
  assert.equal(first.state.proofs.length, 1);
  assert.equal(first.state.proofs[0].caption, "first");

  const second = L.addProof(first.state, { day: DAY, questId: "q-dog", caption: "second", photo: PHOTO });
  assert.equal(second.state.proofs.length, 1, "replaced, not added");
  assert.equal(second.state.proofs[0].caption, "second");
});

test("captions are trimmed and kept short", () => {
  const long = L.addProof(blank(), { day: DAY, questId: "q-dog", caption: "  " + "x".repeat(200) + "  ", photo: PHOTO });
  assert.equal(long.state.proofs[0].caption.length, 120);
});

test("a proof can be deleted, and deleting nothing says so", () => {
  const state = withProof(DAY);
  const removed = L.removeProof(state, DAY);
  assert.equal(removed.ok, true);
  assert.deepEqual(removed.state.proofs, []);
  assert.equal(L.removeProof(removed.state, DAY).ok, false);
});

test("only the newest twelve proofs keep their photo, and the rest say so", () => {
  let state = blank();
  let day = "2026-11-01";
  for (let i = 0; i < 15; i++) {
    state = L.addProof(state, { day: day, questId: L.questForDay(day).id, caption: "day " + i, photo: PHOTO }).state;
    day = L.addDays(day, 1);
  }
  const withPhoto = state.proofs.filter(function (proof) {
    return !!proof.photo;
  });
  const dropped = state.proofs.filter(function (proof) {
    return proof.dropped;
  });
  assert.equal(state.proofs.length, 15, "every day is still recorded");
  assert.equal(withPhoto.length, L.PHOTO.keep);
  assert.equal(dropped.length, 15 - L.PHOTO.keep);
  assert.equal(dropped[0].day, "2026-11-01", "the oldest photo went first");
  assert.ok(dropped[0].caption, "the caption survived the photo");
});

test("merging a friend's wall adds their proofs and keeps my name", () => {
  const mine = withProof(DAY);
  const theirs = L.addProof(blank(), { day: "2026-12-16", questId: L.questForDay("2026-12-16").id, caption: "theirs", photo: PHOTO }).state;
  theirs.you = "Youssef";

  const merged = L.mergeStates(mine, theirs);
  assert.equal(merged.proofs.length, 2);
  assert.equal(merged.you, "Muhammed", "my name is untouched");

  const again = L.mergeStates(merged, theirs);
  assert.equal(again.proofs.length, 2, "merging twice does not duplicate");
});

test("the streak counts today or yesterday, and breaks on a gap", () => {
  let state = withProof(DAY);
  assert.equal(L.streak(state, new Date(2026, 11, 17, 9, 0, 0)), 1);

  state = L.addProof(state, { day: L.addDays(DAY, -1), questId: L.questForDay(L.addDays(DAY, -1)).id, caption: "", photo: PHOTO }).state;
  state = L.addProof(state, { day: L.addDays(DAY, -2), questId: L.questForDay(L.addDays(DAY, -2)).id, caption: "", photo: PHOTO }).state;
  assert.equal(L.streak(state, new Date(2026, 11, 17, 9, 0, 0)), 3);

  const missedToday = L.streak(state, new Date(2026, 11, 18, 9, 0, 0));
  assert.equal(missedToday, 3, "yesterday still counts until the day ends");

  const broken = L.streak(state, new Date(2026, 11, 20, 9, 0, 0));
  assert.equal(broken, 0);
});

test("the wall shows the last seven days with today first", () => {
  const state = withProof(DAY);
  const rows = L.history(state, new Date(2026, 11, 17, 9, 0, 0), 7);
  assert.equal(rows.length, 7);
  assert.equal(rows[0].day, DAY);
  assert.equal(rows[0].today, true);
  assert.ok(rows[0].proof, "today has a proof");
  assert.equal(rows[1].proof, null);
  assert.ok(rows[1].quest.text, "a missed day still knows its quest");
});

test("the photo ladder gets smaller and cheaper, and stays inside its limits", () => {
  const attempts = L.photoAttempts();
  assert.ok(attempts.length >= 4);
  assert.deepEqual(attempts[0], { side: L.PHOTO.maxSide, quality: L.PHOTO.startQuality });

  attempts.forEach(function (attempt) {
    assert.ok(attempt.side <= L.PHOTO.maxSide && attempt.side >= L.PHOTO.minSide);
    assert.ok(attempt.quality <= L.PHOTO.startQuality && attempt.quality >= L.PHOTO.minQuality);
  });
  for (let i = 1; i < attempts.length; i++) {
    const before = attempts[i - 1];
    const now = attempts[i];
    assert.ok(now.side < before.side || now.quality < before.quality, "each attempt is smaller or cheaper");
  }
});

test("the size of a stored photo is worked out from the data URL", () => {
  assert.equal(L.bytesOfDataUrl(""), 0);
  assert.equal(L.bytesOfDataUrl("data:image/jpeg;base64,AAAA"), 3);
  assert.equal(L.bytesOfDataUrl(PHOTO), 3000);
});

test("the store keeps the wall and refuses a file that is not one", () => {
  const storage = S.memoryStorage();
  const first = S.load(storage);
  assert.equal(first.proofs.length, 0);

  const state = withProof(DAY);
  assert.equal(S.save(storage, state).ok, true);
  const second = S.load(storage);
  assert.equal(second.proofs.length, 1);

  assert.equal(S.fromJSON("nope").ok, false);
  assert.equal(S.fromJSON('{"version":1,"you":"a","group":"b","proofs":[{"id":"x","day":"2026-01-01","questId":"q","photo":"http://example.com/a.jpg"}]}').ok, false);
  assert.equal(S.fromJSON(S.toJSON(state)).ok, true);
});

test("a full browser is reported instead of losing the photo", () => {
  const full = {
    getItem: function () {
      return null;
    },
    setItem: function () {
      throw new Error("QuotaExceededError");
    },
    removeItem: function () {}
  };
  const result = S.save(full, withProof(DAY));
  assert.equal(result.ok, false);
  assert.match(result.reason, /will not store any more photos/);
});

test("a broken save is kept and the app still opens", () => {
  const storage = S.memoryStorage();
  storage.setItem(S.KEY, "{ broken");
  const state = S.load(storage);
  assert.equal(state.proofs.length, 0);
  assert.equal(storage.getItem(S.KEY + ".unreadable"), "{ broken");
});
