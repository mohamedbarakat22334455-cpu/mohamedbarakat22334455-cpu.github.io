(function () {
  "use strict";
  var host = document.getElementById("browse");
  if (!host) return;
  var mode = host.getAttribute("data-mode") || "browse";
  var gridEl = document.getElementById("grid");
  var countEl = document.getElementById("count-note");
  var stageSel = document.getElementById("f-stage");
  var subjSel = document.getElementById("f-subject");
  var sortSel = document.getElementById("f-sort");
  var favBtn = document.getElementById("f-favs");
  var moreWrap = document.getElementById("more-wrap");
  var moreBtn = document.getElementById("more-btn");
  var input = document.getElementById("q");
  var BOOKS = [], MAP = {}, shown = 60;
  var state = { q: "", stage: "", subject: "", sort: "default", favOnly: mode === "favorites" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return (s || "").toString()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[ؤئ]/g, "ء")
      .replace(/[^\u0600-\u06FF0-9a-zA-Z\s]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function near(token, word) {
    // مسافة تعديل واحدة: حرف ناقص، زايد، أو متبدل
    if (word === token) return true;
    if (word.indexOf(token) === 0) return true;
    var lt = token.length, lw = word.length;
    if (Math.abs(lt - lw) > 1) return false;
    var i = 0, j = 0, edits = 0;
    while (i < lt && j < lw) {
      if (token[i] === word[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (lt > lw) i++;
      else if (lw > lt) j++;
      else { i++; j++; }
    }
    if (i < lt || j < lw) edits++;
    return edits <= 1;
  }

  function matches(b, toks) {
    var hay = norm(b.t + " " + b.s + " " + b.st + " " + b.v);
    if (!toks.length) return true;
    var words = hay.split(" ");
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (hay.indexOf(t) !== -1) continue;
      var ok = false;
      for (var w = 0; w < words.length; w++) {
        if (near(t, words[w])) { ok = true; break; }
      }
      if (!ok) return false;
    }
    return true;
  }

  function scoreBook(b, toks) {
    var subj = norm(b.s), title = norm(b.t), stage = norm(b.st);
    var q = toks.join(" ");
    var sc = 9;
    if (subj === q) sc = 0;
    else if (subj.indexOf(q) === 0) sc = 1;
    else if (subj.indexOf(q) !== -1) sc = 2;
    else if (title.indexOf(q) === 0) sc = 3;
    else if (title.indexOf(q) !== -1) sc = 4;
    else if (stage.indexOf(q) !== -1) sc = 5;
    else sc = 6;
    return sc;
  }

  function coverHTML(b) {
    var badge = b.o ? '<span class="cv-pdf">PDF</span>' : '<span class="cv-tg">تلجرام</span>';
    return '<li class="tile"><a class="cover c-' + esc(b.sc) + '" href="book/' + esc(b.c) + '.html">' +
      '<span class="cv-stage">' + esc(b.st) + "</span>" +
      '<span class="cv-title">' + esc(b.s) + "</span>" +
      '<span class="cv-series">' + esc(b.v) + "</span>" +
      '<span class="cv-foot"><span>' + esc(b.p) + " صفحة</span>" + badge + "</span></a></li>";
  }

  function apply() {
    var list = BOOKS.slice();
    if (state.favOnly) {
      var f = window.siteFavs ? window.siteFavs.list() : [];
      list = list.filter(function (b) { return f.indexOf(b.c) !== -1; });
    }
    if (state.stage) list = list.filter(function (b) { return b.stc === state.stage; });
    if (state.subject) list = list.filter(function (b) { return b.sc === state.subject; });
    if (state.q) {
      var toks = norm(state.q).split(" ").filter(Boolean);
      if (toks.length) list = list.filter(function (b) { return matches(b, toks); });
    }
    var s = state.sort;
    if (s === "pages-asc") list.sort(function (a, b) { return a.p - b.p; });
    else if (s === "pages-desc") list.sort(function (a, b) { return b.p - a.p; });
    else if (s === "name") list.sort(function (a, b) { return a.s.localeCompare(b.s, "ar"); });
    return list;
  }

  function render() {
    var list = apply();
    var slice = list.slice(0, shown);
    gridEl.innerHTML = slice.map(coverHTML).join("");
    if (countEl) {
      countEl.textContent = list.length
        ? list.length + " كتاب" + (list.length > shown ? " — بنعرض أول " + shown : "")
        : "مفيش نتائج";
    }
    if (moreWrap) {
      moreWrap.hidden = list.length <= shown;
      if (moreBtn) moreBtn.textContent = "عرض المزيد (" + (list.length - shown) + ")";
    }
    if (mode === "favorites" && !list.length) {
      gridEl.innerHTML = "";
      var empty = document.getElementById("empty-state");
      if (empty) empty.hidden = false;
    } else {
      var empty2 = document.getElementById("empty-state");
      if (empty2) empty2.hidden = true;
    }
    var u = new URLSearchParams();
    if (state.q) u.set("q", state.q);
    if (state.stage) u.set("stage", state.stage);
    if (state.subject) u.set("subject", state.subject);
    if (state.sort !== "default") u.set("sort", state.sort);
    if (state.favOnly && mode !== "favorites") u.set("fav", "1");
    var qs = u.toString();
    try { history.replaceState(null, "", qs ? "?" + qs : location.pathname); } catch (e) {}
  }

  function fillSubjects() {
    if (!subjSel) return;
    var pool = BOOKS.filter(function (b) { return !state.stage || b.stc === state.stage; });
    var seen = {}, opts = ['<option value="">كل المواد</option>'];
    pool.forEach(function (b) {
      if (seen[b.sc]) return;
      seen[b.sc] = 1;
      opts.push('<option value="' + esc(b.sc) + '">' + esc(b.s) + "</option>");
    });
    subjSel.innerHTML = opts.join("");
    subjSel.value = state.subject || "";
  }

  var sugEl = document.getElementById("suggest");
  var sugActive = -1, sugItems = [];

  function closeSuggest() {
    if (!sugEl) return;
    sugEl.hidden = true;
    sugEl.innerHTML = "";
    sugItems = [];
    sugActive = -1;
    if (input) input.setAttribute("aria-expanded", "false");
    input && input.removeAttribute("aria-activedescendant");
  }

  function setActive(i) {
    if (!sugItems.length) return;
    sugActive = (i + sugItems.length) % sugItems.length;
    sugItems.forEach(function (a, n) { a.setAttribute("aria-selected", n === sugActive ? "true" : "false"); });
    var a = sugItems[sugActive];
    if (input) input.setAttribute("aria-activedescendant", a.id);
    if (a.scrollIntoView) a.scrollIntoView({ block: "nearest" });
  }

  function renderSuggest() {
    if (!sugEl || !input) return;
    var raw = input.value.trim();
    var toks = norm(raw).split(" ").filter(Boolean);
    if (!toks.length) { closeSuggest(); return; }
    var pool = BOOKS.filter(function (b) { return matches(b, toks); });
    pool.sort(function (a, b) {
      var d = scoreBook(a, toks) - scoreBook(b, toks);
      return d !== 0 ? d : a.s.localeCompare(b.s, "ar");
    });
    var top = pool.slice(0, 8);
    if (!top.length) {
      sugEl.innerHTML = '<li class="s-empty" role="presentation">مفيش كتاب بالاسم ده — جرّب كلمة أقصر زي «فيزياء» أو «عربي».</li>';
      sugEl.hidden = false;
      sugItems = [];
      sugActive = -1;
      input.setAttribute("aria-expanded", "true");
      return;
    }
    sugEl.innerHTML = top.map(function (b, i) {
      return '<li role="presentation"><a id="sg-' + i + '" role="option" aria-selected="false" href="book/' + esc(b.c) + '.html">' +
        "<span>" + esc(b.s) + " — " + esc(b.v) + "</span>" +
        '<span class="s-sub">' + esc(b.st) + "</span></a></li>";
    }).join("");
    sugItems = Array.prototype.slice.call(sugEl.querySelectorAll("a"));
    sugActive = -1;
    sugEl.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  function bind() {
    if (input) {
      input.addEventListener("input", function () {
        clearTimeout(input._t);
        var v = input.value;
        input._t = setTimeout(function () { state.q = v; shown = 60; render(); }, 120);
      });
      input.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") {
          if (sugEl && sugEl.hidden) renderSuggest();
          if (sugItems.length) { e.preventDefault(); setActive(sugActive + 1); }
          return;
        }
        if (e.key === "ArrowUp") {
          if (sugItems.length) { e.preventDefault(); setActive(sugActive - 1); }
          return;
        }
        if (e.key === "Enter") {
          if (sugActive >= 0 && sugItems[sugActive]) {
            e.preventDefault();
            location.href = sugItems[sugActive].getAttribute("href");
            return;
          }
          if (sugEl && !sugEl.hidden) closeSuggest();
        }
        if (e.key === "Escape") {
          if (sugEl && !sugEl.hidden) { closeSuggest(); return; }
          input.value = "";
          state.q = "";
          render();
        }
      });
      input.addEventListener("input", function () { renderSuggest(); });
      input.addEventListener("focus", function () { if (input.value.trim()) renderSuggest(); });
      input.addEventListener("blur", function () { setTimeout(closeSuggest, 140); });
      var f = input.closest("form");
      if (f) f.addEventListener("submit", function (e) { e.preventDefault(); state.q = input.value; render(); });
    }
    if (stageSel) stageSel.addEventListener("change", function () {
      state.stage = stageSel.value; state.subject = ""; fillSubjects(); shown = 60; render();
    });
    if (subjSel) subjSel.addEventListener("change", function () {
      state.subject = subjSel.value; shown = 60; render();
    });
    if (sortSel) sortSel.addEventListener("change", function () { state.sort = sortSel.value; render(); });
    if (favBtn) favBtn.addEventListener("click", function () {
      state.favOnly = !state.favOnly;
      favBtn.setAttribute("aria-pressed", state.favOnly ? "true" : "false");
      shown = 60; render();
    });
    if (moreBtn) moreBtn.addEventListener("click", function () { shown += 60; render(); });
    document.addEventListener("favs:change", function () { if (state.favOnly) render(); });
  }

  function renderRecents() {
    var strip = document.getElementById("recent-strip");
    if (!strip) return;
    var rec = (window.siteStore ? window.siteStore.read("recent", []) : []).slice(0, 10);
    var items = rec.map(function (r) { return MAP[r.c] || r; }).filter(Boolean);
    var wrap = document.getElementById("recent-wrap");
    if (!items.length) { if (wrap) wrap.hidden = true; return; }
    if (wrap) wrap.hidden = false;
    strip.innerHTML = items.map(function (b) {
      var x = { c: b.c, s: b.s || b.t, st: b.st, sc: b.sc, p: b.p, v: b.v, o: b.o };
      return coverHTML(x);
    }).join("");
  }

  fetch("books.json").then(function (r) { return r.json(); }).then(function (data) {
    BOOKS = data;
    data.forEach(function (b) { MAP[b.c] = b; });
    var u = new URLSearchParams(location.search);
    state.q = u.get("q") || "";
    state.stage = u.get("stage") || "";
    state.subject = u.get("subject") || "";
    state.sort = u.get("sort") || "default";
    if (u.get("fav") === "1" && mode !== "favorites") state.favOnly = true;
    if (input) input.value = state.q;
    if (sortSel) sortSel.value = state.sort;
    if (stageSel) stageSel.value = state.stage;
    if (favBtn) favBtn.setAttribute("aria-pressed", state.favOnly ? "true" : "false");
    fillSubjects();
    bind();
    render();
    renderRecents();
    document.addEventListener("favs:change", renderRecents);
  }).catch(function () {
    if (countEl) countEl.textContent = "تعذّر تحميل قائمة الكتب. جرّب تحديث الصفحة.";
  });
})();
