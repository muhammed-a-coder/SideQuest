/* Side Quest: where the wall lives.

   One key in localStorage, a JSON file in and out so a group can hand its wall
   around, and a merge on import so nobody's proofs are overwritten.

   Nothing here touches the DOM, so `npm test` can run it against a fake
   storage object. */

(function (global) {
  "use strict";

  const L = typeof require === "function" && typeof window === "undefined"
    ? require("./logic.js")
    : global.SideQuestLogic;

  const KEY = "sidequest.v1";
  const VERSION = 1;

  function memoryStorage() {
    const data = {};
    return {
      getItem: function (key) {
        return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
      },
      setItem: function (key, value) {
        data[key] = String(value);
      },
      removeItem: function (key) {
        delete data[key];
      }
    };
  }

  /* localStorage throws in some private modes and can be full. A photo wall can
     genuinely fill it, so the save path reports failure instead of pretending. */
  function defaultStorage() {
    try {
      const store = global.localStorage;
      store.setItem(KEY + ".probe", "1");
      store.removeItem(KEY + ".probe");
      return store;
    } catch (error) {
      return memoryStorage();
    }
  }

  function seed() {
    return {
      version: VERSION,
      you: "Muhammed",
      group: "The Flat",
      proofs: []
    };
  }

  function isState(value) {
    if (!value || typeof value !== "object") return false;
    if (value.version !== VERSION) return false;
    if (typeof value.you !== "string" || typeof value.group !== "string") return false;
    if (!Array.isArray(value.proofs)) return false;
    for (let i = 0; i < value.proofs.length; i++) {
      const proof = value.proofs[i];
      if (!proof.id || !proof.day || !proof.questId) return false;
      if (proof.photo && String(proof.photo).slice(0, 11) !== "data:image/") return false;
    }
    return true;
  }

  /* Returns {ok, state, reason}. The one case that matters: the browser refused
     the write because the wall is full, which the page has to say out loud. */
  function save(storage, state) {
    try {
      storage.setItem(KEY, JSON.stringify(state));
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: "This browser will not store any more photos. Export the wall, then delete an old proof." };
    }
  }

  function load(storage) {
    const raw = storage.getItem(KEY);
    if (!raw) {
      const fresh = seed();
      save(storage, fresh);
      return fresh;
    }
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      parsed = null;
    }
    if (!isState(parsed)) {
      storage.setItem(KEY + ".unreadable", raw);
      const fresh = seed();
      save(storage, fresh);
      return fresh;
    }
    return parsed;
  }

  function reset(storage) {
    const fresh = seed();
    save(storage, fresh);
    return fresh;
  }

  function toJSON(state) {
    return JSON.stringify(state, null, 2);
  }

  function fromJSON(text) {
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      return { ok: false, reason: "That is not a JSON file." };
    }
    if (!isState(parsed)) {
      return { ok: false, reason: "That file is not a Side Quest wall (or it is from a newer version)." };
    }
    return { ok: true, state: parsed };
  }

  const api = {
    KEY: KEY,
    VERSION: VERSION,
    memoryStorage: memoryStorage,
    defaultStorage: defaultStorage,
    seed: seed,
    isState: isState,
    save: save,
    load: load,
    reset: reset,
    toJSON: toJSON,
    fromJSON: fromJSON
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SideQuestStore = api;
})(typeof window !== "undefined" ? window : globalThis);
