# 🗺️ Side Quest

**One absurd mission a day, the same one for the whole group, proved with a photo.**

Everyone in the group opens the app and gets the same small mission: photograph a dog you have never met, balance three objects on your head, find a door that leads nowhere. You do it, you take the photo, and the day ends with a wall of evidence instead of a chat full of claims.

One page. No framework, no build step, no backend, no account, no API key, no upload.

---

## ⚡ Quick Start

```bash
git clone https://github.com/muhammed-a-coder/SideQuest.git
cd SideQuest
python3 -m http.server 8080
```

Open **http://localhost:8080**. Double-clicking `index.html` also works.

```bash
npm test
```

Runs the quest and photo rules with Node's own test runner. Node 18 or newer, nothing to install.

---

## 🧭 What It Does

1. **Deals one quest a day**, picked from thirty absurd but doable missions by a hash of today's date, so it is the same mission for everyone and nobody has to sync anything.
2. **Never repeats a quest two days running**, and shows the day and the group it belongs to at the top of the card.
3. **Takes your proof**: pick a photo or take one with the phone's camera. The file never leaves the device.
4. **Shrinks it before it stores it**: drawn onto a canvas, re-encoded as JPEG at 720 px on the long edge, and retried at lower quality and size until it fits a 60 KB budget. The exact numbers are shown on the confirm sheet before you save.
5. **Adds one line about it** if you want one, then saves it against today's quest.
6. **Keeps a wall**: today and the previous six days as polaroids, with missed days showing the quest you did not do.
7. **Keeps a streak** of consecutive days with a proof, counting yesterday until the day is over.
8. **Merges a friend's wall**: export yours as a JSON file, send it, they import it, and both walls end up with everyone's proofs. Nothing is overwritten and names are kept.
9. **Lets you replace or delete today's proof**, rename yourself and the group, and export or wipe everything.

---

## 🧵 Why the quest comes from the date

The reel said "a random daily side quest for friends with photo evidence", and the word doing the work is *friends*. A quest of your own is a private to-do list. A quest everyone got the same day is a game: the fun is opening the wall at night and comparing how six people read the same instruction.

That has one hard requirement: everyone has to end up with the same quest, and there is no server here. So the quest is not random at runtime, it is derived from the date itself with a small hash. Open the app on the 17th anywhere in the world and you get the same mission as everyone else, offline, with no account, no sync and no backend. "Random" is settled once per day rather than once per person.

---

## 🛠️ Built With

- **Vanilla HTML, CSS and JavaScript** (it has to run on GitHub Pages and open by double-clicking a file, so a build step would only get in the way)
- **Canvas for the photo, not a library** (`drawImage` plus `toDataURL` is the whole pipeline, and a resize library would be bigger than this app)
- **A retry ladder instead of a magic number** (720 px at quality 0.75 down to 420 px at 0.4, stopping at the first attempt under 60 KB, so a huge phone photo and a small screenshot both land in the same budget)
- **`localStorage` for the wall** (no account, no server, and the wall is a few hundred kilobytes rather than a few gigabytes)
- **JSON export and merge on import** (a static app cannot sync, so the group hands the file around instead; merging means the last person to import still sees everyone)
- **`node --test` for the rules** (the date hash, the streak, the photo ladder and the storage trimming are pure functions, so the parts that can go wrong are testable without a browser)

---

## 📷 What happens to your photos

This is the part worth being exact about, because there is no server.

- **Nothing is uploaded.** There is no `fetch`, no analytics, no third-party script. The photo is read with `createImageBitmap`, drawn onto a canvas, and turned into a JPEG data URL inside the page.
- **Every photo is shrunk before it is stored**: 720 px on the long edge at quality 0.75 first, then lower quality, then a smaller size, stopping at the first attempt under **60 KB**. If even the smallest attempt is still over budget, it is saved anyway and the confirm sheet says so.
- **Photos live in `localStorage`**, in one key, as data URLs. That is roughly 5 MB of space in most browsers, which is why the next rule exists.
- **Only the newest 12 proofs keep their photo.** Older days keep the quest, the caption and the date, and the wall says "photo dropped" instead of pretending. This is deliberate: dropping the oldest pictures is better than the browser refusing to save anything new.
- **If the browser refuses the write anyway**, the app says so in a toast and tells you to export and delete something. It never silently loses a proof.
- **Export includes the photos** as base64, so a full wall is a few hundred kilobytes of JSON, not a few kilobytes. That is the price of sending the wall to a friend.
- **Clearing site data deletes the wall.** There is no copy anywhere else unless you exported one.
- **HEIC files from an iPhone** may not decode in every browser. When that happens the app says the photo could not be read rather than storing a broken image; screenshotting or picking a JPEG always works.

---

## 📝 Notes

- **Thirty quests, hand-written**, in `QUESTS` in `src/logic.js`. Adding one is a single object: an emoji, a sentence and a tag.
- **One proof per day.** Taking another photo replaces it; there is no pile of attempts.
- **The group does not sync.** Two phones are two walls until one exports and the other imports. That is the honest shape of a static app, and the merge exists to make it bearable.
- **The streak is per device**, because the wall is per device.
- **The quest is the same everywhere**, though, because it comes from the date rather than from the phone.
- **No camera permission is requested until you tap.** The file picker offers the camera or the gallery, so a screenshot counts as evidence too.
- **Opening the file directly works**, but a browser that blocks storage on `file://` (Safari does) will run the app and forget it on reload. Use the local server if you want it to stick.
- **No analytics, no tracking, no network requests after the page loads.**

---

## 📄 License

MIT License with Attribution. Reuse is fine, but you must give visible credit to [muhammed-a-coder](https://github.com/muhammed-a-coder). See [LICENSE](LICENSE).

---

**Author:** [Muhammed Azzouz Ali](https://github.com/muhammed-a-coder)
