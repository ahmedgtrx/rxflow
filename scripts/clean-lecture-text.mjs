#!/usr/bin/env node
/**
 * Strips extraction junk out of the stored lecture text in content/<semester>/lectures/*.js.
 *
 * What it does, and nothing else:
 *   - removes stock-photo credits, social/book-piracy watermarks, university logo
 *     and copyright boilerplate, and slide-deck design markers
 *   - rejoins words that the extractor letter-spaced ("c o m b i n e d")
 *   - replaces a block of diagram OCR rubble with its caption when one survives,
 *     otherwise with "Figure not available"
 *
 * It never rewrites a sentence, never touches a figure, table, citation or source
 * block, and never touches a block whose text is mostly Arabic (real student
 * notes, not junk).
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

const STOCK = /\b(?:vector\s?stock(?:\.com)?(?:\/\d+)?|dreamstime(?:\.com)?|shutterstock(?:\.com)?|getty\s?images?|i\s?stock(?:photo)?(?:\.com)?|alamy(?:\.com)?|123\s?rf(?:\.com)?|freepik(?:\.com)?|depositphotos(?:\.com)?|adobe\s?stock|colourbox|bigstock(?:photo)?|stockfresh|pixabay(?:\.com)?|unsplash(?:\.com)?)\b/gi;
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

const stats = { files: 0, changed: 0, droppedBlocks: 0, placeholderBlocks: 0, captionBlocks: 0, editedBlocks: 0, removedChars: 0, byClass: { stock: 0, social: 0, brand: 0, rubble: 0 } };
const examples = [];
const samples = [];
let currentFile = "";

function cleanBlock(block) {
  if (["figure", "table", "citation", "source"].includes(block.type)) return block;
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
  for (const name of readdirSync(dir).filter(file => file.endsWith(".js")).sort()) {
    const path = join(dir, name);
    currentFile = `${semester}/${name}`;
    const raw = readFileSync(path, "utf8");
    const prefix = raw.match(/^\s*window\.lectureData\s*=\s*/);
    if (!prefix) continue;
    const hadNewline = raw.endsWith("\n");
    const body = raw.slice(prefix[0].length).replace(/;\s*$/, "");
    const data = JSON.parse(body);
    stats.files += 1;
    const beforeBlocks = data.blocks.length;
    const blocks = [];
    for (const block of data.blocks) {
      const next = cleanBlock(block);
      if (next) blocks.push(next);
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
console.log(`characters removed: ${stats.removedChars.toLocaleString("en-US")}`);
if (examples.length) console.log("examples:\n  " + examples.join("\n  "));
if (samples.length) console.log("samples:\n  " + samples.slice(0, 30).join("\n  "));
