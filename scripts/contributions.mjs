// Écrit content/github.json : les contributions publiques d'un compte GitHub,
// une valeur par jour et par année. Aucune clé n'est nécessaire.
//   node scripts/contributions.mjs <compte> [première année]
import { writeFile } from "node:fs/promises";

const [user, since] = process.argv.slice(2);
const today = new Date().toISOString().slice(0, 10);
const last = Number(today.slice(0, 4));
const first = since ? Number(since) : last - 5;

if (!user || !/^[a-z\d-]+$/i.test(user) || !(first >= 2008 && first <= last)) {
  console.error("Usage: node scripts/contributions.mjs <github-username> [first-year]");
  process.exit(1);
}

async function readYear(year) {
  const res = await fetch(`https://github.com/users/${user}/contributions?from=${year}-01-01&to=${year}-12-31`);
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${user}, ${year}`);
  const page = await res.text();
  const dates = new Map(
    [...page.matchAll(/data-date="(\d{4}-\d{2}-\d{2})" id="(contribution-day-component-\d+-\d+)"/g)].map((m) => [m[2], m[1]]),
  );
  const days = [];
  for (const [, id, count] of page.matchAll(/for="(contribution-day-component-\d+-\d+)"[^>]*>\s*(No|[\d,]+) contributions?/g)) {
    const date = dates.get(id);
    if (date?.startsWith(String(year)) && date <= today) days.push([date, Number(count.replace(/,/g, "")) || 0]);
  }
  if (!days.length) throw new Error(`No calendar found for ${year}: GitHub may have changed its page`);
  return days.sort(([a], [b]) => a.localeCompare(b)).map(([, n]) => n);
}

const calendar = {};
for (let year = first; year <= last; year++) calendar[year] = await readYear(year);
await writeFile(new URL("../content/github.json", import.meta.url), JSON.stringify(calendar) + "\n");
for (const [year, days] of Object.entries(calendar)) console.log(year, days.reduce((a, b) => a + b, 0));
