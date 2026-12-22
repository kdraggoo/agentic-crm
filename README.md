# Agentic CRM

A showcase of an AI agent product pipeline. You post a feature idea in a Discord forum. A team of Claude agents turns it into a spec, writes acceptance tests, builds it, documents it, reviews it, opens a pull request, waits for CI, films a demo video and publishes a live preview. Nothing merges until you say so in Discord.

The product the agents work on is a copy of [Atomic CRM](https://github.com/marmelab/atomic-crm) by Marmelab (MIT): a real React + Supabase app, not a toy. Most features merged since the import were specified, tested, built and reviewed by the pipeline (see the `Implement #N` commits in the history).

- **Pipeline code and reference docs:** [`pipeline/`](pipeline/README.md)
- **Agent instructions:** [`pipeline/prompts/`](pipeline/prompts/)
- **What the agents know about the product:** [`docs/product/`](docs/product/README.md)
- **The original Atomic CRM README:** [below](#atomic-crm)

## Contents

- [The experience, from the owner's seat](#the-experience-from-the-owners-seat)
- [How the pipeline works](#how-the-pipeline-works)
- [The agents](#the-agents)
- [Discord: statuses and replies](#discord-statuses-and-replies)
- [Guardrails: why you can trust what it ships](#guardrails-why-you-can-trust-what-it-ships)
- [GitHub as the system of record](#github-as-the-system-of-record)
- [Keeping main green](#keeping-main-green)
- [The product context layer](#the-product-context-layer)
- [Setting it up](#setting-it-up)
- [Running it](#running-it)
- [Cost](#cost)
- [Repository map](#repository-map)

## The experience, from the owner's seat

Everything happens in one Discord forum channel, `ideas`. Each post is a thread; each thread is one idea (or one question). You never open a terminal or an editor.

1. **Post an idea.** For example: *"On the deals board, I want to filter to deals closing this month."* The bot opens a GitHub issue for it and tags the thread **Clarifying**.
2. **Answer a few questions.** The product-owner agent reads the product docs and the code, decides whether this is an iteration of an existing feature, a new feature, a conflict or out of scope, and asks at most five questions, each with concrete options. You reply in the thread like you would to a colleague. Replies are batched (20 seconds after your last message) and the agent answers.
3. **Read the spec.** When it has enough, it posts a spec: acceptance criteria, non-goals, constraints it checked, how it works in demo mode, and which product docs will change. The thread is tagged **Spec ready**. Reply with changes to revise it, or reply **approve** (or react ✅) to build it.
4. **Wait.** The thread is tagged **Building**. Behind the scenes, a test agent writes and locks acceptance tests, a build agent implements the feature until they pass, the full checks run, a documentation agent updates docs and help text, one or two reviewer agents read the diff, a pull request is opened and GitHub CI runs the e2e suite against a real Supabase database. Failures loop back to the build agent automatically.
5. **Try it.** When everything is green, the thread is tagged **In review** and gets a link to the pull request, a **live demo** of the branch on GitHub Pages, and a **short captioned video** of the feature, filmed by a demo agent.
6. **Ship it or send feedback.** Reply **merge** and the bot squash-merges the PR, closes the issue, deletes the branch and tags the thread **Merged**. Reply with anything else (*"the filter should also include overdue deals"*) and the product owner revises the spec; approve it and the same PR is updated, tests first.

Two things may need you along the way:

- **Test disputes.** If the build agent believes a locked test is wrong, it is not allowed to bend the app to pass it. It stops with evidence, and the thread is tagged **Test dispute**. Reply **accept** (the test agent fixes those tests) or **reject** (the build agent must satisfy them as written).
- **Failed builds.** After three failed attempts the thread is tagged **Build failed** with the reason. Reply **continue** to give it three more attempts from the kept work, **approve** to start over, or reply with changes to the spec.

You can also just **ask a question** (*"How does the propensity score work?"*). The product owner checks the repository and answers, tagged **Answered**. Reply **close** (or **thanks**, or ✅) when you're done; answered questions and rejected ideas close by themselves after 7 days.

## How the pipeline works

```
Discord forum post ──▶ bot (pipeline/src/bot.ts)
   ├─▶ GitHub issue: label `idea`, status label, hidden transcript
   ├─▶ product-owner agent (read-only) ⇄ questions and answers in the thread
   └─▶ spec, rejection or answer
            │  owner: "approve" or ✅
            ▼
   orchestrator (plain TypeScript, one build at a time)
     1. git worktree on idea/<issue>-<slug> from origin/main
     2. test agent    → acceptance tests from the spec only → committed and locked
     3. build agent   → implements until the tests pass (or raises a test dispute)
     4. checks        → typecheck · lint · format · unit · demo build · demo e2e
     4b. conflicts    → rebased onto main, build agent resolves the markers
     5. docs agent    → docs, comments, help text the change affects
     6. reviewer      → bugs, scope creep, test bending, docs drift
     6b. security     → only when the diff touches auth, schema, RLS, functions, CI…
     7. push + PR     → GitHub CI: full suite incl. e2e against Supabase + access rules
     8. demo agent    → captioned walkthrough video (never fails a build)
     9. "In review"   → PR link, live demo link, video in the thread
   any failure in 4–7 goes back to the build agent with the evidence (up to 3 attempts)
            │
   owner tries the demo
     ├─ feedback → spec revised → approve → tests amended → same PR updated
     └─ "merge"  → squash merge, issue closed, branch and worktree removed
```

The orchestrator is ordinary code, not an agent. Agents do the judgment work (specifying, testing, building, reviewing); code decides what runs when, what counts as passing, and what gets reverted.

## The agents

Every agent is Claude Code run headlessly (`claude -p`) with its own instructions, a JSON schema for its report, and the narrowest set of tools that lets it do its job. Commands not on its allowlist are denied, since a headless run can't ask permission.

| Agent | Instructions | Model (default) | What it may do | What it produces |
|---|---|---|---|---|
| **Product owner** | [`product-owner.md`](pipeline/prompts/product-owner.md) | `opus` | Read, Grep, Glob | Questions, a spec, a rejection, or an answer |
| **Test writer** | [`test-writer.md`](pipeline/prompts/test-writer.md) | `opus` | Edit its one test file; run demo build, Playwright, eslint, prettier | `e2e/demo/idea-<issue>.spec.ts`, one or more tests per criterion |
| **Builder** | [`builder.md`](pipeline/prompts/builder.md) | `opus` | Edit code; run typecheck, eslint, prettier, vitest, demo build, Playwright. No git | The implementation, unit tests, `docs/product/` updates, or a test dispute |
| **Documentation** | [`documentation.md`](pipeline/prompts/documentation.md) | `sonnet` | Edit files; no commands | Updated docs, comments and help text; a list of gaps for a human |
| **Reviewer** | [`reviewer.md`](pipeline/prompts/reviewer.md) | `opus` | Read, Grep, Glob | Blocking findings (back to the builder) and notes (into the PR) |
| **Security reviewer** | [`security-reviewer.md`](pipeline/prompts/security-reviewer.md) | `opus` | Read, Grep, Glob | Security-only findings: RLS, grants, escalation, edge-function auth, XSS, secrets |
| **Demo** | [`demo.md`](pipeline/prompts/demo.md) | `sonnet` | Write a walkthrough; run Playwright only | A 20–60 second captioned video of the feature |
| **Fixer** | [`fixer.md`](pipeline/prompts/fixer.md) | `opus` | Same as the builder | The smallest root-cause fix for failing CI on main, or "blocked" with a recommendation |

Separation is deliberate. The test writer never sees an implementation; the reviewer never sees the builder's reasoning, only the spec, the diff and the builder's notes. Each model is configurable (`PO_MODEL`, `TEST_MODEL`, `BUILD_MODEL`, `DOCS_MODEL`, `REVIEW_MODEL`, `DEMO_MODEL`).

## Discord: statuses and replies

The bot listens to one person only, `DISCORD_OWNER_ID`. Posts become instructions to agents that write code, so nobody else can submit, answer or approve.

**Forum tags** (also mirrored as issue labels) show where each thread stands:

| Tag | Meaning | What you can reply |
|---|---|---|
| **Clarifying** | The product owner asked questions | Your answers |
| **Spec ready** | A spec is waiting for approval | **approve** / ✅ to build, or changes |
| **Rejected** | Out of scope or violates a constraint (with a suggested version that would fit, if any) | A rebuttal, or **close** |
| **Answered** | A question was answered | A follow-up, a change request, or **close** |
| **Building** | Agents are working | Nothing needed; the bot says so if you reply |
| **Test dispute** | The builder thinks a locked test is wrong | **accept** or **reject** |
| **In review** | PR open, CI green, demo and video posted | **merge**, or feedback |
| **Build failed** | Out of attempts; work kept in its worktree | **continue**, **approve** (start over), or changes |
| **Merged** | Done | — |

**Recognized replies** (case-insensitive, whole message):

| Reply | Effect |
|---|---|
| `approve`, `approved`, `lgtm`, `ship it`, `build it`, or a ✅ / 👍 reaction on a bot message | Build the current spec (or update the open PR to a revised spec) |
| `merge`, `merge it` | Squash-merge the PR if GitHub reports it mergeable with every check green |
| `accept`, `agree`, `fix the tests` | Accept a test dispute; the test agent amends only the disputed tests |
| `reject`, `keep the tests` | Reject a test dispute; the builder must satisfy them as written |
| `continue`, `resume`, `keep going` | Resume a failed build from its kept work with fresh attempts |
| `close`, `done`, `thanks`, `thank you`, or ✅ | Close an answered question or a rejected idea and archive the thread |
| Anything else | Goes to the product-owner agent: an answer, a spec change, or demo feedback |

## Guardrails: why you can trust what it ships

The rules agents are told are backed by code that checks them. An agent's report doesn't count; the checks do.

- **Tests are written before the code, and locked.** The test agent writes acceptance tests from the spec alone and verifies they fail for the right reason. The orchestrator lints and commits them. If the builder edits any locked test (this idea's or an earlier one's), the file is restored and the attempt fails.
- **No bending the app to fit a test.** A builder that thinks a test is wrong must raise a dispute with evidence; a human decides. The reviewer specifically hunts for test bending (an added `role`, a changed redirect, a comment that mentions the tests).
- **The demo's timing is protected.** The FakeRest demo adds latency on purpose. Changes to `demo/`, the Playwright or demo Vite configs, or the latency default are reverted, so a feature that only passes without latency is caught as a timing bug.
- **Docs stay true.** The builder must update `docs/product/` when the spec says so, or the attempt fails. The documentation agent may change words only: the pipeline snapshots every file it touches and reverts any change to code (other than comments), to message keys, to locked tests, to agent instructions or to the changelog.
- **Two independent reviews.** A general reviewer reads every diff; a security reviewer joins whenever the diff touches schema, migrations, RLS, grants, edge functions, auth, `canAccess`, CI workflows, raw HTML or the service role.
- **Real backend in CI.** Local checks run against the in-browser demo; GitHub CI runs the e2e suite against a real Supabase database, plus an **access-rules suite** that signs in as an anonymous visitor, a user and an admin and checks every table and view. A failed CI run is re-run once to rule out flakes, then goes back to the builder with the log.
- **Isolation.** Each build runs in its own git worktree outside the repo, with Node 24 and `CI=1`, so it never touches your checkout. Agents have no git access; the pipeline commits, pushes and deletes files on their behalf.
- **You merge.** Nothing reaches main without your **merge** reply (or your own merge on GitHub). The repo's Claude settings also deny merge, push and repository-creation tools to any interactive Claude session.

## GitHub as the system of record

- **Issues hold state.** Each idea is an issue labeled `idea` (or `ci-fix`) plus a status label. The full conversation is stored in a hidden block in the issue body, and each round is posted as a readable comment. Every evaluation gets the whole transcript, so nothing depends on a long-lived session and the bot can restart at any time.
- **Restarts are safe.** A build interrupted by a restart is marked **Build failed** at startup, with its work kept: **continue** picks it up.
- **Branches and PRs.** Each idea builds on `idea/<issue>-<slug>`, one PR per idea, titled `Implement #<issue>: …`. Conflicts with main are resolved by rebasing and handing the markers to the builder.
- **Live demo per PR.** [`preview.yml`](.github/workflows/preview.yml) builds the FakeRest demo on every PR push and publishes it to GitHub Pages at `https://<owner>.github.io/<repo>/pr-<number>/`, with the demo video beside it as `pr-<number>/demo.mp4`. Main is published at the site root. Closing a PR removes its folder.
- **Merges on GitHub are noticed.** PRs merged on GitHub directly are picked up at startup and every 10 minutes, and their ideas are closed.
- **`@claude` on GitHub.** [`claude.yml`](.github/workflows/claude.yml) runs Claude Code on issues and PR comments that mention `@claude`, for ad-hoc questions outside the Discord flow.

## Keeping main green

At startup and every 10 minutes, the bot checks GitHub CI on main's latest commit. A failure is re-run once; if it fails again, the bot opens its own forum thread and a `ci-fix` issue, and the **fixer agent** gets the failing jobs' logs and the recent commits. It must find the root cause, make the smallest fix, and never skip, loosen or time-pad a test to hide a failure. When it can't find a safe fix it reports itself blocked with a recommendation, such as reverting a specific PR. The fix then goes through the same gates as a build (guardrails, checks, reviewers, PR, CI) and waits in its thread for your **merge**.

## The product context layer

Agents don't guess what the product does. [`docs/product/`](docs/product/README.md) is their source of truth, loaded into the product owner's system prompt and read by every other agent:

- [`features.md`](docs/product/features.md): what exists today, with stable IDs (`F-DEAL-03`) and the files behind each feature
- [`constraints.md`](docs/product/constraints.md): rules every change must obey (`C-001`…), e.g. users are disabled, never deleted
- [`architecture.md`](docs/product/architecture.md): how the system is built and how data flows

Project decisions the agents enforce: a **generic CRM** (no vertical-specific features), **demo mode first** (every user-facing feature works in the FakeRest demo, since that's how ideas are previewed), **no cost** (free-tier services only) and **English only** in committed content. Any change that alters behavior updates these files in the same PR, so the context stays current as the agents build.

Coding conventions for all agents (and humans) live in [`CLAUDE.md`](CLAUDE.md), [`AGENTS.md`](AGENTS.md), [`MEMORY.md`](MEMORY.md), [`.claude/rules/`](.claude/rules/) and [`.claude/skills/`](.claude/skills/).

## Setting it up

Requirements:

- Node 20+ for the pipeline, Node 24 for the app (`brew install node@24`; set `NODE_BIN_DIR` if it lives elsewhere)
- Playwright's Chromium (`npx playwright install chromium` in the repo root) and `ffmpeg` on `PATH` for demo videos
- The [`claude` CLI](https://code.claude.com), logged in (`claude`, then `/login`)
- The GitHub CLI logged in (`gh auth login`), or a `GITHUB_TOKEN`

```bash
npm install            # in the repo root
cd pipeline
npm install
cp .env.example .env   # then fill in the values
```

**Discord:**

1. Create a server and a **Forum** channel named `ideas` (enable Community in Server Settings if Forum isn't offered).
2. Add these forum tags, spelled exactly: `Clarifying`, `Spec ready`, `Rejected`, `Answered`, `Building`, `Test dispute`, `In review`, `Build failed`, `Merged`.
3. Turn on Developer Mode (User Settings → Advanced), right-click your name → Copy User ID → `DISCORD_OWNER_ID`.
4. In the [Discord Developer Portal](https://discord.com/developers/applications), create an application. On the **Bot** tab, reset the token (`DISCORD_TOKEN`) and enable **Message Content Intent**.
5. Under OAuth2 → URL Generator, pick scopes `bot` and `applications.commands` and permissions View Channels, Send Messages, Send Messages in Threads, Read Message History, Add Reactions, Manage Threads, then open the URL to invite the bot.
6. Right-click the `ideas` channel → Copy Channel ID → `DISCORD_IDEAS_CHANNEL_ID`.

**GitHub:** set `GITHUB_REPO` (`owner/name`). After the preview workflow's first run creates `gh-pages`, set Settings → Pages → Deploy from a branch → `gh-pages`, `/ (root)`. For `@claude` on GitHub, add a `CLAUDE_CODE_OAUTH_TOKEN` repository secret.

All tuning (models, timeouts, `MAX_BUILD_ATTEMPTS`, `CI_TIMEOUT_MS`, `CLOSE_AFTER_DAYS`, `REPLY_DEBOUNCE_MS`, `WORKTREES_DIR`) is listed in [`pipeline/.env.example`](pipeline/.env.example).

## Running it

Try the product-owner agent in the terminal first, no Discord or GitHub needed:

```bash
cd pipeline
npm run po                                    # type an idea and answer its questions
npm run po -- samples/deal-closing-filter.md  # start from a sample
npm run po -- --once samples/*.md             # one evaluation per sample, JSON saved to out/
```

The [samples](pipeline/samples/) exercise each outcome: an iteration (`deal-closing-filter`), a new feature (`email-sequences`), a constraint conflict (`delete-users`), an out-of-scope vertical feature (`vet-appointments`) and a vague request (`better-dashboard`).

Start the bot, then post in the `ideas` forum:

```bash
npm run bot
```

Run the test and build agents on an existing spec without Discord:

```bash
npm run build-idea -- 5 --tests-only   # test agent only; inspect ../../worktrees/idea-5
npm run build-idea -- 5                # tests, build, checks and review, then push the branch
npm run build-idea -- 5 --pr           # same, then open or update the PR and wait for CI
npm run build-idea -- 5 --reuse-tests  # keep the committed tests; only rebuild
```

Builds run inside the bot's process, one at a time; idea builds and CI fixes share the queue.

## Cost

The pipeline runs on your local Claude Code login, so there is no separate API bill on a machine where Claude Code is signed in; on a subscription it counts toward usage limits. The `$` figure the harness prints is the API-equivalent cost Claude Code reports: typically $0.20–$0.55 per product-owner round, with a full build costing more. Everything else (GitHub Actions, GitHub Pages, Discord, the local Supabase) is free tier.

## Repository map

```
pipeline/                 The agent pipeline (Discord bot, orchestrator, agents)
├── src/bot.ts            Discord intake, replies, status tags, merge and close
├── src/ideas.ts          Ideas stored as GitHub issues
├── src/po/               Product-owner agent and its JSON schema
├── src/build/            Orchestrator: worktrees, tests, build, checks, docs, review, security, CI, demo
├── src/fix/              CI watcher and fixer agent for main
├── prompts/              Instructions for every agent
├── demo-recording/       Playwright harness the demo agent films with
└── samples/              Example ideas
docs/product/             Product context layer the agents read
e2e/demo/idea-*.spec.ts   Locked acceptance tests, one file per idea
e2e/accessRules.spec.ts   Row-level security and grants checked against Supabase
.github/workflows/        CI checks, per-PR demo preview, pipeline typecheck, @claude
src/                      The CRM itself (React, shadcn-admin-kit, Supabase)
supabase/                 Schema, migrations, edge functions
```

For deeper detail on any step (restart recovery, conflict handling, how disputes amend earlier ideas' tests, the CI gate), see [`pipeline/README.md`](pipeline/README.md).

---

The original Atomic CRM README follows. To work on the app by hand, clone this repository rather than forking upstream.

---

## Atomic CRM

A full-featured CRM built with React, shadcn-admin-kit, and Supabase.

<https://github.com/user-attachments/assets/0d7554b5-49ef-41c6-bcc9-a76214fc5c99>

Atomic CRM is free and open-source. You can test it online at <https://marmelab.com/atomic-crm-demo>.

## Features

- 📇 **Organize Contacts**: Keep all your contacts in one easily accessible place.
- ⏰ **Create Tasks & Set Reminders**: Never miss a follow-up or deadline.
- 📝 **Take Notes**: Capture important details and insights effortlessly.
- ✉️ **Capture Emails**: CC Atomic CRM to automatically save communications as notes.
- 📊 **Manage Deals**: Visualize and track your sales pipeline in a Kanban board.
- 🎫 **Track Support Tickets**: Log and resolve customer support issues with a full open/closed lifecycle, notes, and optional product linkage.
- 🔄 **Import & Export Data**: Easily transfer contacts in and out of the system.
- 🔐 **Control Access**: Log in with Google, Azure, Keycloak, and Auth0.
- 📜 **Track Activity History**: View all interactions in aggregated activity logs.
- 🔗 **Integrate via API**: Connect seamlessly with other systems using our API.
- 🛠️ **Customize Everything**: Add custom fields, change the theme, and replace any component to fit your needs.
- 📦 **Stay Up To Date**: Pull the latest component updates into your fork via the Atomic CRM shadcn registry.

## Installation

To run this project locally, you will need the following tools installed on your computer:

- Make
- Node 24 LTS
- Docker (required by Supabase)

Fork the [`marmelab/atomic-crm`](https://github.com/marmelab/atomic-crm) repository to your user/organization, then clone it locally:

```sh
git clone https://github.com/[username]/atomic-crm.git
```

Install dependencies:

```sh
cd atomic-crm
make install
```

This will install the dependencies for the frontend and the backend, including a local Supabase instance.

Once your app is configured, start the app locally with the following command:

```sh
make start
```

This will start the Vite dev server for the frontend, the local Supabase instance for the API, and a Postgres database (thanks to Docker).

You can then access the app via [http://localhost:5173/](http://localhost:5173/). You will be prompted to create the first user.

If you need debug the backend, you can access the following services:

- Supabase dashboard: [http://localhost:54323/](http://localhost:54323/)
- REST API: [http://127.0.0.1:54321](http://127.0.0.1:54321)
- Attachments storage: [http://localhost:54323/project/default/storage/buckets/attachments](http://localhost:54323/project/default/storage/buckets/attachments)
- Inbucket email testing service: [http://localhost:54324/](http://localhost:54324/)

## Documentation

The user and developer documentation for this project is available [in the `doc/` directory](./doc/). You can also read it online at [https://marmelab.com/atomic-crm/doc/](https://marmelab.com/atomic-crm/doc/).

## Testing Changes

This project contains unit tests and e2e. 
Run unit test with the following command:

```sh
make test
```

Run e2e test with:

```sh
make test-e2e
```

Note: the `make test-e2e` will run the the e2e test in ui mode against a vite server with hot reload for ease of development. On the CI the e2e test will be run against the built app. If you need to run the test against the built file instead. You can run:

```sh
make start-e2e-ci # To launch the CI e2e environment (serving the built app)
# followed by
npx playwright test --ui
```

You can add your own unit tests powered by Jest anywhere in the `src` directory. The test files should be named `*.test.tsx` or `*.test.ts`.
And you can also add your own e2e test. The e2e test files should be placed inside the `./e2e` folder

## Shadcn Registry

Atomic CRM components are published as a [shadcn registry](https://marmelab.com/atomic-crm/r/atomic-crm.json). This registry can't be used to bootstrap a new CRM app (use [Installation](#installation) for that), but it's a convenient way to keep the components you forked in sync with upstream.

### For Users: Getting Updates

Once you've forked and customized Atomic CRM, periodically run the following command to pull in the latest component updates:

```sh
npx shadcn add https://marmelab.com/atomic-crm/r/atomic-crm.json -o -y
```

- `-o` overwrites the files that changed upstream
- `-y` skips the confirmation prompt (prefer this over piping `yes |` into the command)

Commit your work before running this command so you can review the diff and resolve any conflict with your own customizations. See the [Getting Updates](https://marmelab.com/atomic-crm/doc/developers/getting-updates/) chapter of the documentation for details.

### For Contributors: How The Registry Is Built

The registry file is kept up to date automatically:

- The `registry.json` file is automatically generated by the `scripts/generate-registry.mjs` script as a pre-commit hook (`make registry-gen`).
- The `https://marmelab.com/atomic-crm/r/atomic-crm.json` file is automatically built and published by the CI/CD pipeline (`make registry-build`, `make registry-deploy`).

> [!WARNING]  
> If the `registry.json` misses some changes you made, you MUST update the `scripts/generate-registry.mjs` to include those changes.

## License

This project is licensed under the MIT License, courtesy of [Marmelab](https://marmelab.com). See the [LICENSE.md](./LICENSE.md) file for details.
