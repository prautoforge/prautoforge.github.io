/* Counts visits and the trial, buy and tool buttons as daily totals: the page's path, the site a visitor came from
   (from a fixed list) and what was clicked. No cookies, nothing stored on the device, nothing about the visitor. */
(function () {
  "use strict";
  // Automated browsers are not visitors: search engine renderers, link previews and our own page checks
  // (23 Dec 2026: 161 of 168 "visits" in a week came with no referrer, mostly these).
  if (navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|bingpreview/i
    .test(navigator.userAgent || "")) return;
  var API = "https://penble-api.duckdns.org/api/site/events";
  var KNOWN = ["google", "bing", "duckduckgo", "yahoo", "ecosia", "brave", "chatgpt", "perplexity", "alternativeto",
    "saashub", "producthunt", "github", "youtube", "instagram", "reddit", "linkedin", "x", "facebook"];
  var HOSTS = [[/(^|\.)google\./, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
    [/(^|\.)yahoo\./, "yahoo"], [/(^|\.)ecosia\.org$/, "ecosia"], [/(^|\.)search\.brave\.com$/, "brave"],
    [/(^|\.)(chatgpt\.com|openai\.com)$/, "chatgpt"], [/(^|\.)perplexity\.ai$/, "perplexity"],
    [/(^|\.)alternativeto\.net$/, "alternativeto"], [/(^|\.)saashub\.com$/, "saashub"],
    [/(^|\.)producthunt\.com$/, "producthunt"], [/(^|\.)github\.(com|io)$/, "github"],
    [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"], [/(^|\.)instagram\.com$/, "instagram"],
    [/(^|\.)reddit\.com$/, "reddit"], [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
    [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "x"], [/(^|\.)facebook\.com$/, "facebook"]];
  function source() {
    var tag = (new URLSearchParams(location.search).get("source") || "").toLowerCase();
    if (KNOWN.indexOf(tag) >= 0) return tag;
    var host = "";
    try { host = new URL(document.referrer).hostname.toLowerCase(); } catch (e) { return "direct"; }
    if (!host) return "direct";
    if (host === location.hostname || host === "prautoforge.github.io") return "site";
    for (var i = 0; i < HOSTS.length; i++) if (HOSTS[i][0].test(host)) return HOSTS[i][1];
    return "other";
  }
  var page = location.pathname.toLowerCase().replace(/index\.html$/, "");
  if (!/^\/[a-z0-9][a-z0-9._\/-]{0,95}$/.test(page) || page.indexOf("..") >= 0) page = "/";
  var from = source();
  function count(event) {
    if (!window.fetch) return;
    fetch(API, {method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", keepalive: true,
      headers: {"Content-Type": "application/json"}, body: JSON.stringify({page: page, source: from, event: event})})
      .catch(function () {});
  }
  count("visit");
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[data-action="trial"], a[data-action="checkout"]');
    if (a) count(a.getAttribute("data-action") === "trial" ? "trial" : "buy");
  }, true);
  document.addEventListener("submit", function (e) {
    if (e.target && e.target.closest && e.target.closest("main")) count("tool");
  }, true);
})();
