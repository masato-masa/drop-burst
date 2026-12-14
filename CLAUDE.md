# しずくバースト（drop-burst）— このゲームの決まり

このリポジトリは「しずくバースト」本体に Claude Code Game Studios（Donchitos/Claude-Code-Game-Studios 1.3.0）
をそのまま入れたもの。下の Game Studios の決まりに加えて、このゲームでは次を守る。

- **規則の正本は `src/engine.ts` の冒頭コメント。** タップ・はじけ・しずくの進み方・石・大きい泡・鏡の
  規則（コア規則）を変えるときは、作者に聞いてから。見た目・画面・説明・手ざわりは自由に直してよい。
- **面は `src/levels.json`（5×6 固定、7 ワールド）。** 面を足したり差し替えたら `npm test`（`scripts/audit.ts`）で
  「解ける・par が最少手数と一致・再生でクリア」を確かめる。面 ID は保存データのキーなので変えない。
- **共通 UI はにゃんどく基準。** `src/styles/shared/` と `src/ui/shared/` は `shared-ui` リポジトリの
  `node shared-ui/sync.mjs` が配る生成物。直接編集しない（直したいときは shared-ui 側）。ステージ選択は
  にゃんどくと同じ見た目のポップアップだが、このゲームでは `src/ui/sheets.ts` の `openStageSelectSheet`
  （ワールドごとのページ送り＋各面の ★。スクロールさせない。2026-12-14 ユーザーの了承）を使い、
  共通の `openStageSheet` は使わない。
- **素材はコードで描かない・合成しない。** 絵は生成した画像（ChatGPT 製の webp）、効果音・BGM も生成した
  音源を使う。にゃんどくの素材は流用してよい。今ある絵と音はなるべくそのまま使う。
  効果音は 2026-12-13 からにゃんどくの録音（`src/assets/sfx/*.wav`）、BGM は同じ `main.mp3`。
  `src/ui/sfx.ts` の合成音は、録音を読み込めるまでの代わりだけ。`src/ui/shared/bgm.ts` は shared-ui の
  bgm.ts をそのまま写したもの（drop-burst は sync.mjs の配り先に入っていないので、直すときは shared-ui 側から写し直す）。
- **直したら GitHub Pages を自動で更新する。** `npm run deploy`（`scripts/deploy-pages.mjs` が `dist/` を
  gh-pages ブランチへ push）。公開先 https://masato-masa.github.io/drop-burst/ 。作者はここで確かめる。
- **ゲーム棚に載せ続ける。** `masato-masa/all-game` の `index.html`（`.row`）と `README.md` の表。
  見た目や説明が変わったら棚の行も合わせる。
- スマホ幅（390×844 と 320×568）で確かめてから公開する。効果音は `?mute` で消せる。

---

# Claude Code Game Studios -- Game Studio Agent Architecture

Indie game development managed through 49 coordinated Claude Code subagents.
Each agent owns a specific domain, enforcing separation of concerns and quality.

## Technology Stack

- **Engine**: Web (Vite 7.0.0)
- **Language**: TypeScript
- **Version Control**: Git with trunk-based development
- **Build System**: Vite — `npm run build` (the project's own scripts; no single-file build)
- **Asset Pipeline**: the project's own, as it is (`src/assets/*.webp`, `scripts/slice-assets.mjs`)

> **Note**: Engine-specialist agents exist for Godot, Unity, and Unreal with
> dedicated sub-specialists. Use the set matching your engine.

## Project Structure

@.claude/docs/directory-structure.md

## Engine Version Reference

<!-- ENGINE-REFERENCE-IMPORT: the line under this comment is engine-specific,
     and there is none until an engine is set. /setup-engine, the grow's record
     step and /project-settings (engine.name) write
     @docs/engine-reference/<engine>/VERSION.md here for the chosen engine. Skills
     that need the pinned version read that file on demand either way. -->
@docs/engine-reference/web/VERSION.md


## Technical Preferences

`project.yaml` at the repo root is the primary config store — engine, specialists,
naming, platform, performance, modes. Skills resolve it via `resolve_config`
(see `.claude/docs/config-resolution.md`).

`.claude/docs/technical-preferences.md` is the **legacy fallback**, read on demand
when a key is absent from `project.yaml`. It is not imported here: before
`/setup-engine` runs it is almost entirely `[TO BE CONFIGURED]` placeholders, and
after it runs `project.yaml` holds the real values.

## Coordination Rules

@.claude/docs/coordination-rules.md

## Collaboration Protocol

**User-driven collaboration, not autonomous execution.**
Every task follows: **Question -> Options -> Decision -> Draft -> Approval**

- Agents MUST ask "May I write this to [filepath]?" before using Write/Edit tools
  (exempt: `active.md` appends, agent memory, a subagent's new file at the path
  its orchestrating skill named; see `.claude/rules/agent-memory.md`)
- Agents MUST show drafts or summaries before requesting approval
- Multi-file changes require explicit approval for the full changeset
- No commits without user instruction
- A skipped or dismissed question is not an answer: act on nothing, re-ask in
  plain text and wait
- Started outside this file's folder? Warn first: hooks, deny rules and the
  ask-first mode load only when Claude Code starts here

See `docs/COLLABORATIVE-DESIGN-PRINCIPLE.md` for full protocol and examples.

> **First session?** Say "make me a game" (`/prototype`), or run `/start` to begin
> the guided onboarding flow.

## Coding Standards

@.claude/docs/coding-standards.md

## Context Management

Read `.claude/docs/context-management.md` on demand — it is a reference, not
session context. Two of its conventions are load-bearing and cited by name
elsewhere in the repo, so they are restated here rather than lost:

- **`production/session-state/active.md` is the session checkpoint.** The file is
  the memory, not the conversation. Read it first after any compaction, crash, or
  `/clear`.
- **Helpers in `.claude/scripts/` emit observations, never verdicts.** A script
  that scores or judges will eventually contradict a mode or override it cannot
  see. (Cited by `artifact-check.sh` and `adr-dep-graph.sh`.)
