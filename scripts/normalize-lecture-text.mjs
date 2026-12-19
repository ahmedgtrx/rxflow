#!/usr/bin/env node
/**
 * Second-pass formatting normaliser for the stored lecture text in
 * content/<semester>/lectures/*.js.
 *
 * clean-lecture-text.mjs removed junk (credits, watermarks, publisher
 * boilerplate, OCR rubble). This pass fixes the layout mistakes that survived,
 * and only the ones whose correct form is unambiguous:
 *
 *   - slide markers: "Slide 12 · Original PowerPoint" becomes a slide
 *     reference, "Slide 012 — TITLE" keeps TITLE, "Slide 16 · Original
 *     PowerPoint <text>" keeps <text>
 *   - the extraction's own notes about itself (OCR notices, evidence status,
 *     "diagram/photo/table information may not be captured", "review
 *     required", visual-content checks) are moved into the collapsed source
 *     note, which is where the app already puts provenance. Nothing is
 *     deleted: the reader stops tripping over them, the record keeps them.
 *   - page footers ("By/ dr X Page 3 of 17") are dropped as page furniture
 *   - unicode dirt: zero-width characters, soft hyphens, non-breaking and
 *     exotic spaces, mathematical-bold letters
 *   - spacing: doubled spaces, space before , ; : . ! ?, missing space after
 *     , ; and after a sentence period, stray "::" and ",,"
 *   - a lost bullet the extractor left at the start of a list item
 *   - empty blocks, adjacent duplicate lines, heading levels that skip
 *
 * It never rewrites a sentence, never touches a figure, table cell content or
 * details block beyond the spacing rules, and never removes a line that
 * carries medicine. Anything whose right form needs a judgement call is
 * reported, not changed.
 *
 *   node scripts/normalize-lecture-text.mjs            # dry run: report only
 *   node scripts/normalize-lecture-text.mjs --apply    # write the files
 *   node scripts/normalize-lecture-text.mjs --semester=401 --apply
 *   DEBUG=1 ...                                        # print what it matched
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SEMESTERS = ["101", "102", "201", "202", "301", "302", "401", "402", "501", "502"];
const apply = process.argv.includes("--apply");
const debug = process.env.DEBUG === "1";
const onlySemester = (process.argv.find(arg => arg.startsWith("--semester=")) ?? "").split("=")[1];

const ZERO_WIDTH = /[\u200b\u200c\u200d\u200e\u200f\ufeff\u00ad\u202a-\u202e\u2066-\u2069]/g;
const EXOTIC_SPACE = /[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g;
const MATH_ALNUM = /[\u{1D400}-\u{1D7FF}]/gu;

// Words that legitimately end in a period and are followed by a capital.
const ABBREVIATION = /\b(?:e\.g|i\.e|etc|vs|Fig|Figs|No|Nos|Dr|Drs|Prof|Mr|Mrs|Ms|St|cf|approx|ca|resp|Ref|Refs|Ed|Eds|vol|Vol|p|pp|Inc|Ltd|Jr|Sr|al|Eq|Tab|Ch|Sec|Nr|Pt)\.$/i;

// The extraction pipeline's own notes about itself, one pattern per wording
// family that is actually stored. Each is anchored at the start of the line, so
// a lecture sentence that mentions a diagram is never matched by accident.
const PROVENANCE = [
  /^⚠?\s*Visual content\s*:/i,
  /^⚠?\s*Unresolved source page\b/i,
  /^⚠?\s*Unreadable or image-only page\b/i,
  /^⚠?\s*Partially unreadable\b/i,
  /^⚠?\s*Partially readable\b/i,
  /^⚠?\s*Font mapping uncertainty\b/i,
  /^⚠?\s*Source caution\s*:/i,
  /^⚠?\s*Boundary note\s*:/i,
  /^⚠?\s*Limitations\s*:/i,
  /^\*{0,2}Evidence status\*{0,2}\s*:/i,
  /^Extraction\s*:/i,
  /^OCR-(?:assisted|derived)\b/i,
  /^OCR from diagram\/screenshot text/i,
  /^OCR notice\b/i,
  /^Machine OCR below is supplemental/i,
  /^Source page\s*(?:p\.\s*)?\d+\s*·/i,
  /^Figure or slide layout\s*:/i,
  /^Figure\/diagram-dependent information\b/i,
  /^Diagram\/photo\/table information\b/i,
  /^Visual-content check\s*:/i,
  /^Review required\s*:/i,
  /^No confidently readable text recovered\b/i,
  /^\[IMAGE_ONLY/i,
  /^\[No readable text extracted from this page/i,
  /^This source PDF page contains\b/i,
  /^Contains\s+\d+\s+visual element/i,
  /^No extractable slide text/i,
  /^Status:\s*machine-extracted/i,
  /^\[\s*No readable native text/i,
  /^Visual-only slide \/ no extracted text$/i,
  /^Visual on page\/slide\s*\d+$/i,
  /^Page\s*\d+\s*[—–-]\s*text unavailable/i,
  /^Open original (?:source|PDF)\s*[—–-]\s*(?:page|slide)\s*\d+$/i,
  /^Original PDF\s*·\s*page\s*\d+$/i,
  /^Original page\/slide count\s*:/i,
  /^Pages used\s*:/i,
  /^Teaching figure or visual slide\s*\d+/i,
  /^Partially readable source figure\b/i,
  /^Image-based text recognition\b/i,
  /^Text on this (?:page|slide) was extracted/i,
  /^Slide\/page\s*\d+\s*:\s*Source page$/i,
  /^\[NON-TEXT VISUAL CONTENT OMITTED/i,
  /^Contains substantial image content/i,
  /^Speaker notes\s*[—–-]\s*evidence status/i,
  /^Book chapter begins at PDF page/i,
  /^Made with Xodo PDF Reader/i,
  /^Referenced diagram\/screenshot$/i,
  /^Tables extracted\s*:/i,
  /^Charts detected\s*:/i,
  /^Slides with speaker notes extracted\s*:/i,
  /^Embedded image assets\s*:/i,
  /^Extraction method\s*:/i,
  /^Pages\/slides with\b/i,
  /^Teaching figure \/ source labels\s*:/i,
  /^Image-label OCR \(uncertain\)\s*:/i,
  /^OCR fragment on source page/i,
  /^Completeness declaration\s*:/i,
  /^Pages\s*:\s*\d+\s*Machine OCR/i
];

const stats = { files: 0, changed: 0, blocks: 0, chars: 0, byRule: {}, bySemester: {} };
const examples = [];
const judgement = { figurePlaceholder: 0, multiBullet: 0, pipeRubble: 0, emptyHeader: 0, repeatedLine: 0, truncatedHeading: 0 };

function bump(rule, amount = 1) {
  stats.byRule[rule] = (stats.byRule[rule] ?? 0) + amount;
}

function mathToAscii(text) {
  return text.replace(MATH_ALNUM, character => character.normalize("NFKC"));
}

// The mechanical part: unicode dirt and spacing. Nothing here can change a word.
function normalizeText(value) {
  if (typeof value !== "string" || !value) return value;
  let text = value;
  const before = text;

  if (ZERO_WIDTH.test(text)) { text = text.replace(ZERO_WIDTH, ""); bump("zero-width characters removed"); }
  ZERO_WIDTH.lastIndex = 0;
  if (EXOTIC_SPACE.test(text)) { text = text.replace(EXOTIC_SPACE, " "); bump("non-breaking/exotic spaces normalised"); }
  EXOTIC_SPACE.lastIndex = 0;
  if (MATH_ALNUM.test(text)) { text = mathToAscii(text); bump("mathematical-bold letters made plain"); }
  MATH_ALNUM.lastIndex = 0;

  const lines = text.split("\n").map(line => line.replace(/\t/g, " ").replace(/ {2,}/g, " ").trim());
  const joined = lines.filter(Boolean).join("\n");
  if (joined !== text) { text = joined; bump("doubled/edge whitespace collapsed"); }

  const punctuation = text
    // two marks that the extractor left with only a space between them
    .replace(/([.,;:!?])\s+([.,;:!?])/g, "$1")
    // a doubled mark the extractor left behind
    .replace(/:{2,}/g, ":")
    .replace(/;{2,}/g, ";")
    .replace(/,{2,}/g, ",")
    .replace(/!{2,}/g, "!")
    // a space before a mark that closes the word
    .replace(/\s+([,;:!?])/g, "$1")
    // a period that closes a word, but not the lost-bullet period after a colon
    .replace(/(?<=[\p{L}\p{N})\]])\s+\.(?!\.)/gu, ".")
    // a lost-bullet period that sits right after a sentence period
    .replace(/\.\s+\.(?!\.)/g, ".")
    .replace(/(?<=[A-Za-z])\.\.(?=\s)/g, ".")
    .replace(/\s+([)\]}])/g, "$1")
    .replace(/([(\[{])\s+/g, "$1")
    // a mark that runs straight into the next word
    .replace(/,([A-Za-z])/g, ", $1")
    .replace(/;([A-Za-z])/g, "; $1")
    .replace(/:(?=[A-Za-z])/g, ": ")
    .replace(/(?<![A-Z])\.(?=[A-Z][a-z]{2,})/g, (match, offset, whole) => {
      const head = whole.slice(0, offset + 1);
      return ABBREVIATION.test(head.trim()) ? match : ". ";
    })
    // a page number printed inside the running text
    .replace(/\s*\bPage\s+\d+\s+of\s+\d+\b\s*/gi, " ")
    // a numbered marker the extractor doubled a period on: "3.. Cytoskeleton"
    .replace(/^(\d{1,2})\.\.\s+/g, "$1. ")
    .replace(/ {2,}/g, " ")
    .trim();

  if (punctuation !== text) { bump("punctuation spacing"); text = punctuation; }
  if (text !== before) stats.chars += before.length - text.length;
  return text;
}

// A line that is nothing but a slide reference.
function slideMarker(text) {
  const match = text.match(/^\s*Slide\s*(\d+)\s*(?:·\s*Original PowerPoint)?\s*$/i);
  return match ? `Slide ${match[1]}` : null;
}

// "Slide 012 — TITLE" keeps TITLE; "Slide 16 · Original PowerPoint <text>" keeps <text>;
// "Original PDF · page 5 <text>" keeps <text>.
function slidePrefix(text) {
  const dashed = text.match(/^\s*Slide\s*\d+\s*[—–-]\s*(.+)$/);
  if (dashed) return dashed[1].trim();
  const dotted = text.match(/^\s*Slide\s*\d+\s*·\s*Original PowerPoint\s+(\S.*)$/i);
  if (dotted) return dotted[1].trim();
  const pdf = text.match(/^\s*Original PDF\s*·\s*page\s*\d+\s+(\S.*)$/i);
  if (pdf) return pdf[1].trim();
  return null;
}

function isProvenance(text) {
  const value = text.trim();
  if (!value || value.length > 600) return false;
  return PROVENANCE.some(pattern => pattern.test(value));
}

function pageFooter(text) {
  const value = text.trim();
  return /Page\s+\d+\s+of\s+\d+/i.test(value) && value.length <= 90;
}

// A lost bullet the extractor left at line start. In a list item the renderer
// draws the bullet itself, so the glyph, the dash and the stray period all go.
// A paragraph keeps its glyph: it is the only bullet the line has.
function stripLeadingMarker(text, inList = false) {
  let value = text;
  if (/^\.\s+\S/.test(value)) { value = value.replace(/^\.\s+/, ""); bump("leading period bullet removed"); }
  if (!inList) return value;
  if (/^[•●○▪■◦·❑✓]\s+\S/.test(value)) { value = value.replace(/^[•●○▪■◦·❑✓]\s+/, ""); bump("leading bullet glyph removed"); }
  if (/^[-–—]\s+\S/.test(value)) { value = value.replace(/^[-–—]\s+/, ""); bump("leading dash removed"); }
  return value;
}

function isBlank(value) {
  return typeof value !== "string" || !value.trim();
}

function transformBlock(block) {
  const type = block.type;
  const next = { ...block };
  let changed = false;

  if (Array.isArray(next.items)) {
    const items = next.items.map(item => {
      if (typeof item !== "string") return item;
      const value = stripLeadingMarker(normalizeText(item), true);
      if (value !== item) changed = true;
      return value;
    });
    if (changed) next.items = items;
    if (Array.isArray(next.nested)) {
      next.nested = next.nested.map(list => Array.isArray(list)
        ? list.map(item => typeof item === "string" ? stripLeadingMarker(normalizeText(item), true) : item)
        : list);
    }
  }
  if (Array.isArray(next.rows)) {
    next.rows = next.rows.map(row => Array.isArray(row) ? row.map(cell => typeof cell === "string" ? normalizeText(cell) : cell) : row);
  }
  if (Array.isArray(next.columns)) {
    next.columns = next.columns.map(column => typeof column === "string" ? normalizeText(column) : column);
  }
  if (typeof next.caption === "string") next.caption = normalizeText(next.caption);
  if (typeof next.alt === "string") next.alt = normalizeText(next.alt);

  if (typeof next.text === "string") {
    let value = next.text;

    if (type === "paragraph" || type === "heading" || type === "citation") {
      const marker = slideMarker(value);
      if (marker) {
        bump("slide marker turned into a slide reference");
        next.type = "citation";
        next.text = marker;
        return { block: next, changed: JSON.stringify(next) !== JSON.stringify(block) };
      }
      if (isProvenance(value)) {
        bump("extraction note moved to the source note");
        return { block: { type: "source", text: normalizeText(value) }, changed: true };
      }
      if (pageFooter(value)) { bump("page footer removed"); return { block: null, changed: true }; }
      const barePage = value.trim().match(/^Page\s*(\d+)$/i);
      if (barePage) {
        bump("bare page number turned into a page reference");
        next.type = "citation";
        next.text = `Page ${barePage[1]}`;
        return { block: next, changed: JSON.stringify(next) !== JSON.stringify(block) };
      }
      const duplicatePage = value.trim().match(/^Page\s*(\d+)\s*[—–-]\s*Page\s*\1$/i);
      if (duplicatePage) { bump("duplicated page reference simplified"); value = `Page ${duplicatePage[1]}`; }
      const unprefixed = slidePrefix(value);
      if (unprefixed !== null) {
        bump("slide prefix stripped from the text");
        value = unprefixed;
        if (!value) return { block: null, changed: true };
        if (isProvenance(value)) {
          bump("extraction note moved to the source note");
          return { block: { type: "source", text: normalizeText(value) }, changed: true };
        }
      }
    }

    value = normalizeText(value);
    if (type === "paragraph" || type === "heading" || type === "citation") value = stripLeadingMarker(value, false);
    if (value !== next.text) changed = true;
    next.text = value;
  }

  if (type === "heading" && isBlank(next.text)) { bump("empty heading removed"); return { block: null, changed: true }; }
  if (type === "paragraph" && isBlank(next.text)) { bump("empty paragraph removed"); return { block: null, changed: true }; }
  if (type === "list" && (!Array.isArray(next.items) || next.items.every(item => typeof item !== "string" || !item.trim()))) {
    bump("empty list removed");
    return { block: null, changed: true };
  }
  if (type === "table") {
    const columns = next.columns ?? [];
    const rows = next.rows ?? [];
    if (!columns.length || !rows.length) { bump("empty table removed"); return { block: null, changed: true }; }
  }

  return { block: next, changed };
}

function blockText(block) {
  if (typeof block.text === "string") return block.text.trim();
  if (Array.isArray(block.items)) return block.items.filter(item => typeof item === "string").join(" | ").trim();
  return "";
}

for (const semester of SEMESTERS) {
  if (onlySemester && semester !== onlySemester) continue;
  const dir = join(ROOT, "content", semester, "lectures");
  if (!existsSync(dir)) continue;
  const semStats = { files: 0, changed: 0, blocks: 0 };
  for (const name of readdirSync(dir).filter(file => file.endsWith(".js")).sort()) {
    const path = join(dir, name);
    const raw = readFileSync(path, "utf8");
    const prefix = raw.match(/^\s*window\.lectureData\s*=\s*/);
    if (!prefix) continue;
    const hadNewline = raw.endsWith("\n");
    const body = raw.slice(prefix[0].length).replace(/;\s*$/, "");
    const data = JSON.parse(body);
    stats.files += 1;
    semStats.files += 1;
    const original = data.blocks;
    const blocks = [];
    let previousLevel = null;
    let blockChanges = 0;

    for (const block of original) {
      const { block: next, changed } = transformBlock(block);
      if (!next) { blockChanges += 1; continue; }
      if (changed) blockChanges += 1;

      if (next.type === "heading") {
        const level = next.level;
        if (typeof level === "number" && previousLevel !== null && level > previousLevel + 1) {
          next.level = previousLevel + 1;
          bump("heading level skip corrected");
          blockChanges += 1;
        }
        previousLevel = next.level ?? previousLevel;
      }

      const previous = blocks[blocks.length - 1];
      const previousText = previous ? blockText(previous).toLowerCase() : "";
      const nextText = blockText(next).toLowerCase();
      const bothText = previous && ["heading", "paragraph"].includes(previous.type) && ["heading", "paragraph"].includes(next.type);
      if (bothText && nextText && previousText === nextText) {
        bump("adjacent duplicate line removed");
        blockChanges += 1;
        continue;
      }
      blocks.push(next);
    }

    // Running headers: a book page repeats its chapter title or its course code
    // above the page number. Same title three or more times in one lecture, each
    // with a different page number, is page furniture, so it moves to the note.
    const headerTitles = new Map();
    blocks.forEach((block, index) => {
      if (block.type !== "paragraph") return;
      const text = blockText(block);
      if (text.length > 90) return;
      const titled = text.match(/^(?:\d{1,4}\s+)?([A-Z][A-Za-z0-9&'’,.:\- ]{5,70}?)\s+(\d{1,4})$/);
      const coded = /^[A-Z]{2,4}-?\d{1,3}\s+\d{1,4}$/.test(text);
      const key = titled ? "t:" + titled[1].toLowerCase() : coded ? "c:" + text.replace(/\s*\d+$/, "").toLowerCase() : null;
      if (!key) return;
      if (!headerTitles.has(key)) headerTitles.set(key, []);
      headerTitles.get(key).push(index);
    });
    for (const indexes of headerTitles.values()) {
      if (indexes.length < 3) continue;
      for (const index of indexes) {
        const block = blocks[index];
        blocks[index] = { type: "source", text: blockText(block) };
        bump("running header moved to the source note");
        blockChanges += 1;
      }
    }

    // Things a rule must not decide: count them for the report.
    for (const block of blocks) {
      const text = typeof block.text === "string" ? block.text : "";
      if (block.type === "paragraph" && /^figure not available$/i.test(text.trim())) judgement.figurePlaceholder += 1;
      if (block.type === "paragraph" && (text.match(/[✓✔■❑●▪◦•]/g) ?? []).length >= 3) judgement.multiBullet += 1;
      if (block.type === "paragraph" && (text.match(/\|/g) ?? []).length >= 2) judgement.pipeRubble += 1;
      if (block.type === "table" && (block.columns ?? []).some(column => !String(column ?? "").trim())) judgement.emptyHeader += 1;
    }
    const seen = new Map();
    for (const block of blocks) {
      if (block.type !== "paragraph") continue;
      const text = blockText(block).toLowerCase();
      if (text.length < 12) continue;
      seen.set(text, (seen.get(text) ?? 0) + 1);
    }
    for (const count of seen.values()) if (count >= 3) judgement.repeatedLine += 1;
    for (let index = 0; index + 1 < blocks.length; index += 1) {
      const heading = blocks[index];
      const paragraph = blocks[index + 1];
      if (heading.type !== "heading" || paragraph.type !== "paragraph") continue;
      const headingText = blockText(heading).toLowerCase();
      const paragraphText = blockText(paragraph).toLowerCase();
      if (headingText.length >= 12 && paragraphText.startsWith(headingText) && paragraphText.length > headingText.length) {
        judgement.truncatedHeading += 1;
      }
    }

    if (!blockChanges) continue;
    stats.changed += 1;
    semStats.changed += 1;
    stats.blocks += blockChanges;
    semStats.blocks += blockChanges;
    if (examples.length < 6) examples.push(`${semester}/${name}: ${original.length} -> ${blocks.length} blocks, ${blockChanges} changed`);
    if (!apply) continue;
    data.blocks = blocks;
    writeFileSync(path, `window.lectureData = ${JSON.stringify(data)};${hadNewline ? "\n" : ""}`, "utf8");
  }
  stats.bySemester[semester] = semStats;
}

console.log(`${apply ? "APPLIED" : "DRY RUN"} — files scanned ${stats.files}, files changed ${stats.changed}`);
console.log(`blocks changed or moved: ${stats.blocks}, characters removed: ${stats.chars.toLocaleString("en-US")}`);
console.log("rules:");
for (const [rule, count] of Object.entries(stats.byRule).sort((a, b) => b[1] - a[1])) console.log(`  ${String(count).padStart(7)}  ${rule}`);
console.log("per semester:", JSON.stringify(stats.bySemester));
if (examples.length) console.log("examples:\n  " + examples.join("\n  "));
console.log("left for judgement (not changed):", JSON.stringify(judgement));
