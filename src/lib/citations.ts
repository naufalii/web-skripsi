export interface CitationReferenceInput {
  id?: string;
  citationKey: string;
  title: string;
  authors: string[];
  publicationYear: number;
  venueName: string;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  publisher?: string | null;
  doi?: string | null;
  url?: string | null;
}

export interface ParsedReferenceDraft {
  citationKey: string;
  title: string;
  authors: string[];
  publicationYear: number;
  venueName: string;
  volume: string | null;
  issue: string | null;
  pages: string | null;
  publisher: string | null;
  doi: string | null;
  url: string | null;
  rawBibtex: string | null;
  rawRis: string | null;
}

function parseAuthorParts(rawAuthor: string): { family: string; given: string } {
  const cleaned = rawAuthor.trim();
  if (!cleaned) {
    return { family: "Anonim", given: "" };
  }
  if (cleaned.includes(",")) {
    const [familyPart, ...givenParts] = cleaned.split(",");
    return {
      family: (familyPart ?? "Anonim").trim(),
      given: givenParts.join(",").trim(),
    };
  }
  const tokens = cleaned.split(/\s+/);
  if (tokens.length === 1) {
    return { family: tokens[0] ?? "Anonim", given: "" };
  }
  const family = tokens[tokens.length - 1] ?? "Anonim";
  const given = tokens.slice(0, -1).join(" ");
  return { family, given };
}

function initialsFromGiven(given: string): string {
  if (!given.trim()) return "";
  return given
    .split(/[\s.-]+/)
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ""}.`)
    .join(" ");
}

export function generateCitationKey(
  authors: string[],
  year: number,
  title: string
): string {
  const firstAuthor = parseAuthorParts(authors[0] ?? "penulis")
    .family.toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const firstWord =
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .find((w) => w.length > 3) ?? "karya";
  return `${firstAuthor || "pustaka"}${year}${firstWord}`;
}

export function formatInTextApa7(ref: CitationReferenceInput): string {
  if (ref.authors.length === 0) {
    return `(Anonim, ${ref.publicationYear})`;
  }
  const first = parseAuthorParts(ref.authors[0] ?? "").family;
  if (ref.authors.length === 1) {
    return `(${first}, ${ref.publicationYear})`;
  }
  if (ref.authors.length === 2) {
    const second = parseAuthorParts(ref.authors[1] ?? "").family;
    return `(${first} & ${second}, ${ref.publicationYear})`;
  }
  return `(${first} et al., ${ref.publicationYear})`;
}

export function formatInTextIeee(orderNumber: number): string {
  return `[${orderNumber}]`;
}

export function formatBibliographyApa7(ref: CitationReferenceInput): string {
  const formattedAuthors =
    ref.authors.length === 0
      ? "Anonim."
      : ref.authors
          .slice(0, 20)
          .map((raw, idx, arr) => {
            const { family, given } = parseAuthorParts(raw);
            const init = initialsFromGiven(given);
            const entry = init ? `${family}, ${init}` : `${family}.`;
            if (arr.length > 1 && idx === arr.length - 1) {
              return `& ${entry}`;
            }
            return entry;
          })
          .join(", ");

  const volIssue = ref.volume
    ? ref.issue
      ? `, ${ref.volume}(${ref.issue})`
      : `, ${ref.volume}`
    : "";
  const pagesPart = ref.pages ? `, ${ref.pages}` : "";
  const locator = ref.doi
    ? ` https://doi.org/${ref.doi.replace(/^https?:\/\/doi\.org\//i, "")}`
    : ref.url
      ? ` ${ref.url}`
      : "";

  return `${formattedAuthors} (${ref.publicationYear}). ${ref.title}. ${ref.venueName}${volIssue}${pagesPart}.${locator}`.replace(
    /\.\./g,
    "."
  );
}

export function formatBibliographyIeee(
  ref: CitationReferenceInput,
  orderNumber: number
): string {
  const formattedAuthors =
    ref.authors.length === 0
      ? "Anonim"
      : ref.authors.length > 6
        ? (() => {
            const { family, given } = parseAuthorParts(ref.authors[0] ?? "");
            const init = initialsFromGiven(given);
            return `${init ? `${init} ` : ""}${family} et al.`;
          })()
        : ref.authors
            .map((raw, idx, arr) => {
              const { family, given } = parseAuthorParts(raw);
              const init = initialsFromGiven(given);
              const full = `${init ? `${init} ` : ""}${family}`;
              if (arr.length > 1 && idx === arr.length - 1) {
                return `and ${full}`;
              }
              return full;
            })
            .join(", ");

  const details: string[] = [ref.venueName];
  if (ref.volume) details.push(`vol. ${ref.volume}`);
  if (ref.issue) details.push(`no. ${ref.issue}`);
  if (ref.pages) details.push(`pp. ${ref.pages}`);
  details.push(String(ref.publicationYear));
  if (ref.doi) {
    details.push(`doi: ${ref.doi.replace(/^https?:\/\/doi\.org\//i, "")}`);
  } else if (ref.url) {
    details.push(`[Online]. Tersedia: ${ref.url}`);
  }

  return `[${orderNumber}] ${formattedAuthors}, "${ref.title}," ${details.join(", ")}.`;
}

export function exportReferencesToBibtex(
  refs: readonly CitationReferenceInput[]
): string {
  return refs
    .map((ref) => {
      const lines = [
        `@article{${ref.citationKey},`,
        `  title = {${ref.title}},`,
        `  author = {${ref.authors.join(" and ")}},`,
        `  journal = {${ref.venueName}},`,
        `  year = {${ref.publicationYear}},`,
      ];
      if (ref.volume) lines.push(`  volume = {${ref.volume}},`);
      if (ref.issue) lines.push(`  number = {${ref.issue}},`);
      if (ref.pages) lines.push(`  pages = {${ref.pages}},`);
      if (ref.publisher) lines.push(`  publisher = {${ref.publisher}},`);
      if (ref.doi) lines.push(`  doi = {${ref.doi}},`);
      if (ref.url) lines.push(`  url = {${ref.url}},`);
      lines.push("}");
      return lines.join("\n");
    })
    .join("\n\n");
}

export function exportReferencesToRis(
  refs: readonly CitationReferenceInput[]
): string {
  return refs
    .map((ref) => {
      const lines = ["TY  - JOUR", `TI  - ${ref.title}`];
      for (const author of ref.authors) {
        lines.push(`AU  - ${author}`);
      }
      lines.push(`PY  - ${ref.publicationYear}`);
      lines.push(`JO  - ${ref.venueName}`);
      if (ref.volume) lines.push(`VL  - ${ref.volume}`);
      if (ref.issue) lines.push(`IS  - ${ref.issue}`);
      if (ref.pages) lines.push(`SP  - ${ref.pages}`);
      if (ref.publisher) lines.push(`PB  - ${ref.publisher}`);
      if (ref.doi) lines.push(`DO  - ${ref.doi}`);
      if (ref.url) lines.push(`UR  - ${ref.url}`);
      lines.push("ER  - ");
      return lines.join("\n");
    })
    .join("\n\n");
}

export function parseBibtexEntries(rawText: string): ParsedReferenceDraft[] {
  const results: ParsedReferenceDraft[] = [];
  const entryRegex = /@(\w+)\s*\{\s*([^,\s]+)\s*,([\s\S]*?)\n\s*\}/g;
  const fallbackBlocks = rawText.split(/(?=@\w+\s*\{)/).filter((b) => b.trim());

  const blocks = fallbackBlocks.length > 0 ? fallbackBlocks : [];

  for (const block of blocks) {
    const headerMatch = block.match(/^@\w+\s*\{\s*([^,\s]+)\s*,([\s\S]*)$/);
    if (!headerMatch) continue;

    const rawKey = (headerMatch[1] ?? "").trim();
    const body = headerMatch[2] ?? "";
    const fields: Record<string, string> = {};

    const fieldRegex =
      /(\w+)\s*=\s*(?:\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}|"([^"]*)"|(\d+))/g;
    let m: RegExpExecArray | null = fieldRegex.exec(body);
    while (m) {
      const fieldName = (m[1] ?? "").toLowerCase();
      const fieldValue = (m[2] ?? m[3] ?? m[4] ?? "")
        .replace(/[{}]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (fieldName && fieldValue) {
        fields[fieldName] = fieldValue;
      }
      m = fieldRegex.exec(body);
    }

    const title = fields.title;
    if (!title) continue;

    const authors = fields.author
      ? fields.author
          .split(/\s+and\s+/i)
          .map((a) => a.trim())
          .filter(Boolean)
      : ["Anonim"];

    const parsedYear = Number.parseInt(fields.year ?? "", 10);
    const publicationYear =
      Number.isFinite(parsedYear) && parsedYear > 1800
        ? parsedYear
        : new Date().getFullYear();

    const venueName =
      fields.journal ??
      fields.booktitle ??
      fields.publisher ??
      "Publikasi Ilmiah";

    results.push({
      citationKey: rawKey || generateCitationKey(authors, publicationYear, title),
      title,
      authors,
      publicationYear,
      venueName,
      volume: fields.volume ?? null,
      issue: fields.number ?? fields.issue ?? null,
      pages: fields.pages ?? null,
      publisher: fields.publisher ?? null,
      doi: fields.doi
        ? fields.doi.replace(/^https?:\/\/doi\.org\//i, "")
        : null,
      url: fields.url ?? null,
      rawBibtex: block.trim(),
      rawRis: null,
    });
  }

  void entryRegex;
  return results;
}

export function parseRisEntries(rawText: string): ParsedReferenceDraft[] {
  const results: ParsedReferenceDraft[] = [];
  const rawRecords = rawText.split(/\nER\s*-\s*/i);

  for (const record of rawRecords) {
    if (!record.trim() || !/TY\s*-/i.test(record)) continue;

    let title = "";
    const authors: string[] = [];
    let year = new Date().getFullYear();
    let venueName = "";
    let volume: string | null = null;
    let issue: string | null = null;
    let startPage = "";
    let endPage = "";
    let publisher: string | null = null;
    let doi: string | null = null;
    let url: string | null = null;

    for (const line of record.split(/\r?\n/)) {
      const match = line.match(/^([A-Z0-9]{2})\s*-\s*(.+)$/);
      if (!match) continue;
      const tag = match[1] ?? "";
      const val = (match[2] ?? "").trim();
      if (!val) continue;

      switch (tag) {
        case "TI":
        case "T1":
          if (!title) title = val;
          break;
        case "AU":
        case "A1":
          authors.push(val);
          break;
        case "PY":
        case "Y1": {
          const ym = val.match(/\b(19|20)\d{2}\b/);
          if (ym) year = Number.parseInt(ym[0], 10);
          break;
        }
        case "JO":
        case "JF":
        case "T2":
          if (!venueName) venueName = val;
          break;
        case "VL":
          volume = val;
          break;
        case "IS":
          issue = val;
          break;
        case "SP":
          startPage = val;
          break;
        case "EP":
          endPage = val;
          break;
        case "PB":
          publisher = val;
          break;
        case "DO":
          doi = val.replace(/^https?:\/\/doi\.org\//i, "");
          break;
        case "UR":
          url = val;
          break;
        default:
          break;
      }
    }

    if (!title) continue;
    const finalAuthors = authors.length > 0 ? authors : ["Anonim"];
    const pages =
      startPage && endPage
        ? `${startPage}-${endPage}`
        : startPage || endPage || null;

    results.push({
      citationKey: generateCitationKey(finalAuthors, year, title),
      title,
      authors: finalAuthors,
      publicationYear: year,
      venueName: venueName || publisher || "Publikasi Ilmiah",
      volume,
      issue,
      pages,
      publisher,
      doi,
      url,
      rawBibtex: null,
      rawRis: `${record.trim()}\nER  - `,
    });
  }

  return results;
}
