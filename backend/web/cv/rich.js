import { h, openDialog } from "../dom.js";

const KEEP = new Set(["P", "BR", "STRONG", "EM", "U", "S", "MARK", "A", "UL", "OL", "LI", "H3", "HR"]);
const AS = { B: "STRONG", I: "EM", STRIKE: "S", DEL: "S", INS: "U", DIV: "P", H1: "H3", H2: "H3", H4: "H3", H5: "H3", H6: "H3" };
const SAFE = /^(https?:|mailto:|tel:)/i;

/** Recopie un texte mis en forme en ne gardant que ce qu'un CV sait afficher. */
export function clean(from, to) {
  for (const node of from.childNodes) {
    if (node.nodeType === 3) to.append(node.nodeValue);
    if (node.nodeType !== 1 || ["SCRIPT", "STYLE", "TEMPLATE"].includes(node.tagName)) continue;
    const tag = AS[node.tagName] ?? node.tagName;
    if (!KEEP.has(tag)) { clean(node, to); continue; }
    const el = document.createElement(tag);
    if (tag === "A") {
      const href = node.getAttribute("href") ?? "";
      if (!SAFE.test(href)) { clean(node, to); continue; }
      el.setAttribute("href", href);
    }
    if (tag === "P" && ["center", "right", "justify"].includes(node.style.textAlign)) el.style.textAlign = node.style.textAlign;
    clean(node, el);
    to.append(el);
  }
  return to;
}
const read = (html) => new DOMParser().parseFromString(html ?? "", "text/html").body;

export function rich(value, label, change) {
  const box = h("div", { class: "rich-text", contenteditable: "true", role: "textbox", "aria-multiline": "true", "aria-label": label });
  clean(read(value), box);
  const send = () => {
    const copy = clean(box, document.createElement("div"));
    change(copy.textContent.trim() ? copy.innerHTML : "");
    paint();
  };
  const run = (name, arg) => { box.focus(); document.execCommand(name, false, arg); send(); };
  const around = (tag) => {
    let node = getSelection().anchorNode;
    while (node && node !== box) { if (node.nodeName === tag) return node; node = node.parentNode; }
    return null;
  };
  const mark = () => {
    const on = around("MARK"), range = getSelection().rangeCount && getSelection().getRangeAt(0);
    if (on) on.replaceWith(...on.childNodes);
    else if (range && !range.collapsed) { const m = h("mark"); m.append(range.extractContents()); range.insertNode(m); }
    send();
  };
  const align = (side) => {
    const p = around("P");
    if (!p) return;
    p.style.textAlign = p.style.textAlign === side ? "" : side;
    send();
  };
  const link = () => {
    const on = around("A"), range = getSelection().rangeCount ? getSelection().getRangeAt(0).cloneRange() : null;
    const input = h("input", { type: "url", value: on?.getAttribute("href") ?? "https://", "aria-label": "Adresse du lien" });
    const dialog = h("dialog", { class: "ask" }, h("h2", {}, "Lien"), h("form", { method: "dialog", class: "stack" }, input,
      h("div", { class: "ends" }, on ? h("button", { class: "btn", value: "off" }, "Retirer") : null, h("button", { class: "btn main", value: "ok" }, "Valider"))));
    openDialog(dialog, () => {
      if (!range || !dialog.returnValue) return;
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      if (dialog.returnValue === "off") on.replaceWith(...on.childNodes);
      else if (on) on.setAttribute("href", input.value);
      else if (range.collapsed) range.insertNode(h("a", { href: input.value }, input.value));
      else document.execCommand("createLink", false, input.value);
      send();
    });
  };
  const TOOLS = [["G", "Gras", () => run("bold"), "STRONG,B"], ["I", "Italique", () => run("italic"), "EM,I"], ["S", "Souligné", () => run("underline"), "U"], ["B", "Barré", () => run("strikeThrough"), "S,STRIKE"], ["Surligné", "Surligné", mark, "MARK"],
    ["• Liste", "Liste à puces", () => run("insertUnorderedList"), "UL"], ["1. Liste", "Liste numérotée", () => run("insertOrderedList"), "OL"], ["Lien", "Lien", link, "A"],
    ["Centrer", "Centrer", () => align("center")], ["Justifier", "Justifier", () => align("justify")], ["Effacer", "Effacer la mise en forme", () => run("removeFormat")]];
  const bar = h("div", { class: "rich-bar", role: "toolbar", "aria-label": "Mise en forme" }, TOOLS.map(([text, name, act, tags]) =>
    h("button", { type: "button", title: name, "aria-label": name, "data-tags": tags, onmousedown: (e) => e.preventDefault(), onclick: act }, text)));
  const paint = () => { for (const b of bar.children) if (b.dataset.tags) b.setAttribute("aria-pressed", String(b.dataset.tags.split(",").some(around))); };
  box.addEventListener("focus", () => document.execCommand("defaultParagraphSeparator", false, "p"));
  box.addEventListener("input", send);
  box.addEventListener("keyup", paint);
  box.addEventListener("mouseup", paint);
  box.addEventListener("paste", (event) => {
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const copy = html ? clean(read(html), document.createElement("div")).innerHTML : null;
    document.execCommand(copy ? "insertHTML" : "insertText", false, copy ?? event.clipboardData.getData("text/plain"));
  });
  return h("div", { class: "rich" }, bar, box);
}
