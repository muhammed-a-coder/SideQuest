/* Side Quest: the page.

   Reads the wall, shows the day's quest, and turns a chosen photo into a
   stored proof. No framework: three views, one render function, one delegated
   click handler, and a promise for the photo shrink. */

(function () {
  "use strict";

  const L = window.SideQuestLogic;
  const S = window.SideQuestStore;
  const Photo = window.SideQuestPhoto;

  const storage = S.defaultStorage();
  let state = S.load(storage);
  let view = "today";
  let pending = null; // the shrunken photo waiting to be saved
  let busy = false;

  const $ = function (id) {
    return document.getElementById(id);
  };

  function esc(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function kb(bytes) {
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  let toastTimer = null;
  function toast(message) {
    const node = $("toast");
    node.textContent = message;
    node.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      node.hidden = true;
    }, 3200);
  }

  /* Every save goes through here, because a photo wall can genuinely fill
     localStorage and the failure has to be visible, not silent. */
  function commit(next) {
    const saved = S.save(storage, next);
    if (!saved.ok) {
      toast(saved.reason);
      return false;
    }
    state = next;
    render();
    return true;
  }

  /* ---------- views ---------- */

  function render() {
    const today = L.dayKey(new Date());
    const quest = L.questForDay(today);
    const proof = L.proofFor(state, today);
    const counts = L.stats(state, new Date());

    $("tabs").innerHTML = [
      { id: "today", label: "Today", badge: proof ? "✓" : "!" },
      { id: "wall", label: "The wall", badge: String(counts.proofs) },
      { id: "me", label: "Me", badge: "" }
    ]
      .map(function (tab) {
        return (
          '<button class="tab' + (view === tab.id ? " is-on" : "") + '" data-act="view" data-id="' + tab.id + '">' +
          tab.label + (tab.badge ? '<span class="badge">' + tab.badge + "</span>" : "") + "</button>"
        );
      })
      .join("");

    $("today-view").hidden = view !== "today";
    $("wall-view").hidden = view !== "wall";
    $("me-view").hidden = view !== "me";

    if (view === "today") renderToday(today, quest, proof, counts);
    if (view === "wall") renderWall(today, counts);
    if (view === "me") renderMe(counts);
  }

  function renderToday(today, quest, proof, counts) {
    $("today-date").textContent = L.formatDay(today).toUpperCase() + " · " + state.group.toUpperCase();
    $("streak").textContent = counts.streak ? counts.streak + (counts.streak === 1 ? " day in a row" : " days in a row") : "no streak yet";
    $("quest-card").innerHTML =
      '<div class="quest-emoji">' + quest.emoji + "</div>" +
      '<p class="quest-tag">' + esc(quest.tag) + "</p>" +
      '<h2 class="quest-text">' + esc(quest.text) + "</h2>" +
      '<p class="quest-note">Same quest for everyone in ' + esc(state.group) + " today. It comes from the date, so nobody has to sync anything.</p>";

    if (proof) {
      $("proof-area").innerHTML =
        '<div class="polaroid">' +
        (proof.photo
          ? '<img src="' + proof.photo + '" alt="Your proof for today" />'
          : '<div class="lost">Photo dropped to save space</div>') +
        '<p class="caption">' + (proof.caption ? esc(proof.caption) : "<span class='dim'>No caption</span>") + "</p>" +
        "</div>" +
        '<div class="actions">' +
        '<button class="btn primary" data-act="pick">Replace the photo</button>' +
        '<button class="btn ghost" data-act="delete">Delete</button>' +
        "</div>";
    } else {
      $("proof-area").innerHTML =
        '<div class="empty-proof">' +
        '<p class="big">📸</p>' +
        "<p>No proof yet today. A photo, a screenshot, whatever shows you did it.</p>" +
        '<button class="btn primary wide" data-act="pick"' + (busy ? " disabled" : "") + ">" + (busy ? "Shrinking the photo…" : "Add your proof") + "</button>" +
        '<p class="fine">The photo is shrunk on this device and kept in this browser. It is never uploaded anywhere.</p>' +
        "</div>";
    }
  }

  function renderWall(today, counts) {
    const rows = L.history(state, new Date(), 7);
    $("wall-line").textContent =
      counts.proofs + " proofs · " + counts.photos + " photos kept · streak " + counts.streak;
    $("wall-grid").innerHTML = rows
      .map(function (row) {
        const proof = row.proof;
        if (proof && proof.photo) {
          return (
            '<figure class="tile' + (row.today ? " is-today" : "") + '">' +
            '<img src="' + proof.photo + '" alt="' + esc(row.label) + '" />' +
            "<figcaption><b>" + esc(row.label) + "</b>" + esc(proof.caption || row.quest.text) + "</figcaption></figure>"
          );
        }
        if (proof) {
          return (
            '<figure class="tile lost-tile' + (row.today ? " is-today" : "") + '">' +
            '<div class="lost">Photo dropped</div>' +
            "<figcaption><b>" + esc(row.label) + "</b>" + esc(proof.caption || row.quest.text) + "</figcaption></figure>"
          );
        }
        return (
          '<figure class="tile none' + (row.today ? " is-today" : "") + '">' +
          '<div class="none-mark">' + row.quest.emoji + "</div>" +
          "<figcaption><b>" + esc(row.label) + "</b>" + (row.today ? "Still open today: " : "Missed: ") + esc(row.quest.text) + "</figcaption></figure>"
        );
      })
      .join("");
  }

  function renderMe(counts) {
    $("you").value = state.you;
    $("group").value = state.group;
    const bytes = state.proofs.reduce(function (total, proof) {
      return total + L.bytesOfDataUrl(proof.photo || "");
    }, 0);
    $("storage-line").textContent =
      counts.proofs + " proofs stored · " + counts.photos + " with a photo · about " + kb(bytes) + " in this browser";
  }

  /* ---------- the photo ---------- */

  function pickPhoto() {
    if (busy) return;
    const input = $("photo-input");
    input.value = "";
    input.click();
  }

  function onPhotoChosen(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    busy = true;
    render();
    toast("Shrinking the photo on this device…");
    Photo.shrink(file)
      .then(function (result) {
        busy = false;
        pending = result;
        openProofSheet(file.name);
      })
      .catch(function (error) {
        busy = false;
        render();
        toast(error.message || "That photo could not be read.");
      });
  }

  function openProofSheet(fileName) {
    const today = L.dayKey(new Date());
    const quest = L.questForDay(today);
    $("sheet-card").innerHTML =
      '<div class="sheet-head"><h2 id="sheet-title">Your proof</h2>' +
      '<button class="x" data-act="close-sheet" aria-label="Close">&times;</button></div>' +
      '<p class="sheet-sub">' + esc(quest.emoji + " " + quest.text) + "</p>" +
      '<div class="polaroid preview"><img src="' + pending.dataUrl + '" alt="The photo you chose" />' +
      '<p class="caption">' + esc(fileName || "photo") + "</p></div>" +
      '<p class="size-note">Kept at ' + pending.width + "×" + pending.height + " · " + kb(pending.bytes) +
      " (JPEG, quality " + pending.quality + ")" +
      (pending.overBudget ? " — that is over the 60 KB target, so it may fill storage faster." : "") + "</p>" +
      '<label class="field"><span>One line about it (optional)</span>' +
      '<input id="caption-input" maxlength="120" placeholder="Borrowed a book I will never read" /></label>' +
      '<div class="actions">' +
      '<button class="btn primary" data-act="save-proof">Save the proof</button>' +
      '<button class="btn ghost" data-act="close-sheet">Cancel</button>' +
      "</div>";
    $("sheet").hidden = false;
  }

  function saveProof() {
    const today = L.dayKey(new Date());
    const quest = L.questForDay(today);
    const caption = $("caption-input").value;
    const result = L.addProof(
      state,
      { day: today, questId: quest.id, caption: caption, photo: pending.dataUrl, by: state.you },
      new Date()
    );
    if (!result.ok) {
      toast(result.reason);
      return;
    }
    if (commit(result.state)) {
      closeSheet();
      pending = null;
      toast("Proof saved. " + L.stats(state, new Date()).streak + " days in a row.");
    }
  }

  function closeSheet() {
    $("sheet").hidden = true;
    $("sheet-card").innerHTML = "";
  }

  /* ---------- files ---------- */

  function exportWall() {
    const blob = new Blob([S.toJSON(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "side-quest-" + L.dayKey(new Date()) + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    toast("Saved the wall as a file. Send it to a friend and they can merge it.");
  }

  function openImport() {
    $("sheet-card").innerHTML =
      '<div class="sheet-head"><h2 id="sheet-title">Merge a friend\'s wall</h2>' +
      '<button class="x" data-act="close-sheet" aria-label="Close">&times;</button></div>' +
      '<p class="sheet-note">Their proofs are added to yours. Nobody\'s name or photo is overwritten, and your own name stays as it is.</p>' +
      '<label class="field"><span>Their file</span><input id="import-file" type="file" accept="application/json,.json" /></label>' +
      '<label class="field"><span>Or paste it</span><textarea id="import-text" rows="5" placeholder=\'{"version":1, ...}\'></textarea></label>' +
      '<button class="btn primary wide" data-act="do-import">Merge it in</button>';
    $("sheet").hidden = false;
    const file = $("import-file");
    file.addEventListener("change", function () {
      const chosen = file.files && file.files[0];
      if (!chosen) return;
      const reader = new FileReader();
      reader.onload = function () {
        $("import-text").value = String(reader.result);
      };
      reader.readAsText(chosen);
    });
  }

  /* ---------- events ---------- */

  function onClick(event) {
    const node = event.target.closest ? event.target.closest("[data-act]") : null;
    if (!node) return;
    const act = node.getAttribute("data-act");
    const id = node.getAttribute("data-id") || "";

    if (act === "view") {
      view = id;
      render();
      return;
    }
    if (act === "pick") {
      pickPhoto();
      return;
    }
    if (act === "delete") {
      if (!window.confirm("Delete today's proof?")) return;
      const result = L.removeProof(state, L.dayKey(new Date()));
      if (result.ok && commit(result.state)) toast("Deleted.");
      return;
    }
    if (act === "save-proof") {
      saveProof();
      return;
    }
    if (act === "close-sheet") {
      closeSheet();
      return;
    }
    if (act === "export") {
      exportWall();
      return;
    }
    if (act === "import") {
      openImport();
      return;
    }
    if (act === "do-import") {
      const result = S.fromJSON($("import-text").value);
      if (!result.ok) {
        toast(result.reason);
        return;
      }
      const merged = L.mergeStates(state, result.state);
      const added = merged.proofs.length - state.proofs.length;
      if (commit(merged)) {
        closeSheet();
        toast(added ? "Merged " + added + " proofs." : "Nothing new in that file.");
      }
      return;
    }
    if (act === "reset") {
      if (!window.confirm("Delete every proof and start again?")) return;
      state = S.reset(storage);
      render();
      toast("Clean slate.");
    }
  }

  function onInput(event) {
    const target = event.target;
    if (!target || !target.id) return;
    if (target.id === "you") {
      state = Object.assign({}, state, { you: target.value.slice(0, 24) || "You" });
      S.save(storage, state);
    }
    if (target.id === "group") {
      state = Object.assign({}, state, { group: target.value.slice(0, 24) || "The group" });
      S.save(storage, state);
    }
  }

  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeSheet();
  });
  $("photo-input").addEventListener("change", onPhotoChosen);
  $("sheet").addEventListener("click", function (event) {
    if (event.target === $("sheet")) closeSheet();
  });

  render();
})();
