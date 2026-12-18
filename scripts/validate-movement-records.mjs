import { readFile } from "node:fs/promises";

const path = new URL("../data/movement-records/records.json", import.meta.url);
const raw = await readFile(path, "utf8");
const records = JSON.parse(raw);

const required = ["slug","name","region","shortDescription","contentStatus","animationStatus","plane","axis","primaryMuscles","source"];
let errors = 0;
const seen = new Set();

for (const [i, r] of records.entries()) {
  for (const key of required) {
    if (!(key in r) || r[key] === "" || r[key] === null || r[key] === undefined) {
      console.error(`Record ${i} (${r.slug ?? "?"}) missing ${key}`);
      errors++;
    }
  }
  if (seen.has(r.slug)) { console.error(`Duplicate slug: ${r.slug}`); errors++; }
  seen.add(r.slug);
  if (!Array.isArray(r.primaryMuscles) || r.primaryMuscles.length === 0) {
    console.error(`Record ${r.slug} must have primaryMuscles[]`);
    errors++;
  }
  if (!r.source?.url || !r.source?.title || !r.source?.license) {
    console.error(`Record ${r.slug} missing source url/title/license`);
    errors++;
  }
  if (r.contentStatus !== "draft") {
    console.error(`Record ${r.slug} must remain draft until reviewed`);
    errors++;
  }
}

console.log(`Validated ${records.length} movement records (${errors} errors).`);
if (errors > 0) process.exit(1);
