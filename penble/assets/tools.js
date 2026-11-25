/* The free tools on the Penble and itsyPetsy pages. Nothing is sent anywhere: every answer stays in this browser. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function share(text, url) {
    if (navigator.share) { navigator.share({ text: text, url: url }).catch(function () {}); return; }
    var all = text + (url ? " " + url : "");
    (navigator.clipboard ? navigator.clipboard.writeText(all) : Promise.reject()).then(function () { say("Copied."); }, function () { window.prompt("Copy this:", all); });
  }
  function say(t) { var s = $("#say"); if (s) { s.textContent = t; } }
  function chips(box, onPick) {
    $$("button", box).forEach(function (b) {
      b.addEventListener("click", function () {
        $$("button", box).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        onPick(b.dataset.v);
      });
    });
  }
  var tool = document.body.dataset.tool;

  if (tool === "date-ideas") {
    var want = { cost: "", where: "", mood: "" };
    var items = $$("#ideas li");
    var show = function () {
      var n = 0;
      items.forEach(function (li) {
        var ok = Object.keys(want).every(function (k) { return !want[k] || li.dataset[k] === want[k]; });
        li.hidden = !ok; if (ok) { n++; }
      });
      say(n + (n === 1 ? " idea" : " ideas"));
    };
    $$("[data-filter]").forEach(function (box) { chips(box, function (v) { want[box.dataset.filter] = v; show(); }); });
    $("#pick").addEventListener("click", function () {
      var live = items.filter(function (li) { return !li.hidden; });
      if (!live.length) { return; }
      $("#picked").textContent = $("b", live[Math.floor(Math.random() * live.length)]).textContent;
      $("#picked-card").hidden = false;
    });
    $("#send").addEventListener("click", function () { share("Our next date: " + $("#picked").textContent, location.href.split("#")[0]); });
    show();
  }

  if (tool === "conversation-starters") {
    var lis = $$("#starters li");
    chips($("[data-filter]"), function (v) { lis.forEach(function (li) { li.hidden = !!v && li.dataset.kind !== v; }); });
    lis.forEach(function (li) { $("button", li).addEventListener("click", function () { share($("b", li).textContent); }); });
  }

  if (tool === "this-or-that") {
    var pairs = JSON.parse($("#pairs").textContent), at = 0, mine = [];
    var theirs = (location.hash.match(/^#g=([01]{4,40})$/) || [])[1] || "";
    var draw = function () {
      if (at >= pairs.length) { return done(); }
      $("#count").textContent = (at + 1) + " of " + pairs.length;
      $("#a").textContent = pairs[at][0]; $("#b").textContent = pairs[at][1];
    };
    var pick = function (v) { mine.push(v); at++; draw(); };
    var done = function () {
      $("#game").hidden = true; $("#end").hidden = false;
      var link = location.href.split("#")[0] + "#g=" + mine.join("");
      if (theirs && theirs.length === mine.length) {
        var same = mine.filter(function (v, i) { return String(v) === theirs[i]; }).length;
        $("#result").textContent = same + " of " + mine.length + " the same";
        $("#list").innerHTML = "";
        mine.forEach(function (v, i) {
          var li = document.createElement("li"), other = Number(theirs[i]);
          li.textContent = v === other ? "Both: " + pairs[i][v] : "You: " + pairs[i][v] + ". Them: " + pairs[i][other] + ".";
          $("#list").appendChild(li);
        });
      } else { $("#result").textContent = "Now send it to someone"; }
      $("#challenge").onclick = function () { share("I answered these. Your turn, then we compare:", link); };
    };
    $("#a").addEventListener("click", function () { pick(0); }); $("#b").addEventListener("click", function () { pick(1); });
    $("#again").addEventListener("click", function () { at = 0; mine = []; theirs = ""; $("#game").hidden = false; $("#end").hidden = true; draw(); });
    if (theirs) { $("#invited").hidden = false; }
    draw();
  }

  if (tool === "first-date-safety") {
    var f = $("#plan"), out = $("#message");
    var build = function () {
      var v = function (n) { return (f.elements[n].value || "").trim(); };
      var when = v("when") ? new Date(v("when")) : null;
      var t = "I have a first date" + (v("who") ? " with " + v("who") : "") + (when ? " on " + when.toLocaleString([], { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }) : "") + (v("place") ? " at " + v("place") : "") + ".";
      if (v("app")) { t += " We met on " + v("app") + "."; }
      if (when && v("check")) { var c = new Date(when.getTime() + Number(v("check")) * 3600000); t += " I will message you by " + c.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ". If I do not, please call me."; }
      if (v("word")) { t += " If I text you \"" + v("word") + "\", call me with a reason to leave."; }
      out.value = t;
    };
    f.addEventListener("input", build); build();
    $("#send").addEventListener("click", function () { share(out.value); });
  }

  if (tool === "pet-age") {
    var form = $("#age");
    var calc = function () {
      var kind = form.elements.kind.value, years = Number(form.elements.years.value || 0), months = Number(form.elements.months.value || 0);
      var a = years + months / 12, per = kind === "cat" ? 4 : { small: 4, medium: 5, large: 6, giant: 7 }[form.elements.size.value];
      form.elements.size.disabled = kind === "cat";
      var h = a <= 1 ? a * 15 : a <= 2 ? 15 + (a - 1) * 9 : 24 + (a - 2) * per;
      $("#years").textContent = a > 0 ? "About " + Math.round(h) + " in human years" : "Enter an age";
      var senior = kind === "cat" ? 11 : { small: 10, medium: 9, large: 7, giant: 6 }[form.elements.size.value];
      $("#stage").textContent = a <= 0 ? "" : a < 1 ? "Still growing. This is the time for core vaccinations and gentle new experiences." : a >= senior ? "A senior. Vets usually suggest a check-up every six months from here." : "An adult. A yearly check-up is the usual rhythm.";
    };
    form.addEventListener("input", calc); calc();
  }

  if (tool === "can-my-pet-eat") {
    var kind2 = "dog", q = $("#q"), rows = $$("#foods li");
    var draw2 = function () {
      var t = q.value.trim().toLowerCase(), n = 0;
      rows.forEach(function (li) {
        var ok = !t || li.dataset.name.indexOf(t) >= 0; li.hidden = !ok; if (ok) { n++; }
        var v = li.dataset[kind2], tag = $(".tag", li); tag.className = "tag " + v;
        tag.textContent = { yes: "Yes, plain", careful: "A little, with care", no: "No" }[v];
      });
      say(n ? n + " foods" : "Not on the list. Ask your vet before giving it.");
    };
    chips($("[data-filter]"), function (v) { kind2 = v; draw2(); }); q.addEventListener("input", draw2); draw2();
  }

  if (tool === "vaccine-planner") {
    var vf = $("#vax"), plan = [];
    var add = function (d, weeks) { var x = new Date(d); x.setDate(x.getDate() + weeks * 7); return x; };
    var year = function (d, y) { var x = new Date(d); x.setFullYear(x.getFullYear() + y); return x; };
    var fmt = function (d) { return d.toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" }); };
    var make = function () {
      var born = vf.elements.born.value ? new Date(vf.elements.born.value + "T09:00:00") : null, kind = vf.elements.kind.value, name = (vf.elements.name.value || "Your pet").trim();
      plan = [];
      if (born) {
        if (kind === "dog") {
          [8, 12, 16].forEach(function (w, i) { plan.push([add(born, w), "DHPP, dose " + (i + 1) + " (distemper, hepatitis, parvovirus, parainfluenza)"]); });
          plan.push([add(born, 12), "Leptospirosis, dose 1"], [add(born, 16), "Leptospirosis, dose 2"], [add(born, 14), "Rabies (the age and repeat are set by local law)"]);
          plan.push([year(add(born, 16), 1), "Boosters: DHPP, leptospirosis, rabies"]);
        } else {
          [8, 12, 16].forEach(function (w, i) { plan.push([add(born, w), "FVRCP, dose " + (i + 1) + " (herpes, calici, panleukopenia)"]); });
          plan.push([add(born, 8), "FeLV, dose 1 (feline leukemia)"], [add(born, 12), "FeLV, dose 2"], [add(born, 14), "Rabies (the age and repeat are set by local law)"]);
          plan.push([year(add(born, 16), 1), "Boosters: FVRCP, FeLV, rabies"]);
        }
        plan.sort(function (a, b) { return a[0] - b[0]; });
      }
      $("#rows").innerHTML = "";
      plan.forEach(function (p) { var tr = document.createElement("tr"), a = document.createElement("td"), b = document.createElement("td"); a.textContent = fmt(p[0]); b.textContent = p[1]; tr.appendChild(a); tr.appendChild(b); $("#rows").appendChild(tr); });
      $("#table").hidden = !plan.length;
      $("#ics").onclick = function () {
        var z = function (d) { return d.toISOString().replace(/[-:]|\.\d{3}/g, ""); };
        var body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//itsyPetsy//Vaccine planner//EN"];
        plan.forEach(function (p, i) { body.push("BEGIN:VEVENT", "UID:" + p[0].getTime() + "-" + i + "@itsypetsy", "DTSTAMP:" + z(new Date()), "DTSTART:" + z(p[0]), "DURATION:PT30M", "SUMMARY:" + name.replace(/[,;\\]/g, " ") + ": " + p[1].replace(/,/g, "\\,"), "DESCRIPTION:Confirm the date with your vet.", "BEGIN:VALARM", "TRIGGER:-P3D", "ACTION:DISPLAY", "DESCRIPTION:Vaccination in three days", "END:VALARM", "END:VEVENT"); });
        body.push("END:VCALENDAR");
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body.join("\r\n")], { type: "text/calendar" })); a.download = "vaccinations.ics"; a.click();
      };
    };
    vf.addEventListener("input", make); make();
  }

  if (tool === "lost-pet-poster") {
    var pf = $("#form"), cv = $("#poster"), cx = cv.getContext("2d"), img = null;
    var line = function (t, x, y, w, lh, max) {
      var words = String(t).split(/\s+/), row = "", n = 0;
      words.forEach(function (word) { var trial = row ? row + " " + word : word; if (cx.measureText(trial).width > w && row) { if (n < max) { cx.fillText(row, x, y); } y += lh; n++; row = word; } else { row = trial; } });
      if (row && n < max) { cx.fillText(row, x, y); y += lh; }
      return y;
    };
    var paint = function () {
      var v = function (n) { return (pf.elements[n].value || "").trim(); }, W = cv.width, H = cv.height, found = v("kind") === "FOUND";
      cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H); cx.fillStyle = found ? "#1f7a45" : "#b3261e"; cx.fillRect(0, 0, W, 230);
      cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.font = "800 150px system-ui,sans-serif"; cx.fillText((found ? "FOUND " : "LOST ") + (v("animal") || "PET").toUpperCase(), W / 2, 168, W - 80);
      cx.fillStyle = "#efeae4"; cx.fillRect(90, 270, W - 180, 800);
      if (img) { var s = Math.max((W - 180) / img.width, 800 / img.height), w = img.width * s, h = img.height * s; cx.save(); cx.beginPath(); cx.rect(90, 270, W - 180, 800); cx.clip(); cx.drawImage(img, W / 2 - w / 2, 670 - h / 2, w, h); cx.restore(); }
      else { cx.fillStyle = "#8d857b"; cx.font = "40px system-ui,sans-serif"; cx.fillText("Photo", W / 2, 680); }
      cx.fillStyle = "#1d1a17"; cx.font = "800 92px system-ui,sans-serif"; cx.fillText(v("name") || (found ? "Do you know me?" : "Name"), W / 2, 1180, W - 120);
      cx.font = "46px system-ui,sans-serif"; var y = line(v("look"), W / 2, 1256, W - 160, 58, 2); y = line((found ? "Found: " : "Last seen: ") + v("where") + (v("date") ? ", " + v("date") : ""), W / 2, y + 6, W - 160, 58, 2);
      cx.fillStyle = "#1d1a17"; cx.font = "800 104px system-ui,sans-serif"; cx.fillText(v("phone") || "Phone number", W / 2, H - 170, W - 120);
      cx.font = "34px system-ui,sans-serif"; cx.fillStyle = "#625c54"; cx.fillText(found ? "Call if you recognize this pet" : "Please call or text, any time", W / 2, H - 110);
      cx.font = "26px system-ui,sans-serif"; cx.fillText("Made free with itsyPetsy", W / 2, H - 46);
    };
    pf.addEventListener("input", paint);
    pf.elements.photo.addEventListener("change", function () { var file = pf.elements.photo.files[0]; if (!file) { return; } var i = new Image(); i.onload = function () { img = i; paint(); }; i.src = URL.createObjectURL(file); });
    $("#save").addEventListener("click", function () { var a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = "pet-poster.png"; a.click(); });
    $("#print").addEventListener("click", function () { var w = window.open(""); if (!w) { return; } w.document.write('<img style="width:100%" src="' + cv.toDataURL("image/png") + '">'); w.document.close(); w.onload = function () { w.print(); }; });
    paint();
  }
})();
