<!-- web only -->
<p align="center"><img src="assets/readme/banner.png" alt="Revelio Anything. Understand it by seeing it." width="100%"></p>

<p align="center">
  <a href="#get-started">Get started</a> &nbsp;·&nbsp;
  <a href="#on-the-board">On the board</a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#where-boards-are-kept">Where boards are kept</a>
</p>
<!-- /web only -->

Ask in Claude Code or Codex. The answer is drawn beside your code, in figures you can drag and step into.

<!-- web only -->
<p align="center"><img src="assets/readme/board.png" alt="A lesson on mixture of experts, open in VS Code" width="100%"></p>
<!-- /web only -->

## What it does

### Go inside

A figure has depth. Click one of the 132 SMs of an H200 and you stand in it; click again and you are back at the whole chip, just as you left it.

<!-- web only -->
<p align="center"><img src="assets/readme/zoom.webp" alt="From the H200 die into one SM and back" width="100%"></p>
<!-- /web only -->

### Try it by hand

Every control moves the mechanism itself. Here, the further the draft model `q` drifts from the target `p`, the more gets rejected, and the output still fills `p` exactly.

<!-- web only -->
<p align="center"><img src="assets/readme/drag.webp" alt="Speculative decoding: dragging the draft distribution away from the target" width="100%"></p>
<!-- /web only -->

### Learn it your way

| Say | You get |
|---|---|
| **baby&nbsp;steps** | One realisation at a time. The route is on the board from the start; side questions branch off, then the lesson returns to where it stopped. |
| **all** | The whole picture at once, as a map to wander through. |

<!-- web only -->
### A few lessons

<table>
  <tr>
    <td width="50%"><img src="assets/readme/vae.png" alt="VAE latent space"><br><b>VAE</b><br>Why a code has to be a region, not a point</td>
    <td width="50%"><img src="assets/readme/moe.png" alt="Mixture of experts, all-to-all dispatch"><br><b>Mixture of experts</b><br>The all-to-all that brings tokens to their expert</td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/readme/banks.png" alt="Shared memory bank conflicts"><br><b>Bank conflicts</b><br>A warp reading shared memory with stride 2</td>
    <td width="50%"><img src="assets/readme/diffusion.png" alt="Diffusion forward process"><br><b>Diffusion</b><br>Two pixels on their way to pure noise</td>
  </tr>
</table>
<!-- /web only -->

## Get started

**1. Install the extension**

Download the `.vsix` from [Releases](https://github.com/StanHXY/revelio/releases/latest). In VS Code, run **Extensions: Install from VSIX…** from the Command Palette and pick the file.

<details>
<summary>Or in Obsidian, on a computer</summary>
<br>

1. On [GitHub](https://github.com/StanHXY/revelio), choose **Code → Download ZIP** and unpack it. The folder `obsidian/` in it is the whole plugin: `main.js`, `manifest.json` and `styles.css`.
2. Copy these three files into `<your vault>/.obsidian/plugins/revelio/`. In Obsidian, the folder icon under **Settings → Community plugins** opens `plugins`.
3. Restart Obsidian. Under **Settings → Community plugins**, allow community plugins if you haven't yet, and turn on **Revelio**.

</details>

**2. Give your agent the skill**

```
curl -fsSL --create-dirs -o ~/.claude/skills/revelio/SKILL.md https://raw.githubusercontent.com/StanHXY/revelio/main/assets/SKILL.md
```

This is for Claude Code. For Codex, write `~/.agents/skills/revelio/SKILL.md` instead.

**3. Ask**

```
/revelio I want to understand RoPE, baby steps.
```

In Codex, write `$revelio` instead of `/revelio`. The board opens by itself. Once per session is enough; without it, your agent answers as usual and draws nothing.

## On the board

| To | Do this |
|---|---|
| **Move around** | Two-finger scroll, or hold Space and drag |
| **Zoom** | Pinch, or <kbd>⌘</kbd> + scroll |
| **See everything** | <kbd>⇧</kbd> <kbd>1</kbd>, or click the percentage |
| **Go into a part** | Click it. Click again, or use the path at the top, to come back |
| **Ask about one figure** | Click the `@…` under it to copy its address, then paste it to your agent |
| **Ask about one sentence** | Select it and say "this". Your agent reads what you selected |
| **Edit the words** | Double-click them. Click elsewhere to save, <kbd>Esc</kbd> to cancel |
| **Arrange** | Drag a figure or a box of words by its edge. Double-click the edge to undo |
| **Delete** | Select, then <kbd>⌫</kbd> |

## How it works

A board is one Markdown note. The agent writes it, the board draws it, and what you look at and select goes back to the agent.

````markdown
# Mixture of experts

## The layer
<!-- id: layer -->
```js 2d
…                         the figure
```
The words beside it.

## Dispatch                a step still ahead
<!-- id: dispatch -->
````

- **The agent looks before you do.** A new figure is drawn for the agent alone, with its controls moved through their positions. It fixes what is wrong, then hands the figure over.
- **Offline.** The board makes no network requests. There is no server and no account.
- **Yours.** `revelio/moe.revelio.md` is all there is. Read it anywhere, edit it by hand, keep it in git or among your notes.

## Where boards are kept

By default, in `revelio/` inside the folder you have open.

To keep them all in one place, tell your agent once:

```
/revelio Keep my boards in ~/Documents/Boards.
```

It writes that folder into `~/.revelio`, a text file with one line that you can also write yourself. Every project then gets its own subfolder there, and nothing is written into the project itself.

<details>
<summary><b>Development</b></summary>
<br>

| Folder | What is in it |
|---|---|
| `src/` | The extension, and the plugin for Obsidian |
| `obsidian/` | The plugin, ready to be copied into a vault |
| `web/` | The board |
| `assets/SKILL.md` | How the agent teaches and draws |
| `test/` | Tests. `e2e.cjs`, `obsidian.cjs` and `browser.cjs` walk through everything in a real VS Code, a real Obsidian and Obsidian in a browser, and need `playwright` and the programs |

`npm install && npm run package` checks types, runs the tests and builds the `.vsix` and the plugin for Obsidian in `obsidian/`. Its `main.js` is made from `src/` and `web/`: don't edit it, commit it.

</details>

## License

[MIT](LICENSE). Software included in Revelio is listed in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
