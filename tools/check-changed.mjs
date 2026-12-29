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

function git(folder, ...parts) {
  const options = { cwd: folder, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] };
  return execFileSync("git", parts, options);
}

// Git is asked for names split by a zero byte, so a name with unusual letters comes back as is.
function names(output) {
  return output.split("\0").filter((name) => name !== "");
}

export function changedFiles(base, folder = root) {
  let mergeBase;
  try {
    mergeBase = git(folder, "merge-base", base, "HEAD").trim();
  } catch {
    throw new Error(
      `Could not find "${base}" to compare against. Run "git fetch origin main", ` +
        "or set CHECK_BASE to the branch this work started from.",
    );
  }
  const changed = names(git(folder, "diff", "-z", "--name-only", "--diff-filter=ACMR", mergeBase));
  const untracked = names(git(folder, "ls-files", "-z", "--others", "--exclude-standard"));
  return [...new Set([...changed, ...untracked])]
    .filter((file) => CHECKED_EXTENSIONS.includes(extname(file)) && existsSync(join(folder, file)))
    .sort();
}

let tools;
async function loadTools() {
  try {
    tools ??= { ESLint: (await import("eslint")).ESLint, prettier: await import("prettier") };
  } catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND") {
      throw error;
    }
    throw new Error('The check tools are not installed yet. Run "npm install" first.');
  }
  return tools;
}

async function formatOptions(prettier, file) {
  const filePath = join(root, file);
  return { ...(await prettier.resolveConfig(filePath)), filepath: filePath };
}

async function findProblems(text, file) {
  const { ESLint, prettier } = await loadTools();
  const problems = [];
  if (LINTED_EXTENSIONS.includes(extname(file))) {
    const [result] = await new ESLint({ cwd: root }).lintText(text, { filePath: join(root, file) });
    for (const message of result.messages) {
      const rule = message.ruleId ? ` (${message.ruleId})` : "";
      problems.push(`${file}:${message.line}:${message.column} ${message.message}${rule}`);
    }
  }
  try {
    if (!(await prettier.check(text, await formatOptions(prettier, file)))) {
      problems.push(`${file} is not formatted. "npm run fix" formats it.`);
    }
  } catch (error) {
    problems.push(`${file} could not be formatted: ${error.message.split("\n")[0]}`);
  }
  return problems;
}

async function fixText(text, file) {
  const { ESLint, prettier } = await loadTools();
  let fixed = text;
  if (LINTED_EXTENSIONS.includes(extname(file))) {
    const eslint = new ESLint({ cwd: root, fix: true });
    const [result] = await eslint.lintText(fixed, { filePath: join(root, file) });
    fixed = result.output ?? fixed;
  }
  try {
    return await prettier.format(fixed, await formatOptions(prettier, file));
  } catch {
    // Code that does not parse can't be formatted. The check that follows reports it.
    return fixed;
  }
}

/* Returns the problems in one file's text as lines to print. When asked to fix, the text is
   fixed first, so the problems are the ones still left and their line numbers match the output. */
export async function checkText(text, file, { fix = false } = {}) {
  const output = fix ? await fixText(text, file) : text;
  return { problems: await findProblems(output, file), output };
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
