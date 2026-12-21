# ЭЕШ Нийгэм: Нийгмийн ухааны ЭЕШ бэлтгэл

Mobile-first Mongolian (Cyrillic) prep site. Next.js 14 (App Router), Tailwind CSS, no database, free on Vercel.
All questions live in JSON files you edit yourself. No UI code changes needed.

## Run locally

```bash
npm install
npm run validate   # checks every JSON file in /data (also runs before `npm run build`)
npm run dev        # http://localhost:3000
```

Needs Node 18.17+ and internet on the first run (Manrope is fetched from Google Fonts by `next/font`).
To test on your phone, open `http://<your-computer-ip>:3000` on the same Wi-Fi.

## Folder structure

```
app/
  page.js                          Landing: hero + playable sample + pricing
  exams/page.js                    Study Hub, "Тест" tab open
  practice/page.js                 Study Hub, "Дасгал" tab open
  exam/[id]/page.js                Exam engine for /data/exams/<id>.json
  practice/[topic]/[difficulty]/   Drill engine (difficulty = easy | medium | hard)
  unlock/page.js                   Manual payment + access code
components/
  Hub.js        Tabs, filters, topic pills, expandable difficulty cards, progress bars
  Quiz.js       Progress bar, timer, A–E options, image slot, score, wrong-only filter, retry
  Gate.js       Locks non-free sets unless a plan is active
  UnlockForm.js Payment instructions + code redemption
  HeroSample.js Playable sample question on the landing page
config/
  topics.json   The 6 Сэдэв (id, name, emoji). Add a topic here.
  access.js     Plans/prices, bank details, ACCESS_CODES
  site.js       Site name, difficulty labels/colours
data/
  exams/2026-A.json
  exercises/international-relations.json
lib/            content.js (reads /data, server), storage.js (localStorage), format.js
scripts/validate-content.mjs
public/         manifest.json, icons/, images/
```

## JSON schemas

### Exam: `data/exams/<id>.json` (filename must equal `id`)

```json
{
  "id": "2026-A",
  "year": 2026,
  "variant": "A",
  "title": "ЭЕШ 2026, Нийгмийн ухаан, А хувилбар",
  "durationMinutes": 40,
  "free": true,
  "questions": [
    {
      "id": "q1",
      "topic": "sociology",
      "text": "Асуултын текст?",
      "image": "/images/graph-1.svg",
      "imageAlt": "Графикийн товч тайлбар",
      "options": ["A-гийн текст", "B", "C", "D", "E"],
      "answer": "B",
      "explanation": "Яагаад B зөв болохыг тайлбарла."
    }
  ]
}
```

| Field | Required | Notes |
|---|---|---|
| `id` | yes | Same as filename without `.json`. Used in the URL `/exam/2026-A`. |
| `year` | yes | Number. Drives the **Он** filter. |
| `variant` | yes | String ("A", "B", "1"…). Drives the **Хувилбар** filter. |
| `title` | yes | Shown on cards and in the quiz header. |
| `durationMinutes` | no | Adds a countdown (auto-finishes at 0). Omit/`null` for a count-up stopwatch. |
| `free` | no | `true` = open to everyone. Anything else is locked until a plan is active. |
| `questions[].id` | yes | Unique within the file. |
| `questions[].topic` | no | A topic `id` from `config/topics.json`. Drives the **Сэдэв** filter and the per-topic score. |
| `questions[].text` | yes | Line breaks (`\n`) are kept. |
| `questions[].image` | no | `null` or a path under `public/` (e.g. `/images/x.png`). Shown between question and options. |
| `questions[].imageAlt` | no | Alt text for screen readers. |
| `questions[].options` | yes | 2–5 strings. Letters A–E are assigned by position. |
| `questions[].answer` | yes | One letter, must exist (with 3 options only A–C are valid). |
| `questions[].explanation` | recommended | Shown as **Тайлбар**. |

### Exercise set: `data/exercises/<topicId>.json` (one file per Сэдэв)

```json
{
  "topicId": "international-relations",
  "topic": "Олон улсын харилцаа",
  "levels": {
    "EASY":   { "free": true,  "description": "…", "questions": [ { "id": "e1", "text": "…", "image": null, "options": ["…","…","…","…","…"], "answer": "B", "explanation": "…" } ] },
    "MEDIUM": { "free": false, "questions": [ ] },
    "HARD":   { "free": false, "questions": [ ] }
  }
}
```

| Field | Required | Notes |
|---|---|---|
| `topicId` | yes | Same as filename. Should match an `id` in `config/topics.json`. |
| `topic` | no | Display name, only used if the id is not in `topics.json`. |
| `levels` | yes | Keys must be exactly `EASY`, `MEDIUM`, `HARD`. Missing levels show "удахгүй". |
| `levels.X.free` | no | `true` = this level is open to everyone. |
| `levels.X.questions[]` | yes | Same fields as exam questions (`topic` is not needed). `id` must be unique in the level and **stable**: progress is saved per `id`. |

Practice progress ("3/5" bars) is stored in the visitor's `localStorage`. Changing an `id` makes that question count as not done.

## Add content yourself

**New exam:** copy `data/exams/2026-A.json` → `2026-B.json`, change `id`, `variant`, questions. Save, `npm run validate`, commit.

**New exercise topic:** copy `international-relations.json` → `sociology.json` (id from `config/topics.json`: `sociology`, `culture`, `economics`, `law`, `politics`). Set `topicId` to match the filename. The topic pill switches from "удахгүй" to active automatically.

**New topic not in the list:** add `{ "id": "psychology", "name": "Сэтгэл судлал", "emoji": "🧠" }` to `config/topics.json`, then add `data/exercises/psychology.json`.

**Images:** put the file in `public/images/` and reference it as `"/images/name.png"`.

**Prices, bank details, codes:** edit `config/access.js`.

Files starting with `_` are ignored (handy for drafts: `_draft.json`).
`npm run validate` reports broken JSON, wrong answer letters, duplicate ids, missing images. The build fails on errors, so a typo cannot reach production.

## Manual paid unlock (MVP flow)

1. Visitor opens `/unlock`, picks a plan, sees bank details and the transfer note.
2. They pay and send the receipt via the contact link (`PAYMENT.contactUrl`).
3. You reply with a code from `ACCESS_CODES` (e.g. `SOC-3M-K7Q2`).
4. They enter it. The site saves `{ planType, expiresAt, code }` in `localStorage`; every locked set opens until `expiresAt`.

To sell a code: add a line to `ACCESS_CODES` (`'SOC-3M-K7Q2': '3m'`), push, wait ~1 min for Vercel. **Replace the `DEMO-*` codes before launch.**
Redeeming the same code twice on one device does not extend the plan. A code can still be used on other devices.

### Limits of this MVP (be aware)

- Codes and locked questions ship to the browser, so a technical user could find them. Fine for a friends-and-classmates launch, not for strong protection.
- Access is per device/browser. Clearing site data removes it (they re-enter the same code).
- When you outgrow it: move codes to a server route or Supabase and serve locked JSON only after a server check.

## PWA ("Add to Home Screen")

`public/manifest.json`, icons in `public/icons/`, viewport and theme colour are set in `app/layout.js`. No service worker, so it is not offline. iPhone: Safari → Share → Add to Home Screen. Android: Chrome menu → Install app. Replace the icons with your logo (192×192, 512×512, 180×180 PNG).

## Deploy to Vercel (free)

1. Push this folder to a new GitHub repo (`git init && git add . && git commit -m "init"`, then create the repo on github.com and push).
2. vercel.com → **Add New → Project** → import the repo. Framework is detected as Next.js. Leave defaults, no environment variables.
3. Click **Deploy**. You get `https://<name>.vercel.app`.
4. Every `git push` redeploys. Editing a JSON file on github.com in the browser also works.
5. Custom domain: Project → Settings → Domains.

CLI alternative: `npm i -g vercel && vercel --prod`.
