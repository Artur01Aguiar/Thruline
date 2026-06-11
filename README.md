<div align="center">

# Thruline

### Context that follows you across Claude Code, Cowork, and Chat.

<!-- ./demo.gif — ~30s, no narration. Show ONLY the cross-surface handoff: (1) in Claude Code, the user finalizes a decision and a session is saved; (2) cut to Cowork, user types "continue where we left off"; (3) Cowork answers with the full context already loaded — the decision, the next steps, the files. End on the dashboard orb firing a synapse as the write lands. This is the aha. Keep it under 40s. -->

**🎬 Demo coming:** save in Claude Code, close it, then resume in Cowork — the context is already there.

<!-- When demo.gif is ready, drop it in the repo root and replace the line above with:
![Thruline — save in Code, resume in Cowork](./demo.gif) -->

[![License: MIT](https://img.shields.io/badge/License-MIT-111111.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](https://www.typescriptlang.org/)
[![Built on MCP](https://img.shields.io/badge/Built%20on-MCP-6e56cf.svg)](https://modelcontextprotocol.io/)
[![Star on GitHub](https://img.shields.io/github/stars/<your-username>/thruline?style=social)](https://github.com/<your-username>/thruline)

</div>

---

Claude has three surfaces. They don't talk to each other.

You make a call in Chat, re-explain it in Code, then paste it again into Cowork. You're the glue between the tabs, and every new one starts cold.

Thruline is the missing wire. One vault, shared across all three surfaces, so a thought saved in one shows up in the next. Save in Code. Resume in Cowork. Pick up where you left off, in any tab.

## Why this isn't another memory server

Memory *inside* a surface is already native. Code keeps its project memory, Cowork keeps its desktop context, Chat keeps your threads. Anthropic does that part well, and competing with it is a losing game.

The gap nobody owns is the space *between* the tabs. That gap is documented in the open: Claude Code [issue #30675 — "shared context between Claude Code, Claude.ai and Cowork"](https://github.com/anthropics/claude-code/issues/30675), where people keep asking for the one thing the surfaces don't do.

Thruline does only that one thing. It's the thread that survives the jump.

## How it works

```
   Claude Code            Cowork              Chat
   (stdio MCP)        (HTTPS connector)  (HTTPS connector)
        \                   |                   /
         \                  |                  /
          \                 v                 /
           \        ┌───────────────┐        /
            ────────►   Thruline  ◄───────
                     │   one vault   │
                     └───────────────┘
                local JSON  or  Supabase
```

Each surface reads and writes the same vault. Code connects over stdio. Cowork and Chat connect to a Supabase Edge Function over HTTPS. Every entry records which surface it came from, so a handoff is never a guess.

## Quickstart

Two paths. Start local (no account, no keys, under a minute). Move to the cloud only when you want all three surfaces sharing one vault.

### 1. Local — Claude Code, zero setup

The default storage is a local JSON file. No Supabase, no API key, no credentials.

```bash
git clone https://github.com/<your-username>/thruline.git
cd thruline
npm install   # the "prepare" script compiles to dist/ for you
```

The repo ships a `.mcp.json` that already registers the server:

```json
{
  "mcpServers": {
    "thruline": {
      "command": "node",
      "args": ["dist/index.js"]
    }
  }
}
```

Open Claude Code in this folder, approve the server when prompted, or confirm it loaded:

```bash
claude mcp list
```

Done. You now have nine tools writing to a local file. Nothing leaves your machine.

### 2. Turn on the automatic hooks (Code only)

Hooks live in `.claude/settings.json` and run from the build output, so build once:

```bash
npm run build
```

- **SessionStart** injects your open sessions at startup. On an empty vault, it offers a one-time bootstrap from your `CLAUDE.md` or README.
- **UserPromptSubmit** watches for resume phrasing ("continua", "de onde paramos", "that project") and pulls the most relevant session in before Claude answers.
- **SessionEnd** captures a clean, resumable summary of the session for free, by calling the `claude` CLI you're already logged into (your own subscription, headless, no API key). No `claude` on your PATH? It falls back to `ANTHROPIC_API_KEY` if set, then to a plain heuristic draft so nothing is lost.

These hooks are Code-only. Cowork and Chat have no hooks (see [Status](#status-early-and-honest)).

### 3. Cloud vault — the actual cross-surface part

Local is single-machine. To share one mind across surfaces, switch the storage driver to Supabase.

```bash
cp .env.example .env
```

```env
COFRE_STORAGE=supabase
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_KEY=sb_publishable_...   # publishable key. NEVER the service-role.
PROJECT_ID=thruline
COFRE_SOURCE=code
```

Create a Supabase project, run `supabase/schema.sql` in its SQL editor, and point `.env` at your URL and publishable key. `.env` is gitignored, so secrets stay out of git. Memory is scoped per `PROJECT_ID` — one vault per project, never mixed.

### 4. Connect Cowork and Chat

Cowork and Chat reach the vault over HTTPS, not stdio. Deploy the Supabase Edge Function:

```bash
supabase functions deploy cofre-mcp
```

It reads `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and an optional `COFRE_PROJECT` from the function env, and gives you an endpoint:

```
https://<ref>.supabase.co/functions/v1/cofre-mcp
```

In Cowork or Chat, add a **custom connector** and paste that URL. Point Code's `.env` at the **same** Supabase project, and all three surfaces share one vault. Save a session in Code, open Cowork, say "continue where we left off" — the context is already there.

Two honest caveats:

- Remote custom connectors require a **paid** Claude plan.
- The remote path has **no hooks**. The server hands Claude an instructions string nudging it to save and resume on its own. That depends on the model following the instruction, not a guaranteed trigger. Automatic capture stays a Code-only feature.

<!-- Naming note for maintainer: the function folder in this repo is supabase/functions/cofre-mcp, so the deploy command and endpoint above use `cofre-mcp`. If you rename the folder to `thruline-mcp`, update both this command and the URL to match. -->

### 5. Run the dashboard (optional)

```bash
cd ui
npm install
npm run dev
```

Open the printed local URL. To make the dashboard read your cloud vault, export `SUPABASE_URL`, `SUPABASE_KEY`, and `COFRE_STORAGE=supabase` in the same shell, and build the root package first (the Guardian button shells out to it).

## What it does

Two memory primitives, scoped per project:

- **Contexts** — atomic facts you want to outlive the chat: a `decision`, a `finding`, a `task`, a `fact`, a `preference`, or a `note`.
- **Sessions** — resumable snapshots: title, summary, next steps, decisions made, files changed, gotchas, and an `open / paused / done` status.

Every entry remembers which surface it came from (`code`, `cowork`, or `chat`).

### Nine tools, one vault

> Tool names are in Portuguese for now — that's what the code registers today. They work the same in any language; an English rename is on the list.

| Tool | What it does |
|---|---|
| `salvar_contexto` | Save an atomic context (decision, finding, task, fact, preference, note). |
| `buscar_contexto` | Search contexts. Hybrid keyword + local semantic in Code; keyword + recency on the remote. |
| `listar_contexto` | List contexts for the project, newest first. |
| `importar_contexto` | Bootstrap the vault from existing text (e.g. `CLAUDE.md` or a README). |
| `salvar_sessao` | Save a resumable session snapshot. |
| `buscar_sessoes` | Find a past session by query. |
| `retomar_sessao` | Reload a session and continue exactly where you left off. |
| `listar_sessoes` | List sessions, filterable by status. |
| `auditar_cofre` | Run the Guardian over the whole vault (Code only). |

### The parts worth knowing about

**Automatic end-of-session capture (Code).** A `SessionEnd` hook reads the transcript and writes a clean, resumable summary. It runs for free by spawning your own logged-in `claude -p` in headless mode (Haiku, your subscription, no API key). If `ANTHROPIC_API_KEY` is set it uses the SDK instead; if neither is reachable it still saves a heuristic draft.

**Local semantic search.** In the Code path, embeddings run on-device via Transformers.js (`multilingual-e5-small`, 384d). Retrieval fuses keyword overlap and cosine similarity with Reciprocal Rank Fusion. Free, offline, no key. Saving a context also surfaces related ones you forgot you wrote. On the remote path, search is keyword and recency only.

**The living brain.** The dashboard's orb pulses and fires a synapse a couple of seconds after a surface writes to the vault (it polls for new writes). It's not decoration. It's the cross-surface flow made visible.

**The Guardian.** `auditar_cofre` reasons *across* surfaces and reports what a passive store can't: where you decided X in Chat but shipped not-X in Code, the threads you started and dropped, and non-obvious connections between sessions. It runs on `claude -p`; with no Claude CLI or API key reachable, it falls back to a factual overview instead of judgment.

A Next.js dashboard reads the same vault — Sessions, Graph, Board, and Timeline views, a `Cmd/Ctrl-K` palette, and a one-click handoff package you can paste into another surface.

## Status (early and honest)

This is Slice 1. Here's the line, drawn clearly.

| Works today | Not yet |
|---|---|
| MCP server over stdio for Claude Code | Auth, multi-user, per-user vaults |
| Local JSON storage, zero setup, no key | Row-Level Security on the remote |
| Supabase storage for real cross-surface sharing | OAuth (designed in `OAUTH.md`, not built) |
| Remote endpoint (Supabase Edge Function) for Cowork / Chat | Automatic hooks in Cowork / Chat |
| Automatic capture, resume, and semantic search in Code | Semantic search on the remote path |
| The Guardian audit in Code | A hosted demo, npm release, or CI |

Two things to say plainly. The remote endpoint is a **single-user, public, unauthenticated** connector — fine for trying it solo, not for anything shared or sensitive. And cross-surface has been proven the hard way: saved in Code, resumed in Cowork, live. Not by a test suite. There isn't one yet.

## Why I built this

I got tired of being the copy-paste between Claude tabs, so I built the wire I wanted. I'm user number one, and I run it every day.

<!-- opcional: ligue esta linha se quiser o hook de fundador. Built solo, at 15. -->

## Contributing

If the copy-paste tax is real for you too, the fastest way to help is to use it and tell me where it breaks. Issues and PRs welcome — start with one tagged `good first issue`.

If it saves you a handoff, **star the repo**. That's the signal that keeps this moving.

```bash
git clone https://github.com/<your-username>/thruline
```

## License

MIT.
