/* Fur Good colour theme: light (default), dark, or match the device. One key, shared by every page.
   Load as the first script in <head> so the theme is set before first paint. No cookies; localStorage only. */
(function () {
  var K = "fg_theme", d = document.documentElement, mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  function pref() { try { var v = localStorage.getItem(K); return v === "dark" || v === "auto" ? v : "light"; } catch (e) { return "light"; } }
  function resolve(p) { return p === "auto" ? (mq && mq.matches ? "dark" : "light") : p; }
  function apply() { var t = resolve(pref()); d.setAttribute("data-theme", t); d.style.colorScheme = t; var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === "dark" ? "#14152e" : "#1f2350"; }
  function sync() { var s = document.getElementById("fgtheme"); if (s) s.value = pref(); }
  apply();
  if (mq) (mq.addEventListener ? mq.addEventListener("change", apply) : mq.addListener(apply));
  window.addEventListener("storage", function (e) { if (e.key === K) { apply(); sync(); } });
  var css = document.createElement("style");
  css.textContent = ".fgtheme{margin-left:12px;font:inherit;font-size:13px;min-height:32px;border-radius:8px;border:1px solid #9aa0c4;background:#fff;color:#1f2350;padding:2px 8px;cursor:pointer;flex:none}html[data-theme=dark] .fgtheme{background:#272a55;color:#ecedf7;border-color:#6a70b0}.fgtheme:focus-visible{outline:3px solid #74c0fc;outline-offset:2px}.fgtheme-float{position:fixed;top:8px;right:8px;z-index:50}";
  (document.head || d).appendChild(css);
  function mount() {
    if (document.getElementById("fgtheme")) return;
    var s = document.createElement("select"); s.id = "fgtheme"; s.className = "fgtheme"; s.setAttribute("aria-label", "Colour theme");
    [["light", "Light"], ["dark", "Dark"], ["auto", "Match my device"]].forEach(function (o) { var e = document.createElement("option"); e.value = o[0]; e.textContent = o[1]; s.appendChild(e); });
    s.value = pref();
    s.addEventListener("change", function () { try { localStorage.setItem(K, s.value); } catch (e) {} apply(); });
    var h = document.querySelector("header"); if (h) h.appendChild(s); else { s.className += " fgtheme-float"; document.body.appendChild(s); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
  window.FGTheme = { get: pref, set: function (v) { try { localStorage.setItem(K, v); } catch (e) {} apply(); sync(); } };
})();
