<!-- web only -->
<p align="center"><img src="assets/readme/banner.png" alt="Revelio Anything. Understand it by seeing it." width="100%"></p>

<p align="center">
  <a href="#get-started">Get started</a> &nbsp;·&nbsp;
  <a href="#on-the-board">On the board</a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#how-it-learned-to-draw">How it learned to draw</a> &nbsp;·&nbsp;
  <a href="#where-boards-are-kept">Where boards are kept</a>
</p>
<!-- /web only -->

Ask in Claude Code or Codex. The answer is drawn beside your code, in figures you can drag and step into.

<!-- web only -->
<p align="center"><img src="assets/readme/board.png" alt="A lesson on the four-stroke engine, open in VS Code" width="100%"></p>
<!-- /web only -->

## What it does

### Read it with the thing in your hands

Double-click a figure and it fills the window, with its words beside it. Point at a word and the part it means lights up; click the word and it stays lit while you work the figure. Drag and scroll move and zoom this one figure, and the words stay where they are.

<!-- web only -->
<p align="center"><img src="assets/readme/lock.webp" alt="How a key opens a lock: the words stand still while the key goes in, turns, and draws the bolt" width="100%"></p>
<!-- /web only -->

### Go inside

A figure has depth. Open it, click one of the 132 SMs of an H200, and you stand in it; click again and you are back at the whole chip, just as you left it.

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
    <td width="50%"><img src="assets/readme/engine.webp" alt="A four-stroke engine, running"><br><b>Four-stroke engine</b><br>Four strokes, and only one of them gives</td>
    <td width="50%"><img src="assets/readme/pins.png" alt="The pins of a pin tumbler lock"><br><b>Pin tumbler lock</b><br>Five joints on one line, and the plug is free</td>
  </tr>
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

1. Download `revelio-obsidian-….zip` from [Releases](https://github.com/StanHXY/revelio/releases/latest) and unpack it. The folder `revelio/` in it is the whole plugin.
2. Put this folder into `<your vault>/.obsidian/plugins/`. In Obsidian, the folder icon under **Settings → Community plugins** opens `plugins`.
3. Restart Obsidian. Under **Settings → Community plugins**, allow community plugins if you haven't yet, and turn on **Revelio**.

</details>

**2. Give your agent the skill**

```
curl -fsSL --create-dirs -o ~/.claude/skills/revelio/SKILL.md https://github.com/StanHXY/revelio/releases/latest/download/SKILL.md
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
| **Read one figure** | Double-click it. It fills the window, with its words at the left, at the right or below, as you choose. Drag to move it, scroll to zoom in where the pointer is. Double-click again, or press <kbd>Esc</kbd>, to come back |
| **Hold a part** | Click its word. It stays lit, and the figure goes on working. Click the word again, click an empty spot, or press <kbd>Esc</kbd>, to let go |
| **Go into a part** | Click it in the open figure. Click again, or use the path at the top, to come back |
| **Choose** | Click, with <kbd>⇧</kbd> for more than one, or drag a frame around several |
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

<!-- web only -->
## How it learned to draw

Ask an agent for a picture and you get what it has seen most: boxes inside boxes, arrows between them, a colour for every part, a number in every cell. Asking for something more beautiful changes little. Showing it a beautiful example changes too much: it copies the example, subject and all.

So Revelio shows it the hand, and never a model.

**The subject comes first.** What the picture has to show, and the form that shows it, come out of the subject alone. The agent looks at the drawings below only once that is settled.

**Thirty-six drawings that explain nothing.** A weave, a machine taken apart, a shell, a city. They teach no subject, so what is left to take from them is the manner: how dark it stays, how little is lit, how fine a line is, how a mass is made of many small parts. The agent always gets all of them. A few would become models again.

<p align="center"><img src="style/style-all.webp" alt="Thirty-six drawings in one style: fields, lenses, machines, flows, terrain, lattices" width="100%"></p>

**Words for what they have in common.** Thirty-six drawings are still only thirty-six subjects. Words carry the manner to all the others, if they say where a feeling comes from and what it gets mistaken for. *Deep* comes from things being there in many degrees, and not from glow. *Room* lies inside the picture, between the things, and not around a small drawing. *Fine* is a line that is sure of its place, and not a faint one. Every thing has a *body*: you can tell what it is made of before you read its name. A box is what one draws for a thing one hasn't looked at.

**Its own drawing among them.** When the agent has drawn, the board hands the result back in the middle of the thirty-six, and once more with every word taken out. Does it belong there? Does it still say something? If not, the agent draws again. You see it after that.

<p align="center"><img src="assets/readme/beside.webp" alt="A four-stroke engine, drawn by Codex, in the middle of the thirty-six drawings" width="100%"></p>

The same agent, the same question and the same words, without the drawings and with them. Above, Codex on how a key opens a lock; below, Gemini on the seasons:

<p align="center"><img src="assets/readme/without-with.webp" alt="Two lessons drawn without the style drawings, and again with them" width="100%"></p>

The board makes all of this itself, in its own colours, while an agent is at work: nothing to download, nothing on a network. [`style/`](style) keeps every drawing as a picture of its own.

The rest is in [the skill](assets/SKILL.md), as reasons and not as a list of cases:

- **The picture carries the meaning.** It should be understood before a word is read.
- **What is at rest stands still.** Something moves only when the movement is what there is to learn.
- **Colour belongs to things.** One thing keeps its colour through the whole lesson. Violet and orange come first, and most of the picture has neither.
- **No layouts to choose from.** A list of good forms is a list of the only forms an agent will use.
<!-- /web only -->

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
| `style/` | The drawings the agent learns the style from, as pictures. They are made in `web/plates.js`; `node style/draw.cjs` makes the pictures anew |
| `test/` | Tests. `e2e.cjs`, `obsidian.cjs` and `browser.cjs` walk through everything in a real VS Code, a real Obsidian and Obsidian in a browser, and need `playwright` and the programs |

`npm install && npm run package` checks types, runs the tests and builds the `.vsix` and the plugin for Obsidian in `obsidian/`. Its `main.js` is made from `src/` and `web/`: don't edit it, commit it.

A release makes itself: once a new version in `package.json` is on main, with its part in `CHANGELOG.md`, [`release.yml`](.github/workflows/release.yml) builds and tests it and puts out the extension, the plugin and the skill.

</details>

## License

[MIT](LICENSE). Software included in Revelio is listed in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
