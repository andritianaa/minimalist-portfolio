# Minimalist Portfolio

A portfolio in English and French, built with Next.js. Your GitHub contributions become the landscape at the top of the page, and everything else comes from one JSON file.

**[See it live](https://andritiana.vercel.app)**

You can reuse it for your own portfolio: no database, no account and no API key are needed.

## What you get

- **Two languages**, chosen from the visitor's browser, with a menu to switch
- **Light and dark themes**, following the visitor's device until they choose
- **A GitHub landscape**: one ridge per year, one point per day
- **Projects, career, tools, community and posts**, all read from `content/site.json`
- **Your CV** behind a button, and on paper when someone presses Ctrl+P
- **Search and sharing**: share images, sitemap, robots.txt and structured data
- **Optional content API**, if you want to edit the site without redeploying it

## Get started

You need Node.js 20 or later and Yarn.

```bash
git clone https://github.com/andritianaa/minimalist-portfolio.git
cd minimalist-portfolio
yarn install
cp .env.example .env.local
yarn dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

Every variable is optional. Without any of them, the site works and reads the files in `content/`.

| Variable | What it does | When it is empty |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public address of your site, such as `https://jane.dev`. Used for share images, canonical links, the sitemap and robots.txt. | On Vercel, your project's production domain. Elsewhere, `http://localhost:3000`. |
| `NEXT_PUBLIC_API_URL` | Address of a content API, such as `https://api.jane.dev`. See [Content API](#content-api-optional). | The site reads `content/`, sends nothing anywhere, and hides the sentence about visit measurement. |
| `ANALYZE` | Set it to `true` for one build to see what the JavaScript bundles contain: `ANALYZE=true yarn build`. | No report. |

Locally, put them in `.env.local`. On Vercel, add them in **Settings > Environment Variables**, then redeploy: they are read when the site is built. Names starting with `NEXT_PUBLIC_` are visible in the browser, so never put a secret in them.

## Make it yours

The repository contains my own texts, photos and CV. Replace all of them before you publish.

1. **Texts.** Edit `content/site.json`. It has two parts, `fr` and `en`, with the same shape: change both.

   | Key | Content |
   | --- | --- |
   | `hero` | Name, role, opening sentence, status |
   | `contact` | Email, phone, WhatsApp, path to the CV |
   | `about` | Introduction and strengths |
   | `work` | Projects. `featured: true` puts one forward |
   | `craft` | The comparison between two years of contributions |
   | `journey` | Career, year by year |
   | `stack` | Tools and spoken languages |
   | `community`, `posts` | Events, photos and articles |
   | `socials`, `seo` | Links, page title and description |

   In the texts, `{total}` and `{2026}` are replaced with your real number of contributions.

2. **GitHub contributions.** This command reads your public calendar and writes `content/github.json`. Run it again whenever you want fresh numbers.

   ```bash
   node scripts/contributions.mjs your-username 2021
   ```

   If your first year is not 2021, change "Since 2021" and "Depuis 2021" in `lib/labels.ts`.

3. **Images and CV**, in `public/`:

   | File | Use |
   | --- | --- |
   | `projets/`, `galerie/`, `publications/` | Pictures named in `content/site.json` |
   | `og/2027-en.jpg`, `og/2027-fr.jpg` | Share images, 1200 x 630 |
   | `CV-*.pdf` | Your CV, at the path set in `contact.cv` |
   | `cv-print-en.webp`, `cv-print-fr.webp` | Picture of the CV, printed from the browser's menu |

   Images are cached for a year: give a changed image a new name.

4. **Location.** The city and country given to search engines are in `app/(site)/[lang]/layout.tsx` (`addressLocality`, `addressCountry`).

5. **Colours and type.** They are at the top of `app/(site)/site.css`.

6. **The 2026 edition.** My previous portfolio is still served at `/2026`. To remove it, delete the `app/2026` folder and the paragraph with the class `foot-old` in `components/site/contact.tsx`.

## Deploy

On [Vercel](https://vercel.com/new), import your copy of the repository and deploy: there is nothing to configure. On any other host that runs Node.js, set `NEXT_PUBLIC_SITE_URL`, then:

```bash
yarn build
yarn start
```

## Content API (optional)

My own site reads its content from a small API with a back office, which is not part of this repository. You can write your own: the site only needs these routes.

| Route | Role |
| --- | --- |
| `GET /v1/content` | Returns `{ "content": { "fr": {…}, "en": {…} } }`, in the shape of `content/site.json`. Read at most once a minute. |
| `GET /v1/github` | Returns the calendar, in the shape of `content/github.json`. Read at most once an hour. |
| `POST /v1/collect` | Receives a visit or an action as JSON: `kind`, `target`, `visitor`, `path`, `lang`, `referrer`. Must allow your site's origin (CORS). |
| `GET /media/{file}` | Serves images and files whose path starts with `/media/` in the content. |

`visitor` is a random number kept in the visitor's browser. Nothing is sent for visitors who refuse in the footer, or whose browser asks not to be tracked.

## Built with

[Next.js 15](https://nextjs.org), [React 19](https://react.dev), [TypeScript](https://www.typescriptlang.org) and [Tailwind CSS 4](https://tailwindcss.com).

## License

The code is under the [MIT license](LICENSE): use it, change it and publish it, for free, as long as you keep the copyright notice.

The license does not cover my personal content: the texts in `content/`, and the photos, project images, share images and CV in `public/`. Replace them with your own. Brand logos belong to their owners.
