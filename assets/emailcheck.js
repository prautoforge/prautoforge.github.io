/* Email security check: reads a domain's public DNS records through Cloudflare's DNS-over-HTTPS resolver and grades
   them with the same rules as Questionnaire Autopilot's weekly domain check (sqautopilot/domaincheck.py). */
(function () {
  "use strict";
  var form = document.getElementById("ec-form");
  if (!form) return;
  var input = document.getElementById("ec-domain"), status = document.getElementById("ec-status"), out = document.getElementById("ec-result");
  // Messages come from the page (#ec-text), so every language version of the page has its own words.
  var TEXT = {};
  Array.prototype.forEach.call(document.querySelectorAll("#ec-text [data-k]"), function (e) { TEXT[e.dataset.k] = e.textContent; });
  function T(k, p) {
    return (TEXT[k] || k).replace(/\{(\w+)\}/g, function (m, n) { return p && p[n] != null ? p[n] : m; });
  }
  var SELECTORS = ["google", "selector1", "selector2", "default", "k1", "s1", "s2", "mail", "dkim", "smtp", "mandrill"];

  function dns(name, type) {
    return fetch("https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(name) + "&type=" + type, { headers: { accept: "application/dns-json" } })
      .then(function (r) { if (!r.ok) throw new Error(T("lookup_failed", { status: r.status })); return r.json(); });
  }
  function txt(name) {
    return dns(name, "TXT").then(function (d) {
      return (d.Answer || []).filter(function (a) { return a.type === 16; }).map(function (a) {
        return a.data.replace(/^"|"$/g, "").replace(/"\s*"/g, "");
      });
    }).catch(function () { return []; });
  }
  function clean(v) {
    v = String(v || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[\/?#:@\s]/)[0].replace(/\.$/, "");
    return /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(v) ? v : "";
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function check(d) {
    var findings = [];
    function add(area, ok, text, weight, fix) { findings.push({ area: area, ok: ok, text: text, weight: weight, fix: fix || "" }); }
    return Promise.all([dns(d, "MX"), txt(d), txt("_dmarc." + d), txt("_mta-sts." + d), dns(d, "SOA").catch(function () { return {}; }),
                        dns(d, "CAA").catch(function () { return {}; })]).then(function (r) {
      var mx = (r[0].Answer || []).filter(function (a) { return a.type === 15; }).map(function (a) { return a.data.split(" ").pop().replace(/\.$/, ""); });
      var spf = r[1].filter(function (t) { return /^v=spf1/i.test(t); });
      var dmarc = r[2].filter(function (t) { return /^v=dmarc1/i.test(t); });
      if (mx.length) add("Email", true, T("mx", { list: mx.sort().join(", ") }), 0);
      else add("Email", null, T("no_mx"), 0);
      if (!spf.length) add("Email", false, T("no_spf"), mx.length ? 3 : 1,
        T("no_spf_fix", { domain: d, record: "v=spf1 include:_spf.google.com -all" }));
      else if (spf.length > 1) add("Email", false, T("spf_many"), 3, T("spf_many_fix"));
      else {
        var rec = spf[0].toLowerCase().trim(), good = /[-~]all$/.test(rec) || /\bredirect=/.test(rec);  // redirect= hands the rest to another record
        add("Email", good, T("spf", { record: spf[0].slice(0, 160) }), good ? 0 : 2, good ? "" : T("spf_end_fix", { all: "-all", soft: "~all" }));
        if ((rec.match(/\b(include|a|mx|ptr|exists|redirect)[:=]/g) || []).length > 10)
          add("Email", false, T("spf_lookups"), 2, T("spf_lookups_fix"));
      }
      if (!dmarc.length) add("Email", false, T("no_dmarc"), mx.length ? 3 : 1,
        T("no_dmarc_fix", { name: "_dmarc." + d, record: "v=DMARC1; p=quarantine; rua=mailto:dmarc@" + d, reject: "p=reject" }));
      else {
        var pol = (dmarc[0].toLowerCase().match(/\bp=(\w+)/) || [0, "none"])[1], strong = pol === "reject" || pol === "quarantine";
        add("Email", strong, T("dmarc", { policy: "p=" + pol }), strong ? 0 : 2, strong ? "" : T("dmarc_fix", { none: "p=none", quarantine: "p=quarantine", reject: "p=reject" }));
      }
      var mta = r[3].filter(function (t) { return /^v=stsv1/i.test(t); });
      if (mx.length) add("Email", !!mta.length, mta.length ? T("mta") : T("no_mta"),
        mta.length ? 0 : 1, mta.length ? "" : T("no_mta_fix", { name: "_mta-sts." + d, record: "v=STSv1; id=1", url: "https://mta-sts." + d + "/.well-known/mta-sts.txt" }));
      var signed = !!r[4].AD;
      add("DNS", signed, signed ? T("dnssec") : T("no_dnssec"), signed ? 0 : 1, signed ? "" : T("no_dnssec_fix"));
      var caa = (r[5].Answer || []).filter(function (a) { return a.type === 257; });
      add("DNS", !!caa.length, caa.length ? T("caa") : T("no_caa"),
        caa.length ? 0 : 1, caa.length ? "" : T("no_caa_fix", { record: "0 issue \"letsencrypt.org\"" }));
      if (!mx.length) return findings;
      return Promise.all(SELECTORS.map(function (s) { return txt(s + "._domainkey." + d).then(function (t) { return t.some(function (x) { return /p=/.test(x); }) ? s : null; }); }))
        .then(function (found) {
          found = found.filter(Boolean);
          add("Email", found.length ? true : null, found.length ? T("dkim", { list: found.join(", ") }) : T("no_dkim"), 0);
          return findings;
        });
    });
  }

  function render(d, findings) {
    var lost = findings.reduce(function (n, f) { return n + (f.ok === false ? f.weight : 0); }, 0);
    var score = Math.max(0, 100 - lost * 5);
    var grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 60 ? "D" : "F";
    out.textContent = "";
    var head = el("div", "ec-head");
    var g = el("div", "ec-grade ec-g-" + grade.toLowerCase(), grade);
    var t = el("div", "ec-head-text");
    t.appendChild(el("strong", "", d));
    t.appendChild(el("span", "", T("score", { score: score, date: new Date().toLocaleString(document.documentElement.lang || undefined) })));
    head.appendChild(g); head.appendChild(t); out.appendChild(head);
    var order = { "false": 0, "null": 1, "true": 2 };
    findings.slice().sort(function (a, b) { return order[String(a.ok)] - order[String(b.ok)]; }).forEach(function (f) {
      var row = el("div", "ec-row " + (f.ok === true ? "ok" : f.ok === false ? "bad" : "info"));
      row.appendChild(el("span", "ec-mark", f.ok === true ? T("pass") : f.ok === false ? T("fix") : T("note")));
      var body = el("div", "ec-body");
      body.appendChild(el("p", "", f.text));
      if (f.fix) { body.appendChild(el("code", "ec-fix", f.fix)); }
      row.appendChild(body);
      out.appendChild(row);
    });
    out.hidden = false;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = clean(input.value);
    if (!d) { status.textContent = T("enter"); return; }
    var b = form.querySelector("button"); b.disabled = true;
    status.textContent = T("checking", { domain: d }); out.hidden = true;
    check(d).then(function (f) { status.textContent = ""; render(d, f); })
      .catch(function (err) { status.textContent = T("failed", { error: err.message }); })
      .then(function () { b.disabled = false; });
  });
  var q = new URLSearchParams(location.search).get("domain");
  if (q) { input.value = q; form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit")); }
})();
