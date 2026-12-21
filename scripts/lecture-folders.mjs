// Give both PowerShell generators the same folder names as the reader.
import { readFileSync } from "node:fs";
import utils from "../js/shared/content-utils.js";

const source = readFileSync(process.argv[2], "utf8");
const catalog = JSON.parse(source.slice(source.indexOf("{"), source.lastIndexOf("}") + 1));
const folders = {};
for (const entry of catalog.lectures) {
  const folder = utils.lectureFolder(entry);
  if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(folder)) {
    throw new Error(`Invalid folder for ${entry.id}`);
  }
  folders[entry.id] = folder;
}
console.log(JSON.stringify(folders));
