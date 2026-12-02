import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const directory = resolve("dist/pages");
const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
const entries = [["index.html", "story"], ["overview/index.html", "overview"], ["roof.html", "roof"]];

for (const [file, page] of entries) {
  const html = readFileSync(resolve(directory, file), "utf8");
  if (!html.includes('data-page="' + page + '"')) throw new Error("Wrong page entrypoint: " + file);
  const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
  for (const reference of references) {
    const asset = new URL(reference, "https://static.invalid" + base + "/" + file);
    if (asset.origin !== "https://static.invalid") continue;
    if (!asset.pathname.startsWith(base + "/") || !existsSync(resolve(directory, asset.pathname.slice(base.length + 1)))) {
      throw new Error("Missing static asset " + reference + " in " + file);
    }
  }
}

for (const file of [
  "brandmark.svg", "favicon.svg", "neighborhood.webp", ".nojekyll",
  "story/orbital-cloud.webp", "story/canopy-residence.webp", "story/monsoon-sky.webp", "story/courtyard-roof.webp", "story/garden-cistern.webp", "story/solar-canopy.webp",
  "story/editorial.woff2", "story/editorial-italic.woff2", "story/reading.woff2", "story/OFL.txt",
]) {
  if (!existsSync(resolve(directory, file))) throw new Error("Missing product asset: " + file);
}

const bundle = readdirSync(resolve(directory, "assets"))
  .filter((file) => file.endsWith(".js"))
  .map((file) => readFileSync(resolve(directory, "assets", file), "utf8"))
  .join("\n");
for (const feature of ["Catch the sun.", "One canopy. Two harvests.", "Pause scene animation", "Your sun and rain plan", "Your water year",
  "Run a storm over your roof", "Rehearse a drier year", "Try a rain-free spell", "What water price makes it pay?",
  "Your plan with Dew", "One roof. Two harvests.", "Estimated generation", "Canopy footprint",
  "TANK SIZING INSIGHT", "Dew, your sun and rain companion", "Savings and payback", "Government schemes", "Supplies & installers", "HydroLens-Project-Blueprint.pdf", "overview/"]) {
  if (!bundle.includes(feature)) throw new Error("Missing product feature: " + feature);
}
console.log("Landing, overview, roof and product assets verified for " + (base || "/") + ".");
