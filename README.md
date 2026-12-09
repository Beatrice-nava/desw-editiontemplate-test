# Your semantic digital edition

This repository is the starting point for your final project in **Digital Editions and Semantic Web** (University of Vienna, winter term 2026). It is a complete, working edition website. You replace the sample files with your own, and the site rebuilds itself.

It already contains a **sample edition**, *Two Accounts of a Ghost-Story Contest*: two short texts about the origins of *Frankenstein* (the Preface of 1818 and Mary Shelley's Introduction of 1831). Look at it first, published and as files. Every sample file has comments that explain what each part does.

---

## 1. Make your own copy (once, about 10 minutes)

1. Sign in to GitHub. On this repository's page, click **Use this template → Create a new repository**.
2. Choose a short repository name without spaces (e.g. `kafka-letters`), make it **Public**, and click **Create repository**.
3. In your new repository, go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, then branch **main** and folder **/ (root)**, and click **Save**.
4. Wait one or two minutes, then reload the page. GitHub shows your site's address:
   `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`
   Open it: you should see the sample edition, now published by you.

> The site runs entirely in the reader's browser: no server, no database, no installation.
> Every time you change a file on GitHub, the site updates by itself within a minute or two.

## 2. What is in the repository

| File or folder | What it is | Do you change it? |
|---|---|---|
| `edition.json` | Title, your name, licence, your list of documents, your namespace | **Yes, first** |
| `data/tei/*.xml` | One TEI file per document | **Yes**: replace the samples |
| `data/tei/entities.xml` | Your lists of persons, places and works | **Yes** |
| `data/edition.ttl` | Your knowledge graph, in Turtle | **Yes** |
| `data/queries.rq` | Your research questions and their SPARQL queries | **Yes** |
| `about.html` | The About page: credits, editorial principles | **Yes**: the text between the marked lines |
| `img/` | Your facsimile images, if their licence allows | If you have images |
| `*.html` (other pages), `404.html`, `assets/` | The website itself (`404.html` makes your identifiers open their pages) | No |

## 3. Replace the sample with your edition

Work in this order. After each step, open your site's **Check** page (link at the bottom of every page): it tells you what is missing.

### Step 1 · `edition.json`
Fill in `title`, `subtitle`, `editor`, `institution`, `year`, `intro` and `licence`. Set `baseIRI` to your site's address followed by `id/`:

```json
"baseIRI": "https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/id/"
```

This matters: with it, every identifier in your graph is also a web address. `…/id/Byron` opens Byron's page on your site, so others can cite and link your entities.

List your documents in reading order. The `id` is the TEI file name without `.xml`:

```json
"documents": [
  { "id": "letter-1820-03-04", "file": "data/tei/letter-1820-03-04.xml" },
  { "id": "letter-1820-05-17", "file": "data/tei/letter-1820-05-17.xml" }
]
```

JSON is strict: every entry except the last ends with a comma, and all text is in "double quotes".

### Step 2 · Your TEI files
One file per document in `data/tei/`. Follow the sample:
- a complete `teiHeader`: source, your name as editor, licence;
- a `<facsimile><graphic url="…"/></facsimile>` with a link to the facsimile. A link ending in `.jpg`, `.png` or `.webp` is shown as an image; anything else as a link. For your own images, put them in `img/` and write `url="img/page1.jpg"`;
- people, places and works marked up with `ref="entities.xml#ID"`;
- omitted passages marked with `<gap/>`, editorial notes with `<note>`;
- themes on the paragraphs they apply to, with `ana="entities.xml#theme-ID"` (several themes separated by a space). The site highlights them, lists them on each theme's page, and turns them into triples you can query.

### Step 3 · `entities.xml`
Every `ID` you use in a `@ref` needs an entry here (`<person xml:id="ID">`, `<place>`, `<bibl>`), with an `<idno type="wikidata">` wherever one exists. Every theme you use in `@ana` needs a `<category xml:id="ID">` in the `<taxonomy>` of the header.

### Step 4 · `edition.ttl`
1. Change the `ed:` prefix to the same address as `baseIRI`.
2. Describe every document, person, place and work, **using exactly the same IDs** as in your TEI (`ed:ID`).
3. Link people and places to Wikidata or the GND with `schema:sameAs`.
4. Declare your own terms in RDFS, and record at least one interpretation with its source.
   Build a SKOS scheme for one dimension your edition really needs (6+ concepts), with the **same ids** as the categories in `entities.xml`, and map at least one concept to an external vocabulary (`skos:closeMatch` or `exactMatch` to Wikidata, the GND, the Getty AAT…). If your corpus has no need for thematic indexing, argue that in the report instead.
5. Put your name in `ed:editor` (section 6 of the sample) and keep `prov:wasAttributedTo ed:editor` on your interpretations: it records who made each claim.

Look at your graph on the site's **Graph** page: every node is a resource, every arrow a triple. Click a node to open its page, or open `graph.html?id=ID` to see one entity and its neighbours.

The sample shows each of these, section by section. Validate the file before you commit (e.g. with the Turtle validator from class). If it has a syntax error, every page of the site shows the error and its line number.

### Step 5 · `queries.rq`
At least three queries, each starting with a line `# Q: your research question`. You don't need PREFIX lines. They run on your site's **Queries** page, and the Check page tells you if one fails.

### Step 6 · `about.html`
Replace the sample text between the two marked lines. Keep the four headings.

## 4. How to edit files on GitHub

- **Edit a file:** open it in your repository, click the pencil icon, change it, then **Commit changes**.
- **Upload files** (your TEI, images): **Add file → Upload files**, drag them in, **Commit changes**.
- **Delete a sample file:** open it, click **⋯ → Delete file**, **Commit changes**.
- Prefer working on your computer, in Oxygen or VS Code? Install **GitHub Desktop**, clone your repository, edit, then *Commit* and *Push*.

Commit often, with a short message ("Add letter 3", "Link places to Wikidata"). The history shows how your edition grew.

## 5. Preview on your own computer (optional)

The pages read your data files, which browsers only allow through a web address. Opening `index.html` by double-click will show an error. To preview locally, open a terminal in this folder and run:

```
python3 -m http.server
```

Then open <http://localhost:8000>.

## 6. Before you submit

- [ ] The **Check** page shows no red items, and you can explain every orange one
- [ ] Opening one of your identifiers (`…/id/SOMETHING`) in the browser leads to its page
- [ ] 3–5 documents, each with a facsimile link
- [ ] Every person and place linked to Wikidata or the GND (or the report says why not)
- [ ] Your own terms declared in RDFS (labels in English and German, comment, domain, range)
- [ ] A SKOS scheme of 6+ concepts that indexes your passages (`@ana`), with at least one concept mapped to an external vocabulary
- [ ] At least one interpretation, with its evidence and source
- [ ] At least three queries that answer real questions about your corpus
- [ ] `about.html` and `edition.json` filled in; licence chosen
- [ ] Optional: a DOI from a Zenodo release of this repository

Submit: the address of your site, the address of your repository, and your report.

## 7. Credits and licences

- Sample texts: Mary Shelley, Introduction (1831), and the Preface to *Frankenstein* (1818). Public domain. Transcription from the [Standard Ebooks](https://standardebooks.org/ebooks/mary-shelley/frankenstein) edition (CC0).
- [CETEIcean](https://github.com/TEIC/CETEIcean) displays the TEI in the browser (BSD-2-Clause, see `assets/lib/ceteicean/LICENSE.md`).
- [Oxigraph](https://github.com/oxigraph/oxigraph) runs SPARQL in the browser (MIT or Apache-2.0, see `assets/lib/oxigraph/LICENSE.md`).
- [Cytoscape.js](https://js.cytoscape.org) draws the graph (MIT, see `assets/lib/cytoscape/LICENSE`).
- Template code: see `LICENSE`.
