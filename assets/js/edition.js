// edition.js · shared code for every page of the edition site.
// Students: you should not need to change this file. Everything about YOUR
// edition lives in edition.json and in the data/ folder.

import init, * as ox from "../lib/oxigraph/web.js";

const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
export const TEI_NS = "http://www.tei-c.org/ns/1.0";

/** The id of a passage inside its document: its xml:id, else "p" + @n, else its position. */
export function passageKey(el, position) {
  const xmlId = el.getAttribute("xml:id") || el.getAttributeNS?.("http://www.w3.org/XML/1998/namespace", "id") || el.getAttribute("id");
  if (xmlId) return xmlId;
  const n = el.getAttribute("n");
  return n ? `p${n}` : `passage${position}`;
}
const RDFS = "http://www.w3.org/2000/01/rdf-schema#";
export const NS = {
  rdf: RDF, rdfs: RDFS,
  skos: "http://www.w3.org/2004/02/skos/core#",
  foaf: "http://xmlns.com/foaf/0.1/",
  dcterms: "http://purl.org/dc/terms/",
  schema: "http://schema.org/",
  owl: "http://www.w3.org/2002/07/owl#",
  prov: "http://www.w3.org/ns/prov#",
};

/** Which rdf:types count as people, places and works (subclasses count too). */
export const KINDS = {
  person: ["foaf:Person", "schema:Person"],
  place: ["schema:Place", "dcterms:Location"],
  work: ["schema:CreativeWork", "schema:Book", "foaf:Document", "dcterms:BibliographicResource"],
};

/** A SPARQL pattern: ?v is a person / place / work. */
export function kindPattern(kind, v = "?x") {
  const t = "?type_" + kind;
  return `${v} a/rdfs:subClassOf* ${t} . VALUES ${t} { ${KINDS[kind].join(" ")} }`;
}

// ---------- small helpers ----------

export function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function param(name) {
  return new URLSearchParams(location.search).get(name);
}

export function $(selector) {
  return document.querySelector(selector);
}

export function showError(where, title, detail) {
  const box = typeof where === "string" ? $(where) : where;
  box.innerHTML = `<div class="error"><h2>${esc(title)}</h2>${detail ? `<pre>${esc(detail)}</pre>` : ""}</div>`;
}

// ---------- configuration ----------

let configPromise;
export function loadConfig() {
  configPromise ??= fetch("edition.json", { cache: "no-cache" }).then(async (r) => {
    if (!r.ok) throw new Error(`edition.json could not be loaded (HTTP ${r.status}).`);
    try {
      return await r.json();
    } catch (e) {
      throw new Error(`edition.json is not valid JSON: ${e.message}\nCheck for a missing comma or quotation mark.`);
    }
  });
  return configPromise;
}

// ---------- header and footer ----------

const NAV = [
  ["index.html", "Home"],
  ["entities.html", "Index"],
  ["graph.html", "Graph"],
  ["query.html", "Queries"],
  ["data.html", "Data"],
  ["about.html", "About"],
];

export async function renderChrome(active) {
  let config = {};
  try { config = await loadConfig(); } catch { /* the page shows the error itself */ }
  document.title = (document.title ? document.title + " · " : "") + (config.title || "Semantic edition");
  const header = $("#site-header");
  if (header) {
    header.innerHTML = `
      <div class="wrap header-inner">
        <a class="site-title" href="index.html">${esc(config.title || "Semantic edition")}</a>
        <nav aria-label="Main">${NAV.map(([href, label]) =>
          `<a href="${href}"${href === active ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
      </div>`;
  }
  const footer = $("#site-footer");
  if (footer) {
    footer.innerHTML = `
      <div class="wrap">
        <p>${esc(config.title || "")}${config.editor ? ", edited by " + esc(config.editor) : ""}${config.year ? ", " + esc(config.year) : ""}.
        ${config.licence ? `Licence: <a href="${esc(config.licenceUrl || "#")}">${esc(config.licence)}</a>.` : ""}</p>
        <p class="muted">${esc(config.institution || "")} · <a href="check.html">Check this edition</a> ·
        Built with the DESW edition template, using <a href="https://github.com/oxigraph/oxigraph">Oxigraph</a>
        <a href="https://github.com/TEIC/CETEIcean">CETEIcean</a> and <a href="https://js.cytoscape.org">Cytoscape.js</a>.</p>
      </div>`;
  }
  return config;
}

// ---------- the graph ----------

let graphPromise;

/** Loads data/edition.ttl into an in-browser SPARQL store (once per page). */
export function loadGraph() {
  graphPromise ??= (async () => {
    const config = await loadConfig();
    await init();
    const response = await fetch(config.graph || "data/edition.ttl", { cache: "no-cache" });
    if (!response.ok) throw new Error(`${config.graph} could not be loaded (HTTP ${response.status}).`);
    const ttl = await response.text();
    const store = new ox.Store();
    try {
      store.load(ttl, { format: "text/turtle", base_iri: config.baseIRI });
    } catch (e) {
      throw new Error(`Your Turtle file has an error, so the graph could not be loaded.\n\n${e}\n\nOpen ${config.graph} in your editor (or the Turtle validator) and fix the line it names.`);
    }
    const prefixes = {};
    for (const m of ttl.matchAll(/^\s*@prefix\s+([\w-]*):\s*<([^>]+)>\s*\./gim)) prefixes[m[1]] = m[2];
    for (const m of ttl.matchAll(/^\s*PREFIX\s+([\w-]*):\s*<([^>]+)>/gim)) prefixes[m[1]] = m[2];
    const graph = new Graph(store, config, prefixes, ttl);
    graph.buildLabels();
    await graph.indexPassages();
    graph.buildLabels();
    return graph;
  })();
  return graphPromise;
}

export class Graph {
  constructor(store, config, prefixes, ttl) {
    this.store = store;
    this.config = config;
    this.prefixes = prefixes;
    this.ttl = ttl;
    this.base = config.baseIRI || "";
    this.labels = new Map();
    this.docIds = new Set((config.documents || []).map((d) => d.id));
  }

  get size() { return this.store.size; }

  /**
   * Reads the TEI files and turns every @ana on a passage into triples:
   *   <doc#p6> dcterms:isPartOf <doc> ; dcterms:subject <theme> ;
   *            rdfs:label "Title, ¶ 6" ; schema:description "excerpt…" .
   * So passages can be queried with SPARQL like everything else. These triples
   * are generated each time the site loads: you write only the @ana in the TEI.
   */
  async indexPassages() {
    this.generated = 0;
    this.passageWarnings = [];
    const lit = (text) => '"' + text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\s+/g, " ").trim() + '"';
    const lines = [];
    for (const doc of this.config.documents || []) {
      let xml;
      try {
        const r = await fetch(doc.file, { cache: "no-cache" });
        if (!r.ok) continue;
        xml = new DOMParser().parseFromString(await r.text(), "application/xml");
        if (xml.querySelector("parsererror")) continue;
      } catch { continue; }
      const docIri = this.iriOf(doc.id);
      const title = this.labels.get(docIri) || doc.id;
      const body = xml.getElementsByTagNameNS(TEI_NS, "text")[0];
      if (!body) continue;
      let count = 0;
      for (const el of body.getElementsByTagNameNS(TEI_NS, "*")) {
        if (!el.hasAttribute("ana")) continue;
        count++;
        const key = passageKey(el, count);
        const iri = `${docIri}#${key}`;
        const n = el.getAttribute("n");
        lines.push(`<${iri}> <${NS.dcterms}isPartOf> <${docIri}> .`);
        lines.push(`<${iri}> <${NS.rdfs}label> ${lit(`${title}, ${n ? "¶ " + n : key}`)} .`);
        const text = el.textContent.replace(/\s+/g, " ").trim();
        lines.push(`<${iri}> <${NS.schema}description> ${lit(text.length > 260 ? text.slice(0, 257) + "…" : text)} .`);
        for (const token of el.getAttribute("ana").split(/\s+/).filter(Boolean)) {
          const id = token.split("#").pop();
          lines.push(`<${iri}> <${NS.dcterms}subject> <${this.iriOf(id)}> .`);
        }
      }
    }
    if (lines.length) {
      try {
        this.store.load(lines.join("\n"), { format: "application/n-triples" });
        this.generated = lines.length;
      } catch (e) {
        this.passageWarnings.push(String(e));
      }
    }
  }

  /** The PREFIX lines added to every query. On one line when running a query,
      so that line numbers in error messages match the student's own query. */
  prefixHeader(oneLine = false) {
    const all = { ...Object.fromEntries(Object.entries(NS)), ...this.prefixes };
    const lines = Object.entries(all).map(([p, iri]) => `PREFIX ${p}: <${iri}>`);
    return oneLine ? lines.join(" ") + " " : lines.join("\n") + "\n";
  }

  /** Runs a query with the edition's prefixes added. Returns rows, a boolean or quads. */
  query(sparql, { addPrefixes = true } = {}) {
    return this.store.query((addPrefixes ? this.prefixHeader(true) : "") + sparql, { base_iri: this.base });
  }

  /** SELECT helper: rows as plain objects of terms. */
  select(sparql) {
    const result = this.query(sparql);
    if (!Array.isArray(result)) return [];
    return result.map((row) => Object.fromEntries(row.entries()));
  }

  buildLabels() {
    const lang = this.config.language || "en";
    const rank = (l) => (l === lang ? 0 : l === "" ? 1 : l === "en" ? 2 : 3);
    const rows = this.select(`SELECT ?s ?l WHERE {
      ?s rdfs:label|skos:prefLabel|foaf:name|dcterms:title|schema:name ?l . FILTER(isLiteral(?l)) }`);
    const best = new Map();
    for (const { s, l } of rows) {
      const r = rank(l.language || "");
      const prev = best.get(s.value);
      if (!prev || r < prev.r) best.set(s.value, { r, v: l.value });
    }
    for (const [k, { v }] of best) this.labels.set(k, v);
  }

  compact(iri) {
    let bestP = null, bestNs = "";
    for (const [p, ns] of Object.entries({ ...NS, ...this.prefixes })) {
      if (iri.startsWith(ns) && ns.length > bestNs.length) { bestP = p; bestNs = ns; }
    }
    return bestP !== null ? `${bestP}:${iri.slice(bestNs.length)}` : iri;
  }

  label(iri) {
    return this.labels.get(iri) || this.compact(iri);
  }

  isInternal(iri) { return this.base && iri.startsWith(this.base); }
  isPassage(iri) { return this.isInternal(iri) && iri.slice(this.base.length).includes("#"); }
  idOf(iri) { return this.isInternal(iri) ? iri.slice(this.base.length) : null; }
  iriOf(id) { return this.base + id; }

  /** The page of the site where an internal IRI is shown. */
  pageFor(iri) {
    const id = this.idOf(iri);
    if (id === null) return null;
    if (id.includes("#")) {
      const [doc, frag] = id.split("#");
      if (this.docIds.has(doc)) return `document.html?id=${encodeURIComponent(doc)}#${encodeURIComponent(frag)}`;
    }
    return this.docIds.has(id) ? `document.html?id=${encodeURIComponent(id)}` : `entity.html?id=${encodeURIComponent(id)}`;
  }

  /** HTML for any RDF term: a link for IRIs, a value for literals. */
  termHTML(term) {
    if (!term) return "";
    if (term.termType === "NamedNode") {
      const page = this.pageFor(term.value);
      if (page) return `<a href="${page}">${esc(this.label(term.value))}</a>`;
      const label = this.labels.get(term.value);
      return `<a class="external" href="${esc(term.value)}" target="_blank" rel="noopener">${esc(label || externalName(term.value) || this.compact(term.value))}</a>`;
    }
    if (term.termType === "Literal") {
      let hint = "";
      if (term.language) hint = `<span class="hint">@${esc(term.language)}</span>`;
      else if (term.datatype && !term.datatype.value.endsWith("#string") && !term.datatype.value.endsWith("#langString")) hint = `<span class="hint">${esc(this.compact(term.datatype.value))}</span>`;
      return `${esc(term.value)} ${hint}`;
    }
    if (term.termType === "BlankNode") return `<span class="hint">[blank node]</span>`;
    return esc(term.value);
  }

  /** The whole graph in another RDF format, e.g. "application/rdf+xml". */
  dump(format) {
    return this.store.dump({ format, from_graph_name: ox.defaultGraph() });
  }

  /** Title of a document from the graph, or its id. */
  docTitle(id) { return this.labels.get(this.iriOf(id)) || id; }
}

/** A readable name for a link to a well-known authority file. */
export function externalName(iri) {
  let m;
  if ((m = iri.match(/wikidata\.org\/entity\/(Q\d+)/))) return `Wikidata ${m[1]}`;
  if ((m = iri.match(/d-nb\.info\/gnd\/([\w-]+)/))) return `GND ${m[1]}`;
  if ((m = iri.match(/viaf\.org\/viaf\/(\d+)/))) return `VIAF ${m[1]}`;
  if ((m = iri.match(/geonames\.org\/(\d+)/))) return `GeoNames ${m[1]}`;
  if ((m = iri.match(/dbpedia\.org\/resource\/(.+)$/))) return `DBpedia ${decodeURIComponent(m[1])}`;
  if ((m = iri.match(/vocab\.getty\.edu\/aat\/(\d+)/))) return `Getty AAT ${m[1]}`;
  if ((m = iri.match(/orcid\.org\/([\d-X]+)/))) return `ORCID ${m[1]}`;
  return null;
}

/** Results of a SPARQL query (rows, boolean or quads) as an HTML table. */
export function resultHTML(graph, result) {
  if (typeof result === "boolean") return `<p class="ask">Answer: <b>${result ? "yes (true)" : "no (false)"}</b></p>`;
  if (typeof result === "string") return `<pre>${esc(result)}</pre>`;
  if (!result.length) return `<p class="muted">No results. Every pattern must match: check the spelling of properties and IRIs, or use OPTIONAL.</p>`;
  if (result[0].subject) {
    return `<table class="results"><thead><tr><th>subject</th><th>predicate</th><th>object</th></tr></thead><tbody>${result.map((q) =>
      `<tr><td>${graph.termHTML(q.subject)}</td><td>${esc(graph.compact(q.predicate.value))}</td><td>${graph.termHTML(q.object)}</td></tr>`).join("")}</tbody></table>`;
  }
  const vars = [...new Set(result.flatMap((row) => [...row.keys()]))];
  return `<p class="muted">${result.length} row${result.length === 1 ? "" : "s"}</p>
    <div class="table-scroll"><table class="results"><thead><tr>${vars.map((v) => `<th>?${esc(v)}</th>`).join("")}</tr></thead>
    <tbody>${result.map((row) => `<tr>${vars.map((v) => `<td>${graph.termHTML(row.get(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

/** Splits queries.rq into { question, notes, sparql } blocks. */
export function parseQueries(text) {
  return text.split(/^(?=#\s*Q:)/m)
    .filter((b) => /^#\s*Q:/.test(b))
    .map((block) => {
      const lines = block.replace(/\s+$/, "").split("\n");
      const question = lines[0].replace(/^#\s*Q:\s*/, "").trim();
      const notes = [];
      let i = 1;
      while (i < lines.length && /^\s*#/.test(lines[i])) { notes.push(lines[i].replace(/^\s*#\s?/, "")); i++; }
      return { question, notes: notes.join(" ").trim(), sparql: lines.slice(i).join("\n").trim() };
    })
    .filter((q) => q.sparql);
}

export async function loadQueries() {
  const config = await loadConfig();
  const r = await fetch(config.queries || "data/queries.rq", { cache: "no-cache" });
  if (!r.ok) throw new Error(`${config.queries} could not be loaded (HTTP ${r.status}).`);
  return parseQueries(await r.text());
}

/** A friendly explanation when the site is opened as a file instead of through a web server. */
export function explainLoadError(e) {
  if (location.protocol === "file:") {
    return "This page was opened directly from your computer, so the browser blocks it from reading the data files.\n\nOpen it through GitHub Pages, or run a small local server in this folder:\n  python3 -m http.server\nand open http://localhost:8000";
  }
  return String(e && e.message ? e.message : e);
}
