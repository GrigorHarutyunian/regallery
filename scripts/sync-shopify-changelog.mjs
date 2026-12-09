import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputPath = path.resolve(rootDir, "shop-app/data/changelog.js");

const SECTION_TYPE_MAP = {
  added: "added",
  improved: "improved",
  changed: "changed",
  fixed: "fixed",
  removed: "removed",
};

function parseChangelogMarkdown(markdown) {
  const lines = markdown.split(/\r?\n/);
  const releases = [];
  let currentRelease = null;
  let currentType = "other";

  for (const rawLine of lines) {
    const line = rawLine.trim();

    // Match version headers like:
    // ## 1.0.7 (2026-12-10)
    // ## [1.0.7] - 2026-12-10
    const versionMatch = line.match(
      /^##\s+\[?([0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?)\]?(?:\s*[-–—(]\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}\.[0-9]{2}\.[0-9]{4})\s*\)?)?/,
    );
    if (versionMatch) {
      if (currentRelease) {
        releases.push(currentRelease);
      }
      currentRelease = {
        version: versionMatch[1],
        date: versionMatch[2] || "",
        items: [],
      };
      currentType = "other";
      continue;
    }

    if (!currentRelease) continue;

    // Match section headings like: ### Added, ### Improved, ### Changed, ### Fixed
    const sectionMatch = line.match(/^###\s+(.+)$/);
    if (sectionMatch) {
      const key = sectionMatch[1].trim().toLowerCase();
      currentType = SECTION_TYPE_MAP[key] || "other";
      continue;
    }

    // Match bullet items: - Something or * Something
    const bulletMatch = line.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      currentRelease.items.push({
        type: currentType,
        text: bulletMatch[1].trim(),
      });
      continue;
    }

    // Append continuation lines to the last bullet item
    if (
      line &&
      currentRelease.items.length > 0 &&
      !line.startsWith("#")
    ) {
      const lastItem = currentRelease.items[currentRelease.items.length - 1];
      lastItem.text = `${lastItem.text} ${line}`;
    }
  }

  if (currentRelease) {
    releases.push(currentRelease);
  }

  return releases;
}

function resolveInputPath() {
  const candidates = [
    process.argv[2],
    process.env.SHOPIFY_CHANGELOG_PATH,
    path.resolve(rootDir, "../../regallery-shopify/CHANGELOG.md"),
  ].filter(Boolean);

  return candidates.find((candidate) => existsSync(candidate));
}

const inputPath = resolveInputPath();

if (!inputPath) {
  console.warn(
    "Shopify CHANGELOG.md not found; keeping existing shop-app/data/changelog.js.",
  );
  process.exit(0);
}

const markdown = readFileSync(inputPath, "utf8");
const releases = parseChangelogMarkdown(markdown);

if (releases.length === 0) {
  console.warn(
    `No releases parsed from ${inputPath}; keeping existing shop-app/data/changelog.js.`,
  );
  process.exit(0);
}

const output = `// Auto-generated from regallery-shopify/CHANGELOG.md\nexport const changelogData = ${JSON.stringify(releases, null, 2)};\n`;
writeFileSync(outputPath, output, "utf8");
console.log(`Synced ${releases.length} releases to shop-app/data/changelog.js from ${inputPath}`);
