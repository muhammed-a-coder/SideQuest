/* Side Quest: turning a phone photo into something a browser can keep.

   There is no server here, so the photo never leaves the device: it is drawn
   onto a canvas, re-encoded as JPEG at falling quality and size until it fits
   the budget in logic.js, and only then stored in localStorage as a data URL.

   Everything that touches a canvas or a file lives here; the policy it follows
   (which sizes and qualities to try, how big is too big) lives in logic.js and
   is tested there. */

(function (global) {
  "use strict";

  const L = global.SideQuestLogic;

  function readImage(file) {
    return new Promise(function (resolve, reject) {
      function viaElement() {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = function () {
          URL.revokeObjectURL(url);
          resolve(image);
        };
        image.onerror = function () {
          URL.revokeObjectURL(url);
          reject(new Error("That file is not an image this browser can read."));
        };
        image.src = url;
      }
      if (typeof createImageBitmap === "function") {
        createImageBitmap(file).then(resolve).catch(viaElement);
      } else {
        viaElement();
      }
    });
  }

  /* Returns {dataUrl, bytes, width, height, quality, overBudget}. The last
     attempt wins if nothing fits the budget, and the page says so. */
  function shrink(file) {
    return readImage(file).then(function (source) {
      const width = source.width || source.naturalWidth;
      const height = source.height || source.naturalHeight;
      if (!width || !height) throw new Error("That image has no size.");

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      let best = null;

      L.photoAttempts().forEach(function (attempt) {
        if (best && best.bytes <= L.PHOTO.budgetBytes) return;
        const scale = Math.min(1, attempt.side / Math.max(width, height));
        const targetWidth = Math.max(1, Math.round(width * scale));
        const targetHeight = Math.max(1, Math.round(height * scale));
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        /* JPEG has no transparency, so a PNG with an alpha channel would come
           out with black corners without this. */
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, targetWidth, targetHeight);
        context.drawImage(source, 0, 0, targetWidth, targetHeight);
        const dataUrl = canvas.toDataURL("image/jpeg", attempt.quality);
        best = {
          dataUrl: dataUrl,
          bytes: L.bytesOfDataUrl(dataUrl),
          width: targetWidth,
          height: targetHeight,
          quality: attempt.quality,
          overBudget: false
        };
      });

      best.overBudget = best.bytes > L.PHOTO.budgetBytes;
      if (source.close) source.close();
      return best;
    });
  }

  const api = { shrink: shrink, readImage: readImage };

  global.SideQuestPhoto = api;
})(typeof window !== "undefined" ? window : globalThis);
