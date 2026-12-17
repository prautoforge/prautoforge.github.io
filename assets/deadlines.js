/* Incident notification deadline calculator. Everything runs in the browser: the dates are never sent anywhere.
   Rules and wording follow guides/incident-notification-deadlines.html. */
(function () {
  "use strict";
  var form = document.getElementById("dl-form");
  if (!form) return;
  var status = document.getElementById("dl-status"), out = document.getElementById("dl-result");
  var lang = document.documentElement.lang || "en";
  // Messages come from the page (#dl-text), so every language version of the page has its own words.
  var TEXT = {};
  Array.prototype.forEach.call(document.querySelectorAll("#dl-text [data-k]"), function (e) { TEXT[e.dataset.k] = e.textContent; });
  function T(k, p) {
    return (TEXT[k] || k).replace(/\{(\w+)\}/g, function (m, n) { return p && p[n] != null ? p[n] : m; });
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var HOUR = 3600000;

  function plusHours(d, h) { return new Date(d.getTime() + h * HOUR); }
  function plusDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function plusMonth(d) {
    var x = new Date(d.getTime()), day = x.getDate();
    x.setDate(1); x.setMonth(x.getMonth() + 1);
    x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
    return x;
  }

  // US federal holidays (5 U.S.C. 6103), moved to Friday or Monday when they fall on a weekend.
  function nth(y, m, weekday, n) {
    var d = new Date(y, m, 1);
    while (d.getDay() !== weekday) d.setDate(d.getDate() + 1);
    d.setDate(d.getDate() + 7 * (n - 1));
    return d;
  }
  function lastMonday(y, m) { var d = new Date(y, m + 1, 0); while (d.getDay() !== 1) d.setDate(d.getDate() - 1); return d; }
  function observed(d) { if (d.getDay() === 6) d.setDate(d.getDate() - 1); else if (d.getDay() === 0) d.setDate(d.getDate() + 1); return d; }
  function key(d) { return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); }
  function holidays(y) {
    var list = [observed(new Date(y, 0, 1)), nth(y, 0, 1, 3), nth(y, 1, 1, 3), lastMonday(y, 4), observed(new Date(y, 6, 4)),
      nth(y, 8, 1, 1), nth(y, 9, 1, 2), observed(new Date(y, 10, 11)), nth(y, 10, 4, 4), observed(new Date(y, 11, 25))];
    if (y >= 2021) list.push(observed(new Date(y, 5, 19)));
    var set = {};
    list.forEach(function (d) { set[key(d)] = true; });
    return set;
  }
  function businessDay(d) {
    if (d.getDay() === 0 || d.getDay() === 6) return false;
    // New Year's Day on a Saturday is observed on 31 December of the year before.
    return !holidays(d.getFullYear())[key(d)] && !holidays(d.getFullYear() + 1)[key(d)];
  }
  function plusBusinessDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    while (n > 0) { x.setDate(x.getDate() + 1); if (businessDay(x)) n--; }
    x.setHours(23, 59, 0, 0);
    return x;
  }

  function when(d, dateOnly) {
    var o = dateOnly ? { weekday: "short", year: "numeric", month: "short", day: "numeric" }
      : { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" };
    return d.toLocaleString(lang, o);
  }
  function span(ms) {
    var m = Math.round(Math.abs(ms) / 60000), days = Math.floor(m / 1440), hours = Math.floor((m % 1440) / 60), mins = m % 60;
    var parts = [];
    if (days) parts.push(T("days", { n: days }));
    if (hours || days) parts.push(T("hours_short", { n: hours }));
    if (!days) parts.push(T("minutes", { n: mins }));
    return parts.join(" ");
  }
  function local(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(v || "");
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null;
  }

  function deadlines(found, rules, hours, material) {
    var list = [];
    if (rules.gdpr) list.push({ k: "gdpr", at: plusHours(found, 72) });
    if (rules.processor) list.push({ k: "processor", at: plusHours(found, hours), p: { hours: hours } });
    if (rules.nis2) {
      list.push({ k: "nis2_24", at: plusHours(found, 24) }, { k: "nis2_72", at: plusHours(found, 72) },
        { k: "nis2_final", at: plusMonth(plusHours(found, 72)) });
    }
    if (rules.hipaa) list.push({ k: "hipaa", at: plusDays(found, 60) });
    if (rules.sec) list.push(material ? { k: "sec", at: plusBusinessDays(material, 4), dateOnly: true } : { k: "sec_missing" });
    return list.sort(function (a, b) { return (a.at ? a.at.getTime() : Infinity) - (b.at ? b.at.getTime() : Infinity); });
  }

  function ics(list) {
    function stamp(d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
    function esc(s) { return s.replace(/[\\;,]/g, function (c) { return "\\" + c; }).replace(/\n/g, "\\n"); }
    var now = stamp(new Date()), lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PrautoForge//Incident deadlines//EN", "CALSCALE:GREGORIAN"];
    list.forEach(function (x, i) {
      if (!x.at) return;
      lines.push("BEGIN:VEVENT", "UID:" + now + "-" + i + "@prautoforge.com", "DTSTAMP:" + now, "DTSTART:" + stamp(x.at),
        "DTEND:" + stamp(new Date(x.at.getTime() + 30 * 60000)), "SUMMARY:" + esc(T(x.k)), "DESCRIPTION:" + esc(T(x.k + "_note", x.p)),
        "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:" + esc(T(x.k)), "END:VALARM", "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n") + "\r\n";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var found = local(form.found.value), rules = {};
    Array.prototype.forEach.call(form.querySelectorAll('input[name="rule"]'), function (c) { rules[c.value] = c.checked; });
    out.hidden = true;
    if (!found) { status.textContent = T("enter"); return; }
    if (!Object.keys(rules).some(function (k) { return rules[k]; })) { status.textContent = T("none"); return; }
    var hours = Math.min(720, Math.max(1, Math.round(+form.hours.value || 48)));
    var list = deadlines(found, rules, hours, local(form.material.value)), now = Date.now();
    out.textContent = "";
    var head = el("div", "ec-head"), text = el("div", "ec-head-text");
    text.appendChild(el("strong", "", T("summary", { n: list.filter(function (x) { return x.at; }).length, found: when(found) })));
    head.appendChild(text);
    out.appendChild(head);
    list.forEach(function (x) {
      var row = el("div", "ec-row " + (!x.at ? "info" : x.at.getTime() < now ? "bad" : "ok"));
      row.appendChild(el("span", "ec-mark", x.at ? T(x.at.getTime() < now ? "late" : "due") : ""));
      var body = el("p");
      body.appendChild(el("strong", "", T(x.k)));
      if (x.at) {
        body.appendChild(el("span", "dl-when", when(x.at, x.dateOnly) + ", " + T(x.at.getTime() < now ? "passed" : "left", { time: span(x.at.getTime() - now) })));
        body.appendChild(el("small", "dl-note", T(x.k + "_note", x.p)));
      }
      row.appendChild(body);
      out.appendChild(row);
    });
    if (list.some(function (x) { return x.at; })) {
      var a = el("a", "button dl-ics", T("ics"));
      a.href = URL.createObjectURL(new Blob([ics(list)], { type: "text/calendar" }));
      a.download = T("ics_name");
      var foot = el("div", "ec-row info");
      foot.appendChild(el("span", "ec-mark", ""));
      var p = el("p");
      p.appendChild(a);
      foot.appendChild(p);
      out.appendChild(foot);
    }
    status.textContent = "";
    out.hidden = false;
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  // Start from now, so the form is ready for an incident that is happening.
  var n = new Date();
  n.setSeconds(0, 0);
  form.found.value = new Date(n.getTime() - n.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
})();
