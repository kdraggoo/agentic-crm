import ts from "typescript";
import { DOCS_MODEL, DOCS_TIMEOUT_MS } from "../config.js";
import { parse, runEditingAgent, type EditResult } from "./editingAgent.js";
import { clipDiff } from "./reviewer.js";

/** Documentation that isn't the agent's to change, though it's Markdown. */
const OFF_LIMITS_DOCS = [
  "AGENTS.md",
  "CHANGELOG.md",
  "CLAUDE.md",
  "CODE_OF_CONDUCT.md",
  "LICENSE.md",
  "MEMORY.md",
];
const OFF_LIMITS_PREFIXES = [
  ".claude/",
  ".devcontainer/",
  ".github/",
  "pipeline/",
];

/** The translations hold the app's help text: tooltips, helper text, empty states. */
const HELP_TEXT_FILES = [
  "src/components/atomic-crm/providers/commons/englishCrmMessages.ts",
  "src/components/atomic-crm/providers/commons/frenchCrmMessages.ts",
];

/** Where the agent may edit comments. Other code, such as the demo setup, is off limits. */
const COMMENTED_CODE_PREFIXES = ["src/", "supabase/functions/", "e2e/"];

/** True when two versions of a TypeScript file differ only in comments and layout. */
export function isCommentOnlyChange(
  file: string,
  before: string,
  after: string,
): boolean {
  const printer = ts.createPrinter({ removeComments: true });
  return (
    printer.printFile(parse(file, before)) ===
    printer.printFile(parse(file, after))
  );
}

/** The shape of a messages file: its keys and code, without the text of its values. */
function withoutMessageText(node: ts.Node, sourceFile: ts.SourceFile): string {
  if (
    ts.isStringLiteralLike(node) &&
    ts.isPropertyAssignment(node.parent) &&
    node.parent.initializer === node
  ) {
    return "<text>";
  }
  const children: string[] = [];
  ts.forEachChild(node, (child) => {
    children.push(withoutMessageText(child, sourceFile));
  });
  return children.length > 0
    ? `${node.kind}(${children.join(",")})`
    : node.getText(sourceFile);
}

/** True when two versions of a messages file have the same keys and differ only in text. */
export function isMessageTextOnlyChange(
  file: string,
  before: string,
  after: string,
): boolean {
  const beforeFile = parse(file, before);
  const afterFile = parse(file, after);
  return (
    withoutMessageText(beforeFile, beforeFile) ===
    withoutMessageText(afterFile, afterFile)
  );
}

function isDocumentation(file: string): boolean {
  return (
    /\.mdx?$/.test(file) &&
    !OFF_LIMITS_DOCS.includes(file) &&
    !OFF_LIMITS_PREFIXES.some((prefix) => file.startsWith(prefix))
  );
}

/**
 * Why the documentation agent may not make this change, or null when it may. These
 * rules are what keep it from changing how the app behaves after the checks passed.
 */
export function docsChangeProblem(
  file: string,
  before: string | null,
  after: string | null,
  lockedFiles: string[],
): string | null {
  if (lockedFiles.includes(file))
    return "locked acceptance tests are off limits";
  if (before === null) return "it can't add files";
  if (after === null) return "it can't delete files";
  if (isDocumentation(file)) return null;
  if (HELP_TEXT_FILES.includes(file)) {
    return isMessageTextOnlyChange(file, before, after)
      ? null
      : "in the messages files it can only change the text of existing keys";
  }
  if (!COMMENTED_CODE_PREFIXES.some((prefix) => file.startsWith(prefix))) {
    return "this file is off limits";
  }
  if (!/\.tsx?$/.test(file)) return "it can only edit comments in TypeScript";
  return isCommentOnlyChange(file, before, after)
    ? null
    : "in code it can only change comments";
}

/** Runs the documentation agent over a change that passed its checks. */
export async function updateDocs(
  dir: string,
  input: { task: string; diff: string; lockedFiles: string[] },
  progress: (message: string) => Promise<void>,
): Promise<EditResult> {
  await progress("📝 Documentation agent is checking what the change affects…");
  const result = await runEditingAgent(
    dir,
    {
      name: "documentation agent",
      promptFile: "documentation.md",
      prompt: [
        "Update the documentation for this change.",
        input.task,
        "## Diff",
        "```diff",
        clipDiff(input.diff),
        "```",
      ].join("\n\n"),
      model: DOCS_MODEL,
      timeoutMs: DOCS_TIMEOUT_MS,
      problemWith: (file, before, after) =>
        docsChangeProblem(file, before, after, input.lockedFiles),
    },
    progress,
  );
  await progress(
    result.updated.length > 0
      ? `📝 Documentation updated: ${result.updated.join(", ")}`
      : "📝 No documentation changes kept.",
  );
  return result;
}
