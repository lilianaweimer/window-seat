import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* A game's build script sits in games/<slug>/tools/, next to its blocklist and below its page. */
export function gameFiles(scriptUrl) {
  const toolsFolder = path.dirname(fileURLToPath(scriptUrl));
  return {
    pagePath: path.join(toolsFolder, "..", "index.html"),
    blocklistPath: path.join(toolsFolder, "blocklist.txt"),
  };
}

export function checkOrRewritePage({ pagePath, page, newPage, summary, checkOnly }) {
  if (newPage === page) {
    console.log(`${summary}. index.html is already up to date.`);
  } else if (checkOnly) {
    console.error(`${summary}. index.html has different data. Run without --check to rewrite.`);
    process.exitCode = 1;
  } else {
    fs.writeFileSync(pagePath, newPage);
    console.log(`${summary}. Updated index.html.`);
  }
}

/* A typo of --check must not fall through to rewriting the page. */
export function isCheckOnly(scriptArguments) {
  const unknown = scriptArguments.filter((argument) => argument !== "--check");
  if (unknown.length > 0) {
    throw new Error(`Unknown argument: ${unknown.join(" ")}. The only option is --check.`);
  }
  return scriptArguments.includes("--check");
}

export function runWhenCalledDirectly(scriptUrl, main) {
  if (!wasCalledDirectly(fileURLToPath(scriptUrl))) {
    return;
  }
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(process.env.DEBUG ? error : `${error.message} (Set DEBUG=1 for details.)`);
    process.exitCode = 1;
  }
}

function wasCalledDirectly(scriptPath) {
  try {
    /* Real paths, so running through a symlink still counts. */
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(scriptPath);
  } catch {
    /* Node was started without a script file, for example with -e, so this is an import. */
    return false;
  }
}
