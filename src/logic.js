/* Side Quest: the rules of the day.

   Pure functions. No DOM, no storage, no camera, so the same code runs in the
   browser and under `npm test`.

   The one idea everything hangs on: the day's quest is derived from the date
   alone. Two friends who open the app on the same day get the same mission
   without a server, an account or a sync, which is what makes a wall of proofs
   worth comparing. */

(function (global) {
  "use strict";

  const QUESTS = [
    { id: "q-dog", emoji: "🐕", text: "Photograph a dog you have never met, with the owner's permission.", tag: "with a stranger" },
    { id: "q-older", emoji: "🕰️", text: "Find something in your home older than you are and photograph it.", tag: "at home" },
    { id: "q-cook", emoji: "🍲", text: "Cook something you have never cooked before. Photograph the plate.", tag: "at home" },
    { id: "q-head", emoji: "🤹", text: "Balance three objects on your head for ten seconds. Prove it.", tag: "5 minutes" },
    { id: "q-wave", emoji: "👋", text: "Get a shopkeeper, guard or stranger to wave at your camera.", tag: "with a stranger" },
    { id: "q-typo", emoji: "🔍", text: "Find a typo in public, on a sign or a menu. Photograph it.", tag: "out of the house" },
    { id: "q-chair", emoji: "🪑", text: "Photograph the ugliest chair within walking distance.", tag: "out of the house" },
    { id: "q-handstand", emoji: "🤸", text: "Do a handstand or a wall-stand. Photograph the evidence.", tag: "5 minutes" },
    { id: "q-letter", emoji: "🧾", text: "Get a receipt with three items that start with the same letter.", tag: "out of the house" },
    { id: "q-weed", emoji: "🌱", text: "Photograph a plant growing somewhere it absolutely should not.", tag: "out of the house" },
    { id: "q-word", emoji: "🗣️", text: "Learn a word in a language you do not speak. Photograph where you learned it.", tag: "5 minutes" },
    { id: "q-up", emoji: "📐", text: "Put your phone on the ground and photograph straight up.", tag: "5 minutes" },
    { id: "q-door", emoji: "🚪", text: "Find a door that leads nowhere. Photograph it.", tag: "out of the house" },
    { id: "q-queue", emoji: "🧍", text: "Photograph the longest queue you can find today.", tag: "out of the house" },
    { id: "q-library", emoji: "📚", text: "Borrow a real book from a real library. Photograph the card.", tag: "out of the house" },
    { id: "q-kind", emoji: "🤝", text: "Do one small kind thing for a stranger. Photograph what is left of it.", tag: "with a stranger" },
    { id: "q-number", emoji: "🔢", text: "Find the same number twice in a row somewhere in the street.", tag: "out of the house" },
    { id: "q-shadow", emoji: "🌗", text: "Find a shadow that looks like an animal. Photograph it.", tag: "5 minutes" },
    { id: "q-newfood", emoji: "🥭", text: "Eat something you have never eaten before. Photograph it first.", tag: "5 minutes" },
    { id: "q-walk", emoji: "👟", text: "Walk a thousand steps somewhere new and photograph where you end up.", tag: "out of the house" },
    { id: "q-kitchen", emoji: "🥄", text: "Find the oldest object in your kitchen. Photograph it.", tag: "at home" },
    { id: "q-reflection", emoji: "🪞", text: "Photograph a reflection that is not a mirror.", tag: "5 minutes" },
    { id: "q-colour", emoji: "🎨", text: "Ask someone their favourite colour, then photograph something that colour.", tag: "with a stranger" },
    { id: "q-tower", emoji: "🏗️", text: "Build a tower of five different objects. Photograph it standing.", tag: "at home" },
    { id: "q-graffiti", emoji: "🖍️", text: "Find something written on a wall that has clearly been there a year.", tag: "out of the house" },
    { id: "q-metre", emoji: "📏", text: "Photograph something that is almost exactly one metre long.", tag: "5 minutes" },
    { id: "q-compliment", emoji: "💬", text: "Send someone a compliment and screenshot their reply.", tag: "5 minutes" },
    { id: "q-face", emoji: "👀", text: "Find a face in an object that is not a face.", tag: "5 minutes" },
    { id: "q-hundred", emoji: "🏠", text: "Find a door number higher than a hundred. Photograph it.", tag: "out of the house" },
    { id: "q-hat", emoji: "🎩", text: "Make a hat out of paper and wear it outside for a photo.", tag: "5 minutes" }
  ];

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  /* How hard a photo is squeezed before it goes into storage. Stated in the
     README: 720 px on the long edge, JPEG, aiming under 60 KB. */
  const PHOTO = {
    maxSide: 720,
    minSide: 420,
    startQuality: 0.75,
    minQuality: 0.4,
    budgetBytes: 60000,
    keep: 12
  };

  /* ---------- dates ---------- */

  function pad(number) {
    return number < 10 ? "0" + number : String(number);
  }

  function dayKey(date) {
    const value = date || new Date();
    return value.getFullYear() + "-" + pad(value.getMonth() + 1) + "-" + pad(value.getDate());
  }

  function parseDay(key) {
    const parts = String(key).split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  function addDays(key, days) {
    const date = parseDay(key);
    date.setDate(date.getDate() + days);
    return dayKey(date);
  }

  function formatDay(key) {
    const date = parseDay(key);
    return DAYS[date.getDay()] + " " + date.getDate() + " " + MONTHS[date.getMonth()];
  }

  function daysBetween(from, to) {
    return Math.round((parseDay(to) - parseDay(from)) / 86400000);
  }

  /* ---------- the quest of the day ---------- */

  /* A small string hash, so the same date always picks the same quest on any
     device, in any timezone, with no server involved. */
  function hash(text) {
    let value = 2166136261;
    for (let i = 0; i < text.length; i++) {
      value ^= text.charCodeAt(i);
      value = Math.imul(value, 16777619);
    }
    return value >>> 0;
  }

  function questForDay(key) {
    const today = hash("quest:" + key) % QUESTS.length;
    const yesterday = hash("quest:" + addDays(key, -1)) % QUESTS.length;
    /* Two days in a row should never be the same mission. */
    const index = today === yesterday ? (today + 1) % QUESTS.length : today;
    return QUESTS[index];
  }

  function questById(id) {
    for (let i = 0; i < QUESTS.length; i++) {
      if (QUESTS[i].id === id) return QUESTS[i];
    }
    return null;
  }

  /* ---------- proofs ---------- */

  function proofFor(state, key) {
    const found = state.proofs.filter(function (proof) {
      return proof.day === key;
    });
    return found.length ? found[found.length - 1] : null;
  }

  function addProof(state, input, now) {
    const day = input.day || dayKey(now);
    const quest = questById(input.questId) || questForDay(day);
    const caption = String(input.caption || "").trim().slice(0, 120);
    const photo = input.photo || null;
    if (!photo) return { ok: false, reason: "A proof needs a photo." };
    const next = JSON.parse(JSON.stringify(state));
    next.proofs = next.proofs.filter(function (proof) {
      return proof.day !== day;
    });
    next.proofs.push({
      id: "proof-" + day,
      day: day,
      questId: quest.id,
      by: input.by || next.you,
      caption: caption,
      photo: photo,
      at: new Date(now || Date.now()).toISOString()
    });
    next.proofs.sort(function (a, b) {
      return a.day < b.day ? -1 : 1;
    });
    return { ok: true, state: trimPhotos(next) };
  }

  function removeProof(state, day) {
    const next = JSON.parse(JSON.stringify(state));
    const before = next.proofs.length;
    next.proofs = next.proofs.filter(function (proof) {
      return proof.day !== day;
    });
    if (next.proofs.length === before) return { ok: false, reason: "There is no proof for that day." };
    return { ok: true, state: next };
  }

  /* Storage is small, so only the newest proofs keep their photo. Older days
     keep the quest and the caption and say plainly that the picture is gone. */
  function trimPhotos(state) {
    const next = JSON.parse(JSON.stringify(state));
    const withPhoto = next.proofs
      .filter(function (proof) {
        return !!proof.photo;
      })
      .sort(function (a, b) {
        return a.day < b.day ? 1 : -1;
      });
    withPhoto.slice(PHOTO.keep).forEach(function (proof) {
      proof.photo = null;
      proof.dropped = true;
    });
    return next;
  }

  /* Handing the wall around: importing a friend's file adds their proofs and
     keeps your own name, so nobody overwrites anybody. */
  function mergeStates(local, incoming) {
    const next = JSON.parse(JSON.stringify(local));
    const seen = {};
    next.proofs.forEach(function (proof) {
      seen[proof.id] = true;
    });
    incoming.proofs.forEach(function (proof) {
      if (seen[proof.id]) return;
      next.proofs.push(proof);
    });
    next.proofs.sort(function (a, b) {
      return a.day < b.day ? -1 : 1;
    });
    return trimPhotos(next);
  }

  /* ---------- the streak ---------- */

  function streak(state, now) {
    const today = dayKey(now);
    let cursor = proofFor(state, today) ? today : addDays(today, -1);
    let count = 0;
    while (proofFor(state, cursor)) {
      count += 1;
      cursor = addDays(cursor, -1);
    }
    return count;
  }

  function history(state, now, limit) {
    const today = dayKey(now);
    const days = limit || 7;
    const out = [];
    for (let i = 0; i < days; i++) {
      const key = addDays(today, -i);
      out.push({
        day: key,
        label: formatDay(key),
        today: i === 0,
        quest: questForDay(key),
        proof: proofFor(state, key)
      });
    }
    return out;
  }

  function stats(state, now) {
    return {
      proofs: state.proofs.length,
      streak: streak(state, now),
      photos: state.proofs.filter(function (proof) {
        return !!proof.photo;
      }).length,
      today: proofFor(state, dayKey(now)) ? "done" : "open"
    };
  }

  /* ---------- the photo ladder ---------- */

  /* The attempts tried in order: full size at falling quality, then smaller.
     Pure, so the policy can be tested without a canvas. */
  function photoAttempts() {
    const attempts = [];
    let side = PHOTO.maxSide;
    while (side >= PHOTO.minSide) {
      let quality = PHOTO.startQuality;
      while (quality >= PHOTO.minQuality - 0.001) {
        attempts.push({ side: side, quality: Math.round(quality * 100) / 100 });
        quality -= 0.15;
      }
      side = Math.round(side * 0.75);
    }
    return attempts;
  }

  /* Base64 is four characters per three bytes, plus the data URL prefix. */
  function bytesOfDataUrl(dataUrl) {
    if (!dataUrl) return 0;
    const comma = dataUrl.indexOf(",");
    const body = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
    return Math.round((body.length * 3) / 4);
  }

  const api = {
    QUESTS: QUESTS,
    PHOTO: PHOTO,
    dayKey: dayKey,
    addDays: addDays,
    formatDay: formatDay,
    daysBetween: daysBetween,
    hash: hash,
    questForDay: questForDay,
    questById: questById,
    proofFor: proofFor,
    addProof: addProof,
    removeProof: removeProof,
    trimPhotos: trimPhotos,
    mergeStates: mergeStates,
    streak: streak,
    history: history,
    stats: stats,
    photoAttempts: photoAttempts,
    bytesOfDataUrl: bytesOfDataUrl
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SideQuestLogic = api;
})(typeof window !== "undefined" ? window : globalThis);
