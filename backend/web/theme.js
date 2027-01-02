(function (root) {
  var saved, menu;
  try { saved = localStorage.getItem("theme"); menu = localStorage.getItem("menu"); } catch (e) { /* stockage refusé */ }
  root.classList.toggle("dark", saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("slim", menu === "slim");
})(document.documentElement);
