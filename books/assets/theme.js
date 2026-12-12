(function () {
  try {
    var saved = localStorage.getItem("theme");
    var sys = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    var t = saved === "dark" || saved === "light" ? saved : sys;
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.style.colorScheme = t;
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();
