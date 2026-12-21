/* Fur Good Moments embed. Add one tag where the widget should appear:
   <script src="https://galbers55.github.io/furgood-moments/embed.js"
           data-name="Biscuit" data-species="dog" data-age="14 months" data-days="52"
           data-photos="3" data-goal="150" data-risk="0.51" data-anniv="0"></script>
   data-risk comes from the rescuer dashboard (rescuer.html). Payments in this build are simulated. */
(function () {
  var s = document.currentScript; if (!s) return;
  var base = s.src.replace(/embed\.js(\?.*)?$/, "");
  var q = new URLSearchParams({ embed: "1" });
  Object.keys(s.dataset).forEach(function (k) { q.set(k, s.dataset[k]); });
  var f = document.createElement("iframe");
  f.src = base + "index.html?" + q.toString(); f.title = "Fur Good Moments";
  f.loading = "lazy"; f.setAttribute("allow", "clipboard-write; web-share");
  f.style.cssText = "width:100%;max-width:420px;border:0;height:640px;display:block;border-radius:16px";
  s.parentNode.insertBefore(f, s);
  addEventListener("message", function (e) { if (e.source === f.contentWindow && e.data && e.data.fgHeight) f.style.height = e.data.fgHeight + "px"; });
})();
