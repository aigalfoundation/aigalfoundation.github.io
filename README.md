# AIGAL Research Foundation website

A content-driven website. **All text, links, people, projects and settings live in the `content/` folder.**
The HTML, CSS and JavaScript only control how things look and behave, so you can change content without touching code.

---

## 1. Preview the website on your Mac

Browsers block content files when you double-click an HTML file, so the site needs a small local web server. Your Mac already has one built in.

1. Open **Terminal** (press Cmd + Space, type *Terminal*, press Return).
2. Go into the website folder. Type `cd ` (with a space), drag the `aigal-website` folder into the Terminal window, then press Return.
3. Start the server:
   ```
   python3 -m http.server 8000
   ```
4. Open **http://localhost:8000** in your browser.
5. After editing a file, refresh the browser to see the change.
6. To stop the server, click on Terminal and press **Ctrl + C**.

---

## 2. Folder map

```
aigal-website/
├── index.html, about.html, …   Page shells (identical, do not hold content)
├── item.html                   Shows any single project, publication, person, policy…
├── page.html                   Shows any extra page: page.html?id=your-page
├── content/                    ← EVERYTHING YOU EDIT IS HERE
│   ├── site.json               Name, tagline, email, address, social links, legal details, preview notice
│   ├── navigation.json         Top menu and footer links
│   ├── collections.json        Defines the lists (projects, publications…) and their fields
│   ├── pages/                  One .json file per page (+ .md files for long text)
│   ├── research/               Research areas: index.json + one .md per area
│   ├── projects/               Projects: index.json + one .md per project
│   ├── knowledge/              Publications, reports, news…: index.json + .md files
│   ├── catalogue/              Datasets, AI models, software, tools
│   ├── team/                   People and team groups
│   ├── programs/               Training and education programs
│   ├── opportunities/          Internships, fellowships, volunteer calls
│   └── policies/               Privacy, terms and other policies
└── assets/
    ├── css/style.css           Design (colours at the top)
    ├── js/app.js               Website engine (no need to edit)
    ├── img/                    Logo, illustrations, icons, team photos (img/team/)
    ├── docs/                   PDFs you want people to download
    └── fonts/                  Typefaces (self-hosted)
```

**Two file types:**
- **JSON** (`.json`) holds short, structured facts: titles, dates, statuses, links. Keep the quotes, commas and brackets exactly as they are. If a page stops loading after an edit, paste the file into https://jsonlint.com to find the mistake (usually a missing or extra comma).
- **Markdown** (`.md`) holds longer writing. `## Heading`, `**bold**`, `*italic*`, `- list item`, `[link text](https://…)`.

---

## 3. Common tasks

### Change the tagline, email, address or social links
Edit `content/site.json`. Social links with an empty `"url": ""` are hidden. Add the address in `"address"`.

### Remove the yellow "Preview website" bar
In `content/site.json`, set `"enabled": false` under `"notice"`.

### Add a project
1. Open `content/projects/index.json` and copy an existing `{ … }` block (mind the comma between blocks).
2. Give it a new, unique `"id"` using lowercase words and hyphens, e.g. `"flood-mapping-dhemaji"`.
3. Fill in the fields. `"status"` can be `Ongoing`, `Completed` or `Planned`. `"domain"` lists research-area ids from `content/research/index.json`.
4. Optional: write the full description in `content/projects/flood-mapping-dhemaji.md` (the file name must match the id).
5. Optional: add `"featured": true` to show it on the home page.

It now appears on the Projects page, in search, on its research area's page, and at `item.html?c=projects&id=flood-mapping-dhemaji`.

### Add a publication, report, policy brief or news item
Same steps in `content/knowledge/`. Set `"type"` (for example `Research article`, `Technical report`, `Policy brief`, `News`). Add `"project"` with a project id to link it to that project. Add downloads with `"links": [{ "label": "Download PDF", "url": "assets/docs/my-report.pdf" }]`.

### Add or change a team member
Edit `content/team/index.json`:
- `"group"` decides where the person appears: `board`, `leadership`, `research`, `advisors` or `members`.
- Put photos in `assets/img/team/` (square, about 600 × 600 px) and set `"photo": "assets/img/team/name.jpg"`. Without a photo, the person's initials are shown.
- Write a biography in `content/team/<id>.md`.
- To rename, add or remove a group, edit the `"groups"` list at the top of the same file.

### Add a dataset, AI model or tool
Edit `content/catalogue/index.json`. `"kind"` (Dataset, AI model, Software, GeoPortal, Dashboard, API…) and `"status"` (Available, Coming soon, Planned) are shown as filters.

### Post an internship or fellowship
Edit `content/opportunities/index.json`. Set `"status": "Closed"` when it ends, or delete the entry.

### Upload documents (certificate, annual report)
Put the PDF in `assets/docs/`, then in `content/pages/transparency.json` replace `"pending": "To be added"` with `"file": "assets/docs/your-file.pdf"`.

### Change the menu
Edit `content/navigation.json`. Items with `"children"` become drop-down menus.

### Add a completely new page
1. Create `content/pages/events.json` (copy `research.json` as a starting point).
2. Link to it as `page.html?id=events` in `navigation.json`.
3. For a cleaner address (`events.html`), copy `about.html` to `events.html` and change `data-page="about"` to `data-page="events"`.

### Page building blocks
Each page file is a list of `"blocks"`. Available block types:

| Block | What it shows |
|---|---|
| `hero` | Large home-page banner with image |
| `page-header` | Title and introduction at the top of a page |
| `prose` | Markdown text from a `file` or `text` |
| `statement` | A large sentence with optional side text |
| `pillars` | Two or three short statements side by side (vision, mission) |
| `features` | A list of items with icons |
| `steps` | A numbered sequence |
| `collection` | A list from a collection (projects, team…); supports `filters`, `limit`, `where`, `groupBy`, `layout` |
| `facts` | A table of facts (`"source": "legal"` uses site.json) |
| `documents` | Downloadable documents |
| `faq` | Questions and answers |
| `contact` | Contact details and form |
| `search` | Site search |
| `cta` | Dark call-to-action band with buttons |

Add `"tint": true` to any block for a shaded background, and `"anchor": "name"` to link to it with `page.html#name`.

Icons available for `"icon"`: climate, ai, satellite, model, agriculture, policy, data, code, map, dashboard, api, docs, book, news, people, school, handshake, fund, mail, location, phone, globe, water, shield.

### Add a new kind of list (e.g. Events)
Add an entry to `content/collections.json` (copy `programs`), create the folder `content/events/` with an `index.json`, and show it on any page with `{ "type": "collection", "collection": "events" }`.

---

## 4. Contact form

Without settings, the form opens the visitor's email app with the message filled in, addressed to the official email.
To receive messages directly, create a free form at https://formspree.io, then put its address in `content/site.json`:
```
"formEndpoint": "https://formspree.io/f/xxxxxxx"
```

---

## 5. Publish on GitHub Pages

1. Create a GitHub account and a new **public** repository, for example `aigal-website`.
2. Upload all files in this folder, including the hidden `.nojekyll` file. With the GitHub Desktop app, simply copy the folder into the repository and commit.
3. In the repository go to **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch **main**, folder **/(root)**, then **Save**.
4. After a minute the site is live at `https://<your-username>.github.io/aigal-website/`.

**Use aigal.org:** in **Settings → Pages → Custom domain**, enter `aigal.org` and save. At your domain registrar, add the DNS records GitHub shows (four `A` records for the root domain and a `CNAME` for `www`). Tick **Enforce HTTPS** once it is available. Then update the address in `sitemap.xml` and `robots.txt`.

---

## 6. Design

- Colours and fonts: top of `assets/css/style.css` (`--forest`, `--teal`, `--amber`; dark-mode values below them).
- Logo: `assets/img/logo-mark.svg` (website version, adapts to light and dark backgrounds), `logo-full.svg` (logo with name), `favicon.svg`, `app-icon-512.png`.
- The full set of logo files (colour, dark, one-colour, stacked, with tagline, app icon) is in the separate AIGAL-brand package.
- The logo is an eagle (GAL) whose wing wraps around the Earth. Colours carry meaning: amber = sun and climate, green = nature, teal with circuit lines = technology and AI, blue = Earth and water, leaf = sustainability.
- Illustrations in `assets/img/` were generated for AIGAL and can be used freely.

---

## 7. Before going public: checklist

- [ ] Replace sample projects, publications and team profiles (search for "Sample" and "Name to be added")
- [ ] Add the registered office address in `site.json`
- [ ] Add director biographies and photos
- [ ] Add social media links
- [ ] Have the policy pages reviewed by a legal adviser
- [ ] Upload the Certificate of Incorporation and other documents you choose to publish
- [ ] Turn off the preview notice in `site.json`
- [ ] Update `sitemap.xml` with your final web address
