import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import { z } from "zod";
import { PROMPTS_DIR, buildEnv } from "../config.js";
import { runClaude } from "../claude.js";
import { FILE_TOOLS } from "./agents.js";
import { runChecks, type CheckName } from "./checks.js";
import {
  fileInSnapshot,
  filesChangedBetween,
  restorePaths,
  snapshotWorkingTree,
} from "./git.js";
import { run } from "./run.js";

const EditReportSchema = z.object({
  summary: z
    .string()
    .describe("What changed and why, or that nothing needed to"),
  gaps: z
    .array(z.string())
    .describe("Problems you couldn't fix: which file and what should change"),
});

/** What an editing agent did, for the reviewers and the pull request. */
export interface EditResult {
  summary: string;
  /** Files it changed and the pipeline kept. */
  updated: string[];
  /** What it couldn't fix, and any of its changes the pipeline reverted. */
  gaps: string[];
  costUsd: number;
}

export interface EditingAgent {
  /** As it reads mid-sentence, e.g. "documentation agent". */
  name: string;
  /** File in `prompts/` with its instructions. */
  promptFile: string;
  prompt: string;
  model: string;
  timeoutMs: number;
  /**
   * Why the agent may not make this change, or null when it may. `before` or `after`
   * is null when the file didn't exist.
   */
  problemWith: (
    file: string,
    before: string | null,
    after: string | null,
  ) => string | null;
  /** The checks to run again when it edited code. Defaults to all of them. */
  checks?: CheckName[];
  /**
   * Its edits only make sense together, such as code and the docs describing it: when
   * one is reverted, revert them all. Otherwise only the offending files are.
   */
  allOrNothing?: boolean;
}

/** Parses TypeScript source for comparing two versions of a file. */
export function parse(file: string, source: string): ts.SourceFile {
  return ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
}

/**
 * Runs an agent that edits files after a build passed its checks, then keeps only the
 * edits it's allowed to make. It never fails a build: anything it can't do goes in
 * `gaps`, which reach the reviewers and the pull request.
 */
export async function runEditingAgent(
  dir: string,
  agent: EditingAgent,
  progress: (message: string) => Promise<void>,
): Promise<EditResult> {
  const snapshot = await snapshotWorkingTree(dir);
  let report: z.infer<typeof EditReportSchema>;
  let costUsd: number;
  try {
    const result = await runClaude({
      systemPrompt: await readFile(
        path.join(PROMPTS_DIR, agent.promptFile),
        "utf8",
      ),
      prompt: agent.prompt,
      schema: EditReportSchema,
      cwd: dir,
      model: agent.model,
      tools: FILE_TOOLS,
      env: buildEnv(),
      timeoutMs: agent.timeoutMs,
    });
    report = result.output;
    costUsd = result.costUsd;
  } catch (error: unknown) {
    await revert(dir, snapshot, await changedSince(dir, snapshot));
    const message = error instanceof Error ? error.message : String(error);
    await progress(`⚠️ The ${agent.name} didn't finish; moving on.`);
    return {
      summary: `The ${agent.name} didn't finish, so its part wasn't checked.`,
      updated: [],
      gaps: [`The ${agent.name} failed: ${message.slice(0, 500)}`],
      costUsd: 0,
    };
  }

  const { updated, reverted } = await keepAllowedEdits(dir, snapshot, agent);
  return {
    summary: report.summary,
    updated,
    gaps: [...report.gaps, ...reverted],
    costUsd,
  };
}

/** Reverts what the agent may not change or what fails the checks, and says why. */
async function keepAllowedEdits(
  dir: string,
  snapshot: string,
  agent: EditingAgent,
): Promise<{ updated: string[]; reverted: string[] }> {
  const kept: string[] = [];
  const reverted: string[] = [];
  for (const file of await changedSince(dir, snapshot)) {
    const problem = agent.problemWith(
      file,
      await fileInSnapshot(dir, snapshot, file),
      await readIfPresent(path.join(dir, file)),
    );
    if (problem) {
      await revert(dir, snapshot, [file]);
      reverted.push(`Reverted its change to \`${file}\`: ${problem}.`);
    } else {
      kept.push(file);
    }
  }
  if (agent.allOrNothing && reverted.length > 0 && kept.length > 0) {
    await revert(dir, snapshot, kept);
    return {
      updated: [],
      reverted: [
        ...reverted,
        `Reverted its changes to ${fileList(kept)} too, since they go together.`,
      ],
    };
  }

  // The checks cover code; Markdown needs none.
  const code = kept.filter((file) => /\.tsx?$/.test(file));
  if (code.length === 0) return { updated: kept, reverted };
  await run(
    "npx",
    ["prettier", "--config", "./.prettierrc.json", "--write", ...code],
    { cwd: dir, env: buildEnv() },
  );
  const checks = await runChecks(dir, agent.checks);
  if (checks.passed) return { updated: kept, reverted };

  const failed = agent.allOrNothing ? kept : code;
  await revert(dir, snapshot, failed);
  return {
    updated: kept.filter((file) => !failed.includes(file)),
    reverted: [
      ...reverted,
      `Reverted its changes to ${fileList(failed)}: the "${checks.failure?.name}" check failed with them.`,
    ],
  };
}

function fileList(files: string[]): string {
  return files.map((file) => `\`${file}\``).join(", ");
}

async function changedSince(dir: string, snapshot: string): Promise<string[]> {
  return filesChangedBetween(dir, snapshot, await snapshotWorkingTree(dir));
}

async function revert(
  dir: string,
  snapshot: string,
  files: string[],
): Promise<void> {
  for (const file of files) {
    if ((await fileInSnapshot(dir, snapshot, file)) === null) {
      await rm(path.join(dir, file), { force: true });
    } else {
      await restorePaths(dir, snapshot, [file]);
    }
  }
}

async function readIfPresent(file: string): Promise<string | null> {
  try {
    return await readFile(file, "utf8");
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
