# Aperio

A blackboard your coding agent teaches on. You ask in Claude Code or Codex; the explanation appears here as interactive figures you can drag, click and zoom into.

![A lesson on RoPE inside VS Code](assets/screenshot.png)

- **Step by step, or all at once.** Say how you want it in the conversation. Steps run down the board, side questions branch off to the right, and what is still ahead waits in grey.
- **Point at things.** Select a figure or a sentence and say "this part". Your agent reads what you selected.
- **Plain files.** A board is a folder, each figure and its words are one Markdown file. Edit them yourself, or let the agent do it.
- **Fully offline.** The board makes no network requests.

## Get started

1. Install the `.vsix`: Extensions → `…` → **Install from VSIX…**
2. Open a folder and run **Aperio: Set Up This Folder for Agents** from the Command Palette.
3. Ask your agent: *"I want to understand RoPE, in baby steps."* The board opens by itself.

## On the board

| To | Do this |
|---|---|
| Pan | Two-finger scroll, or hold Space and drag |
| Zoom | Pinch, or ⌘ + scroll |
| Move an element | Drag its title or an empty part of its figure |
| Copy its address | Click the `@….md` beside the title, then paste it to your agent |
| Edit the words | Double-click them. Click elsewhere to save, Esc to cancel |
| See everything | ⇧1, or click the percentage |
| Delete | Select, then press Delete |

## Use it in every folder

Step 2 adds a skill named `aperio` to the current folder. To have it everywhere, copy it to your home folder once, from this repository:

```bash
# Claude Code
mkdir -p ~/.claude/skills/aperio && cp assets/SKILL.md ~/.claude/skills/aperio/
# Codex
mkdir -p ~/.agents/skills/aperio && cp assets/SKILL.md ~/.agents/skills/aperio/
```

Type `/skills` to check that `aperio` is listed. More about skills: [Claude Code](https://code.claude.com/docs/en/skills), [Codex](https://learn.chatgpt.com/docs/build-skills).

## Development

`npm install && npm run package` runs the tests and builds the `.vsix`. `src/` is the extension, `web/` is the board, `assets/SKILL.md` holds the teaching rules. `test/e2e.cjs` walks through everything in a real VS Code; it needs `npm i code-server playwright`.
