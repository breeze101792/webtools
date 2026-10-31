(function () {
  var THEME_KEY = "webtools:theme";
  var stored = null;
  try {
    stored = window.localStorage.getItem(THEME_KEY);
  } catch (error) {
    stored = null;
  }
  var theme = stored === "light" || stored === "dark" ? stored : "auto";
  document.documentElement.dataset.theme = theme;
})();
