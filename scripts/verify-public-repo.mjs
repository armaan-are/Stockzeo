import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const requiredFiles = [
  ".github/CODE_OF_CONDUCT.md",
  ".github/CONTRIBUTING.md",
  "LICENSE",
  "README.md",
  ".github/SECURITY.md",
  "docs/legal/THIRD_PARTY_NOTICES.md",
  "docs/legal/TRADEMARKS.md",
  "public/marketing/stockzeo-guest-trade.png",
  "public/marketing/stockzeo-challenges.jpg",
];
const forbiddenPathPatterns = [
  /(^|\/)\.env(?!\.example$)/,
  /\.(?:db|key|mobileprovision|p12|p8|pem|sqlite|sqlite3)$/i,
  /(^|\/)(?:node_modules|\.next|DerivedData)(\/|$)/,
];
const secretPatterns = [
  { label: "private key", pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { label: "AWS access key", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: "GitHub token", pattern: /\bgh[oprsu]_[A-Za-z0-9]{30,}\b/ },
  { label: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
  { label: "Slack token", pattern: /\bxox[baprs]-[0-9A-Za-z-]{20,}\b/ },
];

const failures = [];
const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
  { cwd: root, encoding: "utf8" }
)
  .split("\0")
  .filter(Boolean);

for (const required of requiredFiles) {
  if (!files.includes(required)) failures.push(`Required public file is missing: ${required}`);
}

for (const file of files) {
  if (forbiddenPathPatterns.some((pattern) => pattern.test(file))) {
    failures.push(`Sensitive or generated path is publishable: ${file}`);
    continue;
  }

  const absolute = path.join(root, file);
  if (!existsSync(absolute)) continue;
  const metadata = statSync(absolute);
  if (!metadata.isFile() || metadata.size > 1_000_000) continue;
  const bytes = readFileSync(absolute);
  if (bytes.includes(0)) continue;
  const content = bytes.toString("utf8");

  for (const { label, pattern } of secretPatterns) {
    if (pattern.test(content)) failures.push(`${label} pattern found in ${file}`);
  }
}

const rootPackage = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
if (rootPackage.license !== "AGPL-3.0") {
  failures.push("package.json must declare AGPL-3.0.");
}

if (failures.length) {
  console.error("Public repository verification failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Public repository verification passed for ${files.length} publishable files.`);
}
