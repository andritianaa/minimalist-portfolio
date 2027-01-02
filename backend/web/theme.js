(function (root) {
  var saved;
  try { saved = localStorage.getItem("theme"); } catch (e) { /* stockage refusé */ }
  root.classList.toggle("dark", saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
})(document.documentElement);
