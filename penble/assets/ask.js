/* "Ask my friends": a Penble member wants a friend's take on someone. The answer (go or pass) goes to Penble's
   server and is only counted; no name, account or sign-up goes with it. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var api = "https://penble-api.duckdns.org/api/ask/";
  var code = new URLSearchParams(location.search).get("c") || "";
  var busy = false, key = "penble-ask-" + code, last = null;
  function show(id) { ["loading", "start", "gone", "trouble", "card", "done"].forEach(function (x) { $(x).hidden = x !== id; }); }
  function kept() { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function keep(value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private browsing */ } }
  function call(path, body) {
    return fetch(api + encodeURIComponent(code) + path, {
      method: body ? "POST" : "GET", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
      headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (r.status === 404) { throw new Error("gone"); }
      if (!r.ok) { throw new Error("trouble"); }
      return r.json();
    });
  }
  function failed(e) { busy = false; show(e.message === "gone" ? "gone" : "trouble"); }
  function done(r) {
    show("done");
    $("tally").textContent = "So far: " + r.go + " go, " + r.pass + " pass.";
    window.scrollTo(0, 0);
  }
  function vote(v) {
    if (busy) { return; }
    busy = true; last = v; show("loading");
    call("/vote", { vote: v }).then(function (r) { busy = false; keep({ go: r.go, pass: r.pass }); done(r); }).catch(failed);
  }
  function load() {
    show("loading");
    call("").then(function (r) {
      var name = r.name || "them";
      $("title").textContent = "Go or pass on " + name + "?";
      $("who").textContent = r.age ? name + ", " + r.age : name;
      $("bio").textContent = r.bio || ""; $("bio").hidden = !r.bio;
      var list = $("picks"); list.textContent = "";
      (r.picks || []).forEach(function (p) {
        var li = document.createElement("li"), span = document.createElement("span");
        var b = document.createElement("b"), small = document.createElement("small");
        b.textContent = p.picked; small.textContent = "over " + p.over;
        span.append(b, small); li.append(span); list.append(li);
      });
      $("picked").hidden = !(r.picks || []).length;
      if (r.photo) { $("photo").src = api + encodeURIComponent(code) + "/photo"; $("photo").alt = name; $("photo").hidden = false; }
      document.title = "Go or pass on " + name + "? | Penble";
      show("card");
    }).catch(failed);
  }
  $("go").onclick = function () { vote("go"); };
  $("pass").onclick = function () { vote("pass"); };
  $("retry").onclick = function () { if (last) { vote(last); } else { load(); } };
  if (!code) { show("start"); return; }
  if (!/^[A-Za-z0-9]{12}$/.test(code)) { show("gone"); return; }
  var before = kept();
  if (before && typeof before.go === "number") { done(before); } else { load(); }
})();
