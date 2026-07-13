/* Store — single source of truth backed by localStorage.
   NOTE: The password gate is light, client-side protection only. Anyone who can
   read the page source can bypass it. Do not store anything truly sensitive. */

window.Store = (function () {
  var KEY = "fx_portfolio_data_v1";
  var state = null;
  var listeners = [];

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* tiny non-crypto hash (works in file:// and https alike) */
  function hash(str) {
    var h = 5381, i = str.length;
    while (i) { h = (h * 33) ^ str.charCodeAt(--i); }
    return (h >>> 0).toString(16);
  }

  function ensurePassword(data) {
    if (!data.settings.passwordHash && data.settings.passwordPlain) {
      data.settings.passwordHash = hash(data.settings.passwordPlain);
      delete data.settings.passwordPlain;
    }
    return data;
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw) {
      try { state = ensurePassword(JSON.parse(raw)); return; } catch (e) {}
    }
    state = ensurePassword(clone(window.DEFAULT_DATA));
    save();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.warn("Could not save (storage full or blocked):", e); }
    listeners.forEach(function (fn) { try { fn(state); } catch (e) {} });
  }

  function get() { return state; }
  function subscribe(fn) { listeners.push(fn); }

  function checkPassword(pw) { return hash(pw) === state.settings.passwordHash; }
  function setPassword(pw) { state.settings.passwordHash = hash(pw); save(); }

  function resetToDefault() {
    state = ensurePassword(clone(window.DEFAULT_DATA));
    save();
  }

  function exportJSON() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = "portfolio-data.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }

  function importJSON(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data.profile || !data.projects) throw new Error("Not a portfolio file");
        state = ensurePassword(data); save(); cb(true);
      } catch (e) { cb(false, e.message); }
    };
    reader.readAsText(file);
  }

  /* Resize an uploaded image via canvas, return a data URL (keeps localStorage small) */
  function fileToImage(file, maxW, quality, cb) {
    maxW = maxW || 1400; quality = quality || 0.82;
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, maxW / img.width);
        var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        var canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        var mime = file.type === "image/png" ? "image/png" : "image/jpeg";
        try { cb(canvas.toDataURL(mime, quality)); }
        catch (e) { cb(reader.result); } // fallback: original
      };
      img.onerror = function () { cb(reader.result); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function uid(prefix) { return (prefix || "id") + "-" + Math.random().toString(36).slice(2, 8); }

  load();

  return {
    get: get, save: save, subscribe: subscribe,
    checkPassword: checkPassword, setPassword: setPassword,
    resetToDefault: resetToDefault, exportJSON: exportJSON, importJSON: importJSON,
    fileToImage: fileToImage, uid: uid, clone: clone
  };
})();
