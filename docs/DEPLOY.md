# Deploy this portfolio

This is how [andritiana.vercel.app](https://andritiana.vercel.app) runs: the site on Vercel, and the API with its back office on a small Linux server. You can run your own copy the same way.

```
visitor ──> Vercel (the site, Next.js)
                │  reads the content, at most once a minute
                ▼
you ──────> your server: HTTPS proxy ──> API and back office (Go) ──> PostgreSQL
```

Everything you see on the site lives in the database and is edited in the back office: texts, projects, pictures, CV, colours, menu and button labels, languages, visible sections, GitHub account, city, share images, and the 2026 edition. Environment variables only say where things are.

## What you need

- A GitHub account and a [Vercel](https://vercel.com) account; the free plans are enough
- A Linux server with Docker and nginx
- A domain or subdomain pointing at that server, called `api.example.com` below

No server? Do steps 1 and 5 only: see [Without the API](#without-the-api).

## 1. Get the code

Fork the repository, then clone your fork:

```sh
git clone https://github.com/YOUR-NAME/minimalist-portfolio.git
cd minimalist-portfolio
```

The code is under the MIT license. My texts, photos, project images and CV are not: replace them with yours before going online (step 6).

## 2. Start the API

On the server, in the `backend` folder:

```sh
cd backend
cp .env.example .env
openssl rand -hex 24      # a password for the database
nano .env
```

| Variable | What to write |
| --- | --- |
| `DB_PASSWORD` | The password you just generated. Required. Choose it before the first start: changing it later means changing it in PostgreSQL too |
| `SITE_URL` | The address of your site, such as `https://your-name.vercel.app`. Visits sent from any other address are refused |
| `EXTRA_ORIGIN` | A second address of the same site, such as `https://www.example.com`. Optional |
| `PORT` | The port the API listens on, on this machine only. `8080` by default |

You may not know your Vercel address yet. Keep the default and come back after step 5.

```sh
docker compose up -d --build
curl http://127.0.0.1:8080/healthz      # answers ok
```

The first start creates the tables and publishes `backend/seed/content.json`, so the site has something to show.

Prefer to run the Go program without Docker? See [The API without Docker](#the-api-without-docker), then come back to step 4.

## 3. Create your account

There is no default password. Write yours in a file, so that it does not stay in the shell history, then delete the file:

```sh
nano password.txt
docker compose exec -T api /portfolio set-password you@example.com < password.txt
rm password.txt
```

The same command changes the password if you lose it. It signs every device out.

## 4. Put HTTPS in front

The sign-in cookie only travels over HTTPS, so this step is required online. Create `/etc/nginx/sites-available/portfolio`:

```nginx
server {
    listen 80;
    server_name api.example.com;
    client_max_body_size 13m;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```sh
sudo ln -s /etc/nginx/sites-available/portfolio /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.example.com
```

- `X-Real-IP` is required: sign-in attempts are limited by that address.
- `client_max_body_size` lets pictures and CVs through.
- Behind Cloudflare, visits also show their country. Have nginx restore the visitor's address with `set_real_ip_from` and `real_ip_header CF-Connecting-IP`, or everyone shares Cloudflare's.

Open `https://api.example.com/admin/` and sign in.

## 5. Put the site on Vercel

1. On Vercel, choose **Add New, Project** and import your fork. Keep the detected settings: the root of the repository, Next.js.
2. Add the environment variables:

   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_API_URL` | `https://api.example.com`. Leave it out to run without the API |
   | `NEXT_PUBLIC_SITE_URL` | Your own domain, if you have one. Leave it out to use the address Vercel gives you |

3. Press **Deploy**.
4. Back on the server, write the final address of the site in `SITE_URL`, then run `docker compose up -d`.

These two variables are read when the site is built: after changing one, redeploy.

## 6. Make it yours

Everything below is in the back office (its interface is in French). Changes are saved as a draft, and **Publier** puts them online within a minute.

| Page | What you change |
| --- | --- |
| Projets, Parcours, Outils, Communautés, Publications | The lists of the site, with their pictures |
| Ouverture, Présentation, L'IA et moi | Your name, your job, who you are |
| Contact et CV | Email, phone, WhatsApp, the CV, and the picture of it that Ctrl+P prints |
| Affichage | The languages of the site (18 to choose from) and the default one, light and dark themes or only one of them, and which sections are shown |
| Couleurs | Every colour, light and dark, with a preview and a warning when a text would be hard to read |
| Textes de l'interface | The menu, the buttons and the small sentences |
| GitHub et lieu | The GitHub account drawn as a landscape, its first year, your time zone, city and country, the tab icon |
| Google et partages | Title, description and share image (1200 × 630) |
| Édition 2026 | The older portfolio at `/2026`. To hide its link, empty « Lien vers l'ancienne édition » in GitHub et lieu |

**Languages.** A visitor reads the site in the language of their browser when you offer it, and in your default language otherwise. Adding a language translates the menu and the buttons for you; your own texts start empty, and each empty text shows in the default language until you write it. Removing a language keeps its texts in case you add it back.

Your pictures go in **Fichiers**, or straight into a field. The pictures in `public/` are only the ones the starting content points to.

Contributions come from the public calendar of the GitHub account, with no key. They are read every six hours, and again when you publish.

To start a **new** installation from your own content, edit `content/site.json`, copy it over `backend/seed/content.json`, and do it before step 2. Both files must stay identical.

## The API without Docker

The API is one Go program that holds its own back office, next to a PostgreSQL database. You need Go 1.27 and PostgreSQL 16 or later on the server.

```sh
cd backend
CGO_ENABLED=0 go build -trimpath -tags timetzdata -ldflags "-s -w" -o portfolio .
sudo install portfolio /usr/local/bin/portfolio
sudo useradd --system --no-create-home portfolio
sudo -u postgres createuser --pwprompt portfolio
sudo -u postgres createdb --owner portfolio portfolio
```

Write the settings in `/etc/portfolio.env`, readable by root only (`sudo chmod 600 /etc/portfolio.env`):

```sh
DATABASE_URL=postgres://portfolio:YOUR-PASSWORD@127.0.0.1:5432/portfolio
SITE_URL=https://your-name.vercel.app
MEDIA_DIR=/var/lib/portfolio/media
LISTEN=127.0.0.1:8080
```

Then the service, in `/etc/systemd/system/portfolio.service`:

```ini
[Unit]
Description=Portfolio API
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
EnvironmentFile=/etc/portfolio.env
ExecStart=/usr/local/bin/portfolio
User=portfolio
StateDirectory=portfolio
Restart=always
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now portfolio
curl http://127.0.0.1:8080/healthz      # answers ok
sudo systemd-run --pipe --wait -p EnvironmentFile=/etc/portfolio.env portfolio set-password you@example.com < password.txt
```

To update, build again, replace the program, then `sudo systemctl restart portfolio`. Back up with `pg_dump -Fc portfolio` and a copy of `/var/lib/portfolio/media`.

## Without the API

Leave `NEXT_PUBLIC_API_URL` empty. The site then reads `content/site.json` and `content/github.json`, measures no visit, and every change is a commit. Refresh the contributions with:

```sh
node scripts/contributions.mjs YOUR-GITHUB-NAME 2021
```

## Work on it locally

```sh
yarn install
cp .env.example .env.local
yarn dev                  # http://localhost:3000
```

To use the back office locally too, start the API as in step 2, set `NEXT_PUBLIC_API_URL=http://localhost:8080` in `.env.local`, and open `http://localhost:8080/admin/`.

## Update

```sh
git pull
cd backend && docker compose up -d --build
```

Update the server first, then push to your fork so that Vercel rebuilds the site. Tables update by themselves, and content written before a new field existed receives its starting value. Nothing you wrote is changed.

## Back up and restore

Two things matter: the database and the uploaded files. Run this every day, from the `backend` folder, and keep a copy on another machine:

```sh
docker compose exec -T db pg_dump -U portfolio -Fc portfolio > portfolio.dump
docker compose exec -T api tar cf - -C /data media > media.tar
```

To restore them on a new server, after steps 1 and 2:

```sh
docker compose stop api
docker compose exec -T db pg_restore -U portfolio -d portfolio --clean --if-exists --no-owner < portfolio.dump
docker compose up -d api
docker compose exec -T api tar xf - -C /data < media.tar
```

## When something is wrong

| What you see | Where to look |
| --- | --- |
| Changes do not appear on the site | Did you press Publier? Is `NEXT_PUBLIC_API_URL` set on Vercel, and was the site redeployed after setting it? |
| Uploaded pictures do not show | Same variable: the site only accepts pictures from that address |
| No visit is counted | `SITE_URL` must be the exact address of the site, with `https://` and no final slash |
| Sign-in works but you are asked again | The back office must be opened over HTTPS, or on `localhost` |
| The landscape is empty | Check the GitHub account in GitHub et lieu, then `docker compose logs api` |
