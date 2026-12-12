(function () {
  "use strict";
  /* ---------- storage helpers ---------- */
  function read(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  window.siteStore = { read: read, write: write };

  /* ---------- toast ---------- */
  var toastEl = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove("show"); }, 2200);
  }
  window.siteToast = toast;

  /* ---------- theme ---------- */
  function setTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.style.colorScheme = t;
    write("theme", t);
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.setAttribute("aria-label", t === "dark" ? "الوضع النهاري" : "الوضع الليلي");
      b.setAttribute("title", t === "dark" ? "الوضع النهاري" : "الوضع الليلي");
      var sun = b.querySelector(".ico-sun"), moon = b.querySelector(".ico-moon");
      if (sun && moon) { sun.style.display = t === "dark" ? "none" : ""; moon.style.display = t === "dark" ? "" : "none"; }
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-theme-toggle]");
    if (!b) return;
    e.preventDefault();
    setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });
  setTheme(document.documentElement.getAttribute("data-theme") || "light");

  /* ---------- favorites ---------- */
  function favs() { return read("favs", []); }
  function isFav(code) { return favs().indexOf(code) !== -1; }
  function toggleFav(code, title) {
    var list = favs();
    var i = list.indexOf(code);
    if (i === -1) { list.unshift(code); toast("اتحفظ في المفضلة"); }
    else { list.splice(i, 1); toast("اتشال من المفضلة"); }
    write("favs", list);
    document.querySelectorAll('[data-fav="' + code + '"]').forEach(function (b) {
      b.setAttribute("aria-pressed", i === -1 ? "true" : "false");
    });
    document.dispatchEvent(new CustomEvent("favs:change", { detail: { code: code } }));
  }
  window.siteFavs = { list: favs, isFav: isFav, toggle: toggleFav };
  document.querySelectorAll("[data-fav]").forEach(function (b) {
    b.setAttribute("aria-pressed", isFav(b.getAttribute("data-fav")) ? "true" : "false");
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-fav]");
    if (!b) return;
    e.preventDefault();
    toggleFav(b.getAttribute("data-fav"), b.getAttribute("data-fav-title") || "");
  });

  /* ---------- recently opened ---------- */
  var bookPage = document.querySelector("[data-book-code]");
  if (bookPage) {
    var code = bookPage.getAttribute("data-book-code");
    var rec = read("recent", []).filter(function (x) { return x && x.c !== code; });
    rec.unshift({ c: code, t: bookPage.getAttribute("data-book-title") || "", s: bookPage.getAttribute("data-book-subject") || "", st: bookPage.getAttribute("data-book-stage") || "", sc: bookPage.getAttribute("data-book-subjcode") || "", p: bookPage.getAttribute("data-book-pages") || "", v: bookPage.getAttribute("data-book-variant") || "", o: bookPage.getAttribute("data-book-official") === "1", ts: Date.now() });
    write("recent", rec.slice(0, 12));
  }

  /* ---------- reader ---------- */
  var reader = document.getElementById("reader");
  if (reader) {
    var frame = document.getElementById("reader-frame");
    var loading = document.getElementById("reader-loading");
    var fallback = document.getElementById("reader-fallback");
    var lastFocus = null;
    var timer = null;

    function openReader(url, title) {
      lastFocus = document.activeElement;
      reader.hidden = false;
      document.body.style.overflow = "hidden";
      document.getElementById("reader-title").textContent = title || "";
      document.getElementById("reader-open-tab").href = url;
      document.getElementById("reader-download").href = url;
      if (navigator.onLine === false) {
        loading.hidden = true;
        fallback.hidden = false;
        var fb = document.getElementById("reader-fallback-msg");
        if (fb) fb.textContent = "القارئ مفتحش الملف. جرّب زرار «فتح في تاب» أو «تحميل»، أو اتأكد من اتصالك بالنت.";
        frame.src = "about:blank";
        clearTimeout(timer);
        return;
      }
      var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      if (isIOS) {
        // iOS WebKit will not render a PDF inside an iframe: offer the new-tab route straight away
        loading.hidden = true;
        fallback.hidden = false;
        frame.src = "about:blank";
      } else {
        loading.hidden = false;
        fallback.hidden = true;
        frame.src = url;
      }
      var close = document.getElementById("reader-close");
      if (close) close.focus();
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!loading.hidden) { loading.hidden = true; fallback.hidden = false; }
      }, 14000);
    }
    function closeReader() {
      reader.hidden = true;
      document.body.style.overflow = "";
      frame.src = "about:blank";
      clearTimeout(timer);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    frame.addEventListener("load", function () {
      if (frame.src === "about:blank") return;
      clearTimeout(timer);
      loading.hidden = true;
    });
    document.addEventListener("click", function (e) {
      var o = e.target.closest("[data-reader-open]");
      if (o) {
        e.preventDefault();
        openReader(o.getAttribute("data-reader-open"), o.getAttribute("data-reader-title"));
        return;
      }
      if (e.target.closest("#reader-close") || e.target.id === "reader") { closeReader(); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !reader.hidden) closeReader();
    });
    window.siteReader = { open: openReader, close: closeReader };
  }


  /* ---------- share ---------- */
  var shareBox = document.querySelector("[data-share]");
  if (shareBox) {
    var shareUrl = shareBox.getAttribute("data-share-url") || location.href.split("#")[0];
    var shareTitle = shareBox.getAttribute("data-share-title") || document.title;
    var wa = shareBox.querySelector("[data-share-wa]");
    var tg = shareBox.querySelector("[data-share-tg]");
    var copyBtn = shareBox.querySelector("[data-share-copy]");
    var copyLbl = shareBox.querySelector("[data-share-copy-label]");
    if (wa && !/^https:\/\//.test(wa.getAttribute("href") || "")) {
      wa.href = "https://wa.me/?text=" + encodeURIComponent(shareTitle + "\n" + shareUrl);
    }
    if (tg && !/^https:\/\//.test(tg.getAttribute("href") || "")) {
      tg.href = "https://t.me/share/url?url=" + encodeURIComponent(shareUrl) + "&text=" + encodeURIComponent(shareTitle);
    }
    if (copyBtn) {
      var markCopied = function () {
        copyBtn.setAttribute("data-done", "1");
        if (copyLbl) copyLbl.textContent = "اتنسخ";
        toast("لينك الكتاب اتنسخ");
        setTimeout(function () {
          copyBtn.removeAttribute("data-done");
          if (copyLbl) copyLbl.textContent = "نسخ اللينك";
        }, 2200);
      };
      var legacyCopy = function () {
        var t = document.createElement("textarea");
        t.value = shareUrl;
        t.setAttribute("readonly", "");
        t.style.position = "fixed";
        t.style.opacity = "0";
        document.body.appendChild(t);
        t.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        document.body.removeChild(t);
        if (ok) markCopied(); else toast("انسخ اللينك من شريط العنوان: " + shareUrl);
      };
      copyBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(markCopied, legacyCopy);
        } else {
          legacyCopy();
        }
      });
    }
  }

  /* ---------- theme toggle state (a11y) ---------- */
  var themeBtn = document.querySelector("[data-theme-toggle]");
  if (themeBtn) {
    var syncTheme = function () {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      themeBtn.setAttribute("aria-pressed", dark ? "true" : "false");
      themeBtn.setAttribute("aria-label", dark ? "الوضع الليلي شغال — بدّل للوضع النهاري" : "بدّل للوضع الليلي");
    };
    syncTheme();
    themeBtn.addEventListener("click", function () { setTimeout(syncTheme, 0); });
  }
})();
