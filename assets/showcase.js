/* Homepage screen switcher: swaps the large capture without reloading. Captions come from each button's data-alt. */
(function () {
  "use strict";
  var img = document.getElementById("showcase-img");
  if (!img) return;
  var buttons = document.querySelectorAll("[data-shot]");
  // Captures sit beside the first one, so translated pages can point at captures in their own language.
  var base = img.getAttribute("src").replace(/[^/]*$/, "");
  Array.prototype.forEach.call(buttons, function (b) {
    var pre = new Image(); pre.src = base + b.dataset.shot + ".webp";
    b.addEventListener("click", function () {
      Array.prototype.forEach.call(buttons, function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      img.src = base + b.dataset.shot + ".webp";
      img.alt = b.dataset.alt || "";
    });
  });
})();
