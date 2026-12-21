#!/usr/bin/env node
/**
 * Strips extraction junk out of stored lecture text in content/<semester>/lectures/ and its subfolders.
 *
 * What it does, and nothing else:
 *   - removes stock-photo credits, social/book-piracy watermarks, university logo
 *     and copyright boilerplate, and slide-deck design markers
 *   - rejoins words that the extractor letter-spaced ("c o m b i n e d")
 *   - replaces a block of diagram OCR rubble with its caption when one survives,
 *     otherwise with "Figure not available"
 *   - second pass: removes the publisher's Arabic copyright notice, the
 *     Egyptian IP-law paragraph, the author list under "المؤلفون", the
 *     "MEDSTUDY ..." running page headers, repeated course-code footers, and
 *     the short non-word scraps the extractor leaves behind ("REN? 7 i", "Wk")
 *
 * It never rewrites a sentence, never touches a figure, table, citation or source
 * block, and never touches Arabic that reads like study material: a block is only
 * removed for Arabic when it carries the copyright notice's own vocabulary.
 * Reversed and presentation-form Arabic is matched too, since some PDF exports
 * store it that way.
 *
 *   node scripts/clean-lecture-text.mjs            # dry run: report only
 *   node scripts/clean-lecture-text.mjs --apply    # write the files
 *   node scripts/clean-lecture-text.mjs --semester=101 --apply
 *   DEBUG=1 ...                                    # print what it is matching
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SEMESTERS = ["101", "102", "201", "202", "301", "302", "401", "402", "501", "502"];
const apply = process.argv.includes("--apply");
const debug = process.env.DEBUG === "1";
const sampleEvery = Number(process.env.SAMPLE ?? 0);
const onlySemester = (process.argv.find(arg => arg.startsWith("--semester=")) ?? "").split("=")[1];

const STOCK = /\b(?:vector\s?stock(?:\.com)?(?:\/\d+)?|dreamstime(?:\.com)?|shutterstock(?:\.com)?|getty\s?images?|i\s?stock(?:photo)?(?:\.com)?|alamy(?:\.com)?|123\s?rf(?:\.com)?|freepik(?:\.com)?|depositphotos(?:\.com)?|adobe\s?stock|colourbox|bigstock(?:photo)?|stockfresh|can\s?stock\s?photo(?:\.com)?|pixabay(?:\.com)?|unsplash(?:\.com)?)\b/gi;
const SOCIAL = /(?:https?:\/\/(?:www\.)?(?:facebook|instagram|t\.me|telegram|whatsapp|youtube)\.\S+|(?:www\.)?(?:facebook|instagram|t\.me|telegram)\.com\/\S+|\bALGRAWANY\b)/gi;
const BRAND = /(?:MISR\s+UNIVERSITY\s+FOR\s+SCIENCE\s*(?:&|AND)?\s*TECHNOLOGY|MISR\s+UNIVERSITY|N?IVERSITY\s+FOR\s+SCIENCE|N?OWLEDGE\s+IS\s+POWER|\bMUS\s+GY\b)/gi;
const LEGAL = /(?:CamScanner|الممسوحة ضوئيا|All rights reserved\.?|Copyright\s*©\s*\d{4}[^.]*\.?|Downloaded from\s+\S+)/gi;
const PURE_MARKER = [
  /^\s*Page\s*\d+(?:\s*of\s*\d+)?\s*$/i,
  /^\s*Designed by\b.*$/i,
  /^\|?\s*Page\s*\d+\s*\|?\s*$/i,
  /^\s*[\s&|·•.,:;\-]*$/,
  /^(?:All rights reserved|Apart from any use permitted under|No part of this publication)/i,
  /^The Faculty of Medicine\b.*(?:committed to graduating|aspires to be)/i
];
const LETTER_SPACED = /(?:^|\s)(?:\b[A-Za-z]\b\s+){3,}[A-Za-z]\b/g;
const ZERO_WIDTH = /[\u200b\u200c\u200d\u200e\u200f\ufeff\u202a-\u202e\u2066-\u2069]/g;
const CAPTION = /^(diagram|figure|fig\.?|chart|graph|image|illustration|table|flowchart|algorithm)\b/i;
const PLACEHOLDER = "Figure not available";

const arabicLetters = text => (text.match(/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g) ?? []).length;
const latinLetters = text => (text.match(/[A-Za-z]/g) ?? []).length;

// The extractor spaced some words out one letter at a time; join them back.
function normalize(text) {
  return String(text)
    .replace(ZERO_WIDTH, "")
    .replace(LETTER_SPACED, match => {
      const lead = match.match(/^\s*/)[0];
      const trail = match.match(/\s*$/)[0];
      const letters = match.slice(lead.length, match.length - trail.length).replace(/[^A-Za-z]/g, "");
      return lead + letters + (trail ? " " : "");
    });
}

// Label soup: the OCR of a picture rather than a sentence. Prose, Arabic notes
// and short lines never qualify.
function isDiagramRubble(text) {
  const value = text.trim();
  if (value.length < 25) return false;
  const tokens = value.split(/\s+/);
  if (tokens.length < 6) return false;
  const arabic = arabicLetters(value);
  const latin = latinLetters(value);
  if (arabic > latin) return false;
  // Bilingual notes: a substantial Arabic half means real content, not labels.
  if (arabic * 4 >= latin) return false;
  // Real paragraphs: several sentences with proper capitals. Never rubble.
  if (tokens.length >= 20 && (value.match(/[.!?]\s+[A-Z]/g) ?? []).length >= 2) return false;
  const latinWords = tokens.filter(token => /[A-Za-z]{3,}/.test(token)).length / tokens.length;
  if (arabic > 0) {
    if (latinWords < 0.45) return true;
    // A short fragment of a drawing label rather than a sentence.
    return tokens.length <= 5 && value.length < 45;
  }
  if (latinWords >= 0.45) return false;
  if (tokens.length < 10) return false;
  const numeric = tokens.filter(token => /^[\d.,%()\-–/]+$/.test(token)).length / tokens.length;
  const odd = [...value].filter(character => !/[\p{L}\p{N}\s.,;:()\-–—/%°'"…•✓=+<>[\]]/u.test(character)).length / value.length;
  if (numeric > 0.5 && odd > 0.05) return true;
  const short = tokens.filter(token => token.length <= 2).length / tokens.length;
  return short > 0.4 && latinWords < 0.4 && odd > 0.05;
}

function captionOf(text) {
  const first = text.trim().split(/\n/)[0].trim();
  const match = first.match(/^(?:diagram|figure|fig\.?|chart|graph|image|illustration|table|flowchart|algorithm)\b[\s\w:,\-–()/'’]{0,70}/i);
  if (!match) return null;
  const caption = match[0].replace(/[\s:,\-–(]+$/, "").replace(/\s+/g, " ").trim();
  const words = caption.split(/\s+/);
  if (words.length < 2 || words.length > 12) return null;
  return caption;
}

// ---------------------------------------------------------------------------
// Second rule set: publisher / copyright boilerplate, and extraction scraps.
//
// The first pass left Arabic alone on purpose, so a whole class survived: the
// Arabic copyright notice, the 2002 Egyptian IP-law paragraph, the publisher's
// author list, "MedStudy [2025]", "MEDSTUDY DR ..." running page headers, and
// the short non-word scraps the extractor leaves behind ("REN? 7 i ١ ُ", "Wk",
// "»ص« (4", "By/ e 52 of 69"). This pass removes those, and only those.
// ---------------------------------------------------------------------------
const ARABIC_LETTER = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const arabicNormal = text => String(text).normalize("NFKC").replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, "");

// Vocabulary of a copyright / publisher notice. The strong list is the notice's
// own words; the weak list only counts alongside a strong hit.
const AR_STRONG = [
  /حقوق\s*النشر/, /حقوق[\s\S]{0,25}النشر/, /جميع\s*الحقوق/, /الحقوق\s*محفوظة/, /الملكية\s*الفكرية/,
  /قانون\s*(?:حقوق|الملكية)/, /إعادة\s*إنتاج/, /اعادة\s*انتاج/, /إذن\s*كتابي/,
  /لطلبات\s*ال[إا]ذن/, /يرجى\s*الكتابة/, /المؤلفون/, /محمية\s*بموجب/
];
const AR_WEAK = [
  /المنشور/, /استنساخ/, /توزيعه/, /وسائل\s*إلكترونية/, /اقتباسات\s*قصيرة/,
  /المراجعات\s*النقدية/, /الترجمة/, /التسجيل/, /وفقا\s*لقانون/
];

function arabicBoilerplate(text) {
  const value = arabicNormal(text);
  if (!ARABIC_LETTER.test(value)) return false;
  const reversed = [...value].reverse().join("");
  const hits = list => list.filter(pattern => pattern.test(value) || pattern.test(reversed)).length;
  const strong = hits(AR_STRONG);
  const weak = hits(AR_WEAK);
  if (strong >= 1 && value.trim().length <= 160) return true;
  return strong + weak >= 2;
}

// The publisher's author list: "] [عزالدين عماد.1" - a name with an index.
const AR_AUTHOR_LINE = /^[\u0600-\u06FF][\u0600-\u06FF\s]{1,30}\.\s?\d{1,2}$/;
const PUBLISHER = /^MED\s?STUDY\b/i;
const COURSE_CODE = /^[A-Z]{2,4}\s?-?\s?\d{3}$/;

const AR_LETTERS = "\\u0600-\\u06FF\\u0750-\\u077F\\uFB50-\\uFDFF\\uFE70-\\uFEFF";
const hasArabicWord = text => new RegExp(`[${AR_LETTERS}]{3,}`).test(text);
const VOWEL = /[aeiouy]/i;

// One token that means something on its own: an Arabic word (in either the
// standard block or the presentation forms a PDF export can use), a dotted or
// all-caps abbreviation (N.B., I.V.C, HPV, MCQs), a term with a number or a
// charge in it (B12, T1, O2, Ca++), or a real English word.
function keepsWord(token) {
  const letters = token.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").replace(new RegExp(`[^A-Za-z${AR_LETTERS}]`, "g"), "");
  if (!letters) return false;
  if (hasArabicWord(letters)) return true;
  if (/[A-Za-z]/.test(letters) && /\d/.test(token)) return true;   // B12, T1, O2
  if (/[A-Za-z]/.test(letters) && /[+⁺]/.test(token)) return true; // Ca++, H+
  if (/^[IVX]+\.$/.test(token)) return true;                      // Roman numeral heading
  // Trim the decoration the extractor leaves around a label, but keep a
  // trailing ? or ! so a sentence opener is not mistaken for a label.
  const core = token.replace(/^[^\p{L}\p{N}]+/u, "").replace(/[^\p{L}\p{N}?!]+$/u, "");
  for (const part of core.split(/[\/:]/)) {
    if (/^[A-Z](?:\.[A-Z])+$/.test(part)) return true;               // N.B, I.V.C
    if (/^[A-Z]{2,}[a-z]{0,2}$/.test(part)) return true;             // HPV, MCQs, BLOOD
    if (/^[A-Z&]{2,}$/.test(part)) return true;                      // H&E
    const bare = part.replace(/[^A-Za-z]/g, "");
    if (/^[A-Za-z]{4,}$/.test(bare) && VOWEL.test(bare) && /[a-z]/.test(bare)) return true; // N-acetylgalactosamine
    if (/^(?:[a-z]{3,}|[A-Z][a-z]{2,}|[A-Z]{3,})$/.test(part) && VOWEL.test(part)) return true;
  }
  return false;
}

// A number with a unit is a measurement, not a scrap: a reference range or a
// potential is content even when it sits on a line of its own.
const MEASURE = /(?:\d\s?\/?\s?(?:mm|cm|nm|µm|μm|kg|mg|µg|ml|dl|fl|pg|µl|mmol|mol|kda|da|mmhg|mv|g|m|l|%|°c)\b|°|\bph\b)/i;

// A short block with no word in it: label soup, a page footer, a stray panel
// letter. Prose, abbreviations, Arabic, measurements and anything longer than
// 30 characters never qualify. Any real amount of Arabic keeps the block: a
// mangled Arabic note is still a note, and the boilerplate rule is the only
// thing that removes Arabic.
function isScrap(text) {
  const value = String(text).trim();
  if (!value || value.length > 30) return false;
  if ((value.match(new RegExp(`[${AR_LETTERS}]`, "g")) ?? []).length >= 3) return false;
  if (MEASURE.test(value)) return false;
  if (/[.!?]\s+[A-Z\u0600-\u06FF]/.test(value)) return false;
  const tokens = value.split(/\s+/).filter(Boolean);
  if (tokens.length > 6) return false;
  return !tokens.some(keepsWord);
}

function blockText(block) {
  if (typeof block.text === "string") return block.text;
  if (Array.isArray(block.items)) return block.items.filter(item => typeof item === "string").join(" | ");
  return "";
}

// Page furniture: a course code repeated on every page, and in a publisher's
// PDF the all-caps running header above it.
function runningHeaders(blocks, publisherFile) {
  const counts = new Map();
  for (const block of blocks) {
    const value = blockText(block).trim();
    if (value && value.length <= 40) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const repeated = new Set();
  for (const [value, count] of counts) {
    if (count < 3) continue;
    if (COURSE_CODE.test(value)) { repeated.add(value); continue; }
    if (publisherFile && /^[A-Z][A-Z\s&.\-]{2,}$/.test(value)) repeated.add(value);
  }
  return repeated;
}

// What, if anything, this text is: a named junk class, or null to keep it.
function junkClass(text, ctx) {
  const value = String(text).trim();
  if (!value) return null;
  if (PUBLISHER.test(value)) return "publisher";
  if (ctx.running.has(value)) return "runningHeader";
  if (ctx.publisher) {
    const bare = arabicNormal(value).replace(/^[\][()\s]+/, "").trim();
    if (AR_AUTHOR_LINE.test(bare)) return "authorList";
  }
  if (arabicBoilerplate(value)) return "arabic";
  if (isScrap(value)) return "scrap";
  return null;
}

// Drops the logo / credit / marker phrases out of one line.
function cleanLine(line) {
  let value = line.replace(STOCK, " ").replace(SOCIAL, " ").replace(BRAND, " ").replace(LEGAL, " ");
  value = value.replace(/^[&|]\s*(?:[A-Z]{2,4}\s+){2,}/, "");
  return value.replace(/[ \t]{2,}/g, " ").trim();
}

function cleanText(text) {
  const kept = [];
  for (const line of String(text).split("\n")) {
    const cleaned = cleanLine(line);
    if (!cleaned) continue;
    if (PURE_MARKER.some(pattern => pattern.test(cleaned))) continue;
    if (!/\p{L}/u.test(cleaned)) continue;
    kept.push(cleaned);
  }
  return kept.join("\n").trim();
}

const stats = { files: 0, changed: 0, droppedBlocks: 0, placeholderBlocks: 0, captionBlocks: 0, editedBlocks: 0, removedChars: 0, byClass: { stock: 0, social: 0, brand: 0, rubble: 0, arabic: 0, publisher: 0, authorList: 0, runningHeader: 0, scrap: 0 } };
const removed = [];
let currentCtx = { publisher: false, running: new Set() };
const examples = [];
const samples = [];
let currentFile = "";

function cleanBlock(block, ctx = currentCtx) {
  if (["figure", "table", "citation", "source"].includes(block.type)) return block;
  if (block.type === "paragraph" || block.type === "heading") {
    const value = typeof block.text === "string" ? block.text : "";
    const kind = junkClass(value, ctx);
    if (kind) {
      stats.byClass[kind] += 1;
      stats.removedChars += value.length;
      removed.push({ file: currentFile, kind, type: block.type, text: value });
      if (debug && stats.byClass[kind] <= 6) console.log(kind.toUpperCase() + ":", JSON.stringify(value.slice(0, 120)));
      if (sampleEvery && stats.byClass[kind] % sampleEvery === 0) samples.push(`${kind.toUpperCase()} ${currentFile} :: ${JSON.stringify(value.slice(0, 200))}`);
      return null;
    }
  }
  if (block.type === "details") {
    const detailText = typeof block.text === "string" ? block.text : "";
    if (!detailText) return block;
    const cleanedDetail = cleanText(normalize(detailText));
    if (cleanedDetail === detailText) return block;
    stats.editedBlocks += 1;
    stats.removedChars += detailText.length - cleanedDetail.length;
    return { ...block, text: cleanedDetail };
  }
  const text = block.text;
  if (typeof text === "string" && text) {
    const before = text.length;
    if (STOCK.test(text)) stats.byClass.stock += 1;
    STOCK.lastIndex = 0;
    if (SOCIAL.test(text)) stats.byClass.social += 1;
    SOCIAL.lastIndex = 0;
    if (BRAND.test(text)) stats.byClass.brand += 1;
    BRAND.lastIndex = 0;
    const normalized = normalize(text);
    if (isDiagramRubble(normalized)) {
      stats.byClass.rubble += 1;
      const caption = captionOf(normalized);
      if (caption) {
        stats.captionBlocks += 1;
        stats.removedChars += before - caption.length;
        if (debug && stats.captionBlocks <= 8) console.log("CAPTION:", JSON.stringify(normalized.slice(0, 110)), "=>", JSON.stringify(caption));
        return { ...block, text: caption };
      }
      stats.placeholderBlocks += 1;
      stats.removedChars += before - PLACEHOLDER.length;
      if (debug && stats.placeholderBlocks <= 8) console.log("PLACEHOLDER:", JSON.stringify(normalized.slice(0, 130)));
      if (sampleEvery && stats.placeholderBlocks % sampleEvery === 0) samples.push(`PLACEHOLDER ${currentFile} :: ${JSON.stringify(normalized.slice(0, 240))}`);
      return { ...block, text: PLACEHOLDER };
    }
    const cleaned = cleanText(normalized);
    if (cleaned !== text) {
      stats.editedBlocks += 1;
      stats.removedChars += before - cleaned.length;
      if (debug && stats.editedBlocks <= 10) console.log("EDIT:", JSON.stringify(text.slice(0, 110)), "=>", JSON.stringify(cleaned.slice(0, 110)));
      if (sampleEvery && stats.editedBlocks % sampleEvery === 0) samples.push(`EDIT ${currentFile} :: ${JSON.stringify(text.slice(0, 150))} => ${JSON.stringify(cleaned.slice(0, 150))}`);
      if (!cleaned) {
        stats.droppedBlocks += 1;
        removed.push({ file: currentFile, kind: "legacy", type: block.type, text });
        if (sampleEvery && before > 200) samples.push(`REMOVED-LONG ${currentFile} :: ${JSON.stringify(text.slice(0, 300))}`);
        return null;
      }
      return { ...block, text: cleaned };
    }
  }
  if (Array.isArray(block.items)) {
    const items = [];
    let changed = false;
    for (const item of block.items) {
      if (typeof item !== "string") { items.push(item); continue; }
      const normalized = normalize(item);
      const kind = junkClass(item, ctx);
      if (kind) { stats.byClass[kind] += 1; removed.push({ file: currentFile, kind, type: "item", text: item }); changed = true; continue; }
      if (isDiagramRubble(normalized)) { stats.byClass.rubble += 1; changed = true; continue; }
      const cleaned = cleanText(normalized);
      if (cleaned !== item) { stats.editedBlocks += 1; stats.removedChars += item.length - cleaned.length; changed = true; }
      if (cleaned) items.push(cleaned);
    }
    if (changed) {
      if (!items.length) { stats.droppedBlocks += 1; return null; }
      return { ...block, items };
    }
  }
  return block;
}

if (process.env.SELFTEST === "1") {
  const cases = [
    "بسم الله الرحمن الرحيم ( م عل ال كان ح ب س وا ا ل اقالن م ال إ ل ع ال نت أ ك ن إ ا نمت ل ح ميمع ال ( ميم العظميم هللا صدق )32 االمية-البقرة سورة) الرحيم الرحمن هللا بسم Prof. Di",
    "o Increased TBG as in pregnancy →↑↑total T3 & T4 but free T3 & T4 are normal.",
    "• Chalamydia✓✓",
    "Must be c o m b i n e d with Cilastatin to inhibit renal dipeptidase.",
    "O B J E C T I V E S",
    "Diagram of Oogenesis ‏دمتها‎ ne ‏ات‎ 0 51 | J Py ed Jr ‏مس‎",
    "The uterine tubes are the site of fertilization between the oocytes and sperms.",
    "200 200 195 Diagnosis and treatment 99.6th 195 190 98th 190 185 Boys 0–20 yrs 91st 185 180 75th",
    "Normal range of WBC: Adults:4000-11,000/μι VectorStock.com/1745945"
  ];
  for (const value of cases) {
    const normalized = normalize(value);
    console.log(JSON.stringify(value), "=> rubble:", isDiagramRubble(normalized), "| clean:", JSON.stringify(cleanText(normalized)));
  }
  process.exit(0);
}

for (const semester of SEMESTERS) {
  if (onlySemester && semester !== onlySemester) continue;
  const dir = join(ROOT, "content", semester, "lectures");
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir, { recursive: true }).filter(file => file.endsWith(".js")).sort()) {
    const path = join(dir, name);
    currentFile = `${semester}/${name}`;
    const raw = readFileSync(path, "utf8");
    const prefix = raw.match(/^\s*window\.lectureData\s*=\s*/);
    if (!prefix) continue;
    const hadNewline = raw.endsWith("\n");
    const body = raw.slice(prefix[0].length).replace(/;\s*$/, "");
    const data = JSON.parse(body);
    stats.files += 1;
    const publisherFile = data.blocks.some(block => PUBLISHER.test(blockText(block).trim()));
    currentCtx = { publisher: publisherFile, running: runningHeaders(data.blocks, publisherFile) };
    const beforeBlocks = data.blocks.length;
    const blocks = [];
    for (const block of data.blocks) {
      const next = cleanBlock(block, currentCtx);
      if (!next) continue;
      // A title the cover repeats, or the same running line twice in a row.
      const previous = blocks[blocks.length - 1];
      const sameText = previous && (previous.type === "heading" || previous.type === "paragraph") &&
        (next.type === "heading" || next.type === "paragraph") &&
        blockText(previous).trim().toLowerCase() === blockText(next).trim().toLowerCase();
      if (sameText) {
        stats.byClass.duplicate = (stats.byClass.duplicate ?? 0) + 1;
        removed.push({ file: currentFile, kind: "duplicate", type: next.type, text: blockText(next) });
        continue;
      }
      blocks.push(next);
    }
    if (JSON.stringify(blocks) === JSON.stringify(data.blocks)) continue;
    stats.changed += 1;
    if (examples.length < 8) examples.push(`${semester}/${name}: blocks ${beforeBlocks} -> ${blocks.length}`);
    data.blocks = blocks;
    if (!apply) continue;
    writeFileSync(path, `window.lectureData = ${JSON.stringify(data)};${hadNewline ? "\n" : ""}`, "utf8");
  }
}

console.log(`${apply ? "APPLIED" : "DRY RUN"} — files scanned ${stats.files}, files changed ${stats.changed}`);
console.log(`blocks: edited ${stats.editedBlocks}, removed ${stats.droppedBlocks}, caption kept ${stats.captionBlocks}, placeholder ${stats.placeholderBlocks}`);
console.log(`blocks matched: stock ${stats.byClass.stock}, social ${stats.byClass.social}, brand ${stats.byClass.brand}, rubble ${stats.byClass.rubble}`);
console.log(`second pass: arabic ${stats.byClass.arabic}, publisher ${stats.byClass.publisher}, author list ${stats.byClass.authorList}, running header ${stats.byClass.runningHeader}, scrap ${stats.byClass.scrap}, duplicate ${stats.byClass.duplicate ?? 0}`);
console.log(`characters removed: ${stats.removedChars.toLocaleString("en-US")}`);
if (examples.length) console.log("examples:\n  " + examples.join("\n  "));
if (process.env.DUMP) {
  writeFileSync(process.env.DUMP, JSON.stringify(removed, null, 1), "utf8");
  console.log(`removals written to ${process.env.DUMP} (${removed.length})`);
}
if (samples.length) console.log("samples:\n  " + samples.slice(0, 30).join("\n  "));
