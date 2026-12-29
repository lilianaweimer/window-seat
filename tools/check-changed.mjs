#!/usr/bin/env node
/* Checks names, braces, and formatting in the files this branch changes.

   npm run check    report the problems
   npm run fix      fix what can be fixed (formatting and braces), then report the rest

   A file counts as changed when it differs from the main branch, staged or not, or is new.
   Set CHECK_BASE to compare against another branch. Names and braces are ESLint rules in
   eslint.config.mjs, and formatting is Prettier with the settings in .prettierrc.json. */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHECKED_EXTENSIONS = [".html", ".js", ".mjs", ".css"];
const LINTED_EXTENSIONS = [".html", ".js", ".mjs"];

function git(...parts) {
  return execFileSync("git", parts, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function lines(text) {
  return text.split("\n").filter((line) => line !== "");
}

export function changedFiles(base) {
  let mergeBase;
  try {
    mergeBase = git("merge-base", base, "HEAD").trim();
  } catch {
    throw new Error(
      `Could not find "${base}" to compare against. Run "git fetch origin main", ` +
        "or set CHECK_BASE to the branch this work started from.",
    );
  }
  const changed = lines(git("diff", "--name-only", "--diff-filter=ACMR", mergeBase));
  const untracked = lines(git("ls-files", "--others", "--exclude-standard"));
  return [...new Set([...changed, ...untracked])]
    .filter((file) => CHECKED_EXTENSIONS.includes(extname(file)) && existsSync(join(root, file)))
    .sort();
}

async function loadTools() {
  try {
    const [{ ESLint }, prettier] = await Promise.all([import("eslint"), import("prettier")]);
    return { ESLint, prettier };
  } catch {
    throw new Error('The check tools are not installed yet. Run "npm install" first.');
  }
}

/* Returns the problems in one file's text as lines to print, and the fixed text when asked. */
export async function checkText(text, file, { fix = false } = {}) {
  const { ESLint, prettier } = await loadTools();
  const filePath = join(root, file);
  const problems = [];
  let current = text;

  if (LINTED_EXTENSIONS.includes(extname(file))) {
    const eslint = new ESLint({ cwd: root, fix });
    const [result] = await eslint.lintText(current, { filePath });
    current = result.output ?? current;
    for (const message of result.messages) {
      const rule = message.ruleId ? ` (${message.ruleId})` : "";
      problems.push(`${file}:${message.line}:${message.column} ${message.message}${rule}`);
    }
  }

  const options = { ...(await prettier.resolveConfig(filePath)), filepath: filePath };
  try {
    if (fix) {
      current = await prettier.format(current, options);
    } else if (!(await prettier.check(current, options))) {
      problems.push(`${file} is not formatted. "npm run fix" formats it.`);
    }
  } catch (error) {
    problems.push(`${file} could not be formatted: ${error.message.split("\n")[0]}`);
  }
  return { problems, output: current };
}

async function main() {
  const fix = process.argv.includes("--fix");
  const files = changedFiles(process.env.CHECK_BASE || "origin/main");
  const problems = [];
  for (const file of files) {
    const text = readFileSync(join(root, file), "utf8");
    const result = await checkText(text, file, { fix });
    if (fix && result.output !== text) {
      writeFileSync(join(root, file), result.output);
      console.log(`Fixed ${file}`);
    }
    problems.push(...result.problems);
  }
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    console.error(`\n${problems.length} problem(s) in the changed files.`);
    process.exit(1);
  }
  console.log(`Checked ${files.length} changed file(s). No problems.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
