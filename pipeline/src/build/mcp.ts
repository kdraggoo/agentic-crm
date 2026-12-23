import ts from "typescript";
import { MCP_MODEL, MCP_TIMEOUT_MS } from "../config.js";
import { parse, runEditingAgent, type EditResult } from "./editingAgent.js";
import { clipDiff } from "./reviewer.js";

const MCP_DIR = "supabase/functions/mcp/";
const SERVER_FILE = `${MCP_DIR}index.ts`;
/** The function in the server file that registers every tool and resource. */
const SERVER_FACTORY = "createMcpServer";

/** Paths whose changes can make the MCP server or its docs wrong. */
const MCP_TRIGGERS = [
  "supabase/schemas/",
  "supabase/migrations/",
  MCP_DIR,
  // Stages, statuses and types that the tool descriptions use in examples.
  "src/components/atomic-crm/root/defaultConfiguration.ts",
  // Routes that the MCP widgets link to.
  "src/components/atomic-crm/root/CRM.tsx",
];

const MCP_DOCS = [
  "doc/src/content/docs/users/mcp-server.mdx",
  "docs/product/architecture.md",
  "docs/product/features.md",
];

/** The changed files that can affect the MCP server. Empty when the agent isn't needed. */
export function mcpTriggers(changedFiles: string[]): string[] {
  return changedFiles.filter((file) =>
    MCP_TRIGGERS.some((trigger) => file.startsWith(trigger)),
  );
}

/**
 * The parts of the server file the agent may not change, comments aside: everything
 * outside the factory (imports, SQL execution, authentication), and inside it which
 * tools exist, what they claim to be safe for, and how model-written SQL is run.
 */
function protectedParts(source: string): string {
  const file = parse(SERVER_FILE, source);
  const printer = ts.createPrinter({ removeComments: true });
  const print = (node: ts.Node) =>
    printer.printNode(ts.EmitHint.Unspecified, node, file);
  const parts: string[] = [];

  const visitFactory = (node: ts.Node): void => {
    if (ts.isIdentifier(node) && node.text === "queryRaw") {
      parts.push("queryRaw");
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      /^register/.test(node.expression.name.text)
    ) {
      const [name, ...rest] = node.arguments;
      parts.push(`${node.expression.name.text} ${name ? print(name) : ""}`);
      const handler = rest.at(-1);
      if (handler && print(handler).includes("runValidatedSql")) {
        parts.push(print(handler));
      }
    }
    if (
      ts.isPropertyAssignment(node) &&
      ["annotations", "_meta"].includes(node.name.getText(file))
    ) {
      parts.push(print(node));
    }
    ts.forEachChild(node, visitFactory);
  };

  for (const statement of file.statements) {
    if (
      ts.isFunctionDeclaration(statement) &&
      statement.name?.text === SERVER_FACTORY
    ) {
      parts.push(SERVER_FACTORY, ...statement.parameters.map(print));
      visitFactory(statement);
    } else {
      parts.push(print(statement));
    }
  }
  return parts.join("\n");
}

/** Why the MCP agent may not make this change, or null when it may. */
export function mcpChangeProblem(
  file: string,
  before: string | null,
  after: string | null,
): string | null {
  if (before === null) return "it can't add files";
  if (after === null) return "it can't delete files";
  if (MCP_DOCS.includes(file)) return null;
  // The widgets' HTML, such as taskListUi.ts.
  if (file.startsWith(MCP_DIR) && file.endsWith("Ui.ts")) return null;
  if (file !== SERVER_FILE) return "this file is off limits";
  return protectedParts(before) === protectedParts(after)
    ? null
    : "it can't add or remove tools, or change their annotations, how SQL is run, or anything outside `createMcpServer`";
}

/**
 * Runs the MCP agent over a change that passed its checks, so the MCP server and its
 * docs match the app. Returns null when the change can't affect them.
 */
export async function updateMcp(
  dir: string,
  input: { task: string; diff: string; changedFiles: string[] },
  progress: (message: string) => Promise<void>,
): Promise<EditResult | null> {
  const triggers = mcpTriggers(input.changedFiles);
  if (triggers.length === 0) return null;
  await progress("🔌 MCP agent is checking the MCP server and its docs…");
  const result = await runEditingAgent(
    dir,
    {
      name: "MCP agent",
      promptFile: "mcp.md",
      prompt: [
        "Update the MCP server and its documentation for this change.",
        input.task,
        "## Changed files that can affect the MCP server",
        ...triggers.map((file) => `- ${file}`),
        "## Diff",
        "```diff",
        clipDiff(input.diff),
        "```",
      ].join("\n\n"),
      model: MCP_MODEL,
      timeoutMs: MCP_TIMEOUT_MS,
      problemWith: mcpChangeProblem,
      // The app doesn't import edge functions, so the demo checks can't be affected.
      checks: ["lint", "format", "unit tests"],
      allOrNothing: true,
    },
    progress,
  );
  await progress(
    result.updated.length > 0
      ? `🔌 MCP server and docs updated: ${result.updated.join(", ")}`
      : "🔌 No MCP changes kept.",
  );
  return result;
}
