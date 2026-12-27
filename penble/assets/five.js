/* "How well do you know me?": five picks someone shared from Penble. The picks go to Penble's server to be scored;
   no name, account or sign-up goes with them. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var api = "https://penble-api.duckdns.org/api/five-link/";
  var code = new URLSearchParams(location.search).get("c") || "";
  var name = "", asked = [], mine = [], busy = false, key = "penble-five-" + code;
  function show(id) { ["loading", "start", "gone", "trouble", "game", "end"].forEach(function (x) { $(x).hidden = x !== id; }); }
  function kept() { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function keep(value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private browsing */ } }
  function get(path, body) {
    return fetch(api + encodeURIComponent(code) + path, {
      method: body ? "POST" : "GET", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
      headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (r.status === 404 || r.status === 400) { throw new Error("gone"); }
      if (!r.ok) { throw new Error("trouble"); }
      return r.json();
    });
  }
  function failed(e) { busy = false; show(e.message === "gone" ? "gone" : "trouble"); }
  function ask() {
    var q = asked[mine.length];
    $("count").textContent = (mine.length + 1) + " of " + asked.length;
    $("ask").textContent = "What did " + name + " pick?";
    $("a").textContent = q.a; $("b").textContent = q.b;
    $("back").hidden = !mine.length;
  }
  function pick(v) {
    if (busy || mine.length >= asked.length) { return; }
    mine.push(v);
    if (mine.length < asked.length) { ask(); $("a").blur(); $("b").blur(); return; }
    finish();
  }
  function finish() {
    busy = true; show("loading");
    get("/play", { answers: mine }).then(function (r) {
      busy = false; var all = { name: name, asked: asked, mine: mine, score: r.score, answers: r.answers };
      keep(all); result(all);
    }).catch(failed);
  }
  function result(r) {
    name = r.name; show("end");
    $("their").textContent = name; $("make").hidden = true;
    $("title").textContent = r.score + " of " + r.asked.length;
    $("lede").textContent = r.score === r.asked.length ? "Every single one. You know " + name + " very well."
      : r.score >= 3 ? "You know " + name + " pretty well."
      : r.score ? "You two have some catching up to do." : "Not one. Time to ask " + name + " a few questions.";
    var list = $("list"); list.textContent = "";
    r.asked.forEach(function (q, i) {
      var li = document.createElement("li"), span = document.createElement("span"), b = document.createElement("b");
      var small = document.createElement("small"), tag = document.createElement("span"), right = r.mine[i] === r.answers[i];
      b.textContent = r.answers[i] ? q.b : q.a;
      small.textContent = "over " + (r.answers[i] ? q.a : q.b);
      tag.className = "tag " + (right ? "yes" : "no"); tag.textContent = right ? "You got it" : "Missed";
      span.append(b, small); li.append(span, tag); list.append(li);
    });
    $("send").onclick = function () {
      var text = "I got " + r.score + " of " + r.asked.length + " on how well I know " + name + ". Can you beat me?";
      var url = location.origin + location.pathname + "?c=" + encodeURIComponent(code);
      if (navigator.share) { navigator.share({ text: text, url: url }).catch(function () {}); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(text + " " + url) : Promise.reject()).then(
        function () { $("say").textContent = "Copied."; }, function () { window.prompt("Copy this:", text + " " + url); });
    };
    document.title = "How well do you know " + name + "? | Penble";
    window.scrollTo(0, 0);
  }
  function load() {
    show("loading");
    get("").then(function (r) {
      name = r.name || "them"; asked = r.questions; mine = [];
      $("title").textContent = "How well do you know " + name + "?";
      $("lede").textContent = name + " answered five quick questions. Guess what " + name + " picked.";
      document.title = "How well do you know " + name + "? | Penble";
      show("game"); ask();
    }).catch(failed);
  }
  $("a").onclick = function () { pick(0); };
  $("b").onclick = function () { pick(1); };
  $("back").onclick = function () { mine.pop(); ask(); };
  $("retry").onclick = function () { if (mine.length === 5) { finish(); } else { load(); } };
  if (!code) { show("start"); return; }
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(code)) { show("gone"); return; }
  var before = kept();
  if (before && before.answers && before.asked) { result(before); } else { load(); }
})();
