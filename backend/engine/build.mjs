// Builds ../web/engine from the source of Reactive Resume, MIT, Copyright (c) 2026 Amruth Pillai.
// The result is committed: run this only to move to a newer version, by changing COMMIT.
//   npm ci --ignore-scripts && npm run build
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const COMMIT = "d7c902319476e79859281678d5dfef2f4325ede7";
const here = import.meta.dirname, source = path.join(here, "source"), out = path.join(here, "../web/engine");
const git = (...args) => execFileSync("git", ["-C", source, ...args], { stdio: "inherit" });

if (!existsSync(source)) {
  mkdirSync(source);
  git("init", "-q");
  git("remote", "add", "origin", "https://github.com/reactive-resume/reactive-resume.git");
}
git("fetch", "-q", "--depth", "1", "origin", COMMIT);
git("checkout", "-q", COMMIT);

const resolver = { name: "reactive-resume", setup(b) {
  b.onResolve({ filter: /^@reactive-resume\// }, (a) => {
    const [, name, ...rest] = a.path.split("/"), folder = path.join(source, "packages", name);
    const all = JSON.parse(readFileSync(path.join(folder, "package.json"))).exports;
    const key = rest.length ? "./" + rest.join("/") : ".";
    const wide = Object.keys(all).map((k) => [k, k.split("*")]).find(([, [a, z]]) => z !== undefined && key.startsWith(a) && key.endsWith(z));
    const target = all[key] ?? (wide && all[wide[0]].replace("*", key.slice(wide[1][0].length, key.length - wide[1][1].length)));
    return target ? { path: path.join(folder, target) } : { errors: [{ text: "not exported: " + a.path }] };
  });
  b.onResolve({ filter: /^#react-pdf-renderer$/ }, () => ({ path: path.join(source, "packages/pdf/src/forme/primitives.tsx") }));
  b.onResolve({ filter: /\.wasm\?url$/ }, (a) => ({ path: path.join(here, "node_modules", a.path.replace("?url", "")) }));
} };

rmSync(out, { recursive: true, force: true });
await build({
  entryPoints: { worker: path.join(here, "worker.ts"), editor: path.join(here, "editor.ts"), pages: "pdfjs-dist/legacy/build/pdf.worker.min.mjs" },
  entryNames: "[name]-[hash]", chunkNames: "part-[hash]", assetNames: "[name]-[hash]", outdir: out,
  bundle: true, splitting: true, minify: true, format: "esm", platform: "browser", target: "es2022", jsx: "automatic",
  loader: { ".wasm": "file" }, plugins: [resolver], nodePaths: [path.join(here, "node_modules")],
  legalComments: "none", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error",
});
const named = (name) => readdirSync(out).find((f) => f.startsWith(name + "-") && f.endsWith(".js"));
writeFileSync(path.join(out, "index.js"), `// Written by engine/build.mjs, from Reactive Resume ${COMMIT.slice(0, 8)} (MIT, see LICENSE).
export * from "./${named("editor")}";
export const WORKER = new URL("./${named("worker")}", import.meta.url).href;
export const PAGES = new URL("./${named("pages")}", import.meta.url).href;
`);
copyFileSync(path.join(source, "LICENSE"), path.join(out, "LICENSE"));
