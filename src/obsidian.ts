import * as path from 'node:path';
import { FileView, Modal, Notice, Plugin, WorkspaceLeaf, type App, type FileSystemAdapter, type Menu, type TAbstractFile, type TFile, type ViewState, type ViewStateResult } from 'obsidian';
import page from '../dist/board.html';
import { parse, slug, split } from '../web/element.js';
import { short } from './home.js';
import { BoardHost, choiceChanged, choiceOf, tidyAll, type Choice, type FromBoard } from './host.js';
import { followNote, forgetNote, isBoard } from './note.js';
import { convert, OLD_ENDS, OLDER } from './older.js';
import { watchDisk } from './watch.js';

const VIEW = 'revelio-board', OLD = 'revelio-older', TEXT = 'markdown';
type Camera = Record<string, number>;
/** What only a page inside a frame has to say: where he is on the board, that he touched it, and the keys meant for the program around it. */
type FromFrame = FromBoard | { type: 'keep'; id: string; cam: Camera } | { type: 'touch' } | ({ type: 'key' } & Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>);
/** What holds for all boards, as he likes it. */
type Taste = { choice(): Choice; choose(choice: Choice): Promise<void> };
/** Where in a note a link or a search result leads. */
type Spot = { subpath?: string; line?: number; match?: { content?: string; matches?: [number, number][] } };

/** Obsidian also runs as a page in a browser, for example through Ignis, to reach a vault that lies on a server. Files can be read and written there, but it is not the disk an agent works on, and Node's watchers don't exist. */
const BROWSER = !/\bElectron\//.test(navigator.userAgent);

const full = (app: App, file: { path: string }): string => (app.vault.adapter as FileSystemAdapter).getFullPath(file.path);
const say = (e: unknown): void => { console.error(e); new Notice(`Revelio: ${e instanceof Error ? e.message : String(e)}`); };
const warn = (e: unknown): void => console.warn('Revelio', e);
/** Tabs in which he wants to see the text of a board. */
const asText = new WeakSet<WorkspaceLeaf>();

export default class RevelioPlugin extends Plugin {
  private choice = choiceOf(undefined);

  onload(): void {
    const { vault, workspace } = this.app, taste: Taste = { choice: () => this.choice, choose: async (choice) => { this.choice = choice; choiceChanged(); await this.saveData({ selection: choice }); } };
    this.loadData().then((kept) => { this.choice = choiceOf(kept?.selection); choiceChanged(); }).catch(warn);   // boards that are open already follow
    this.registerView(VIEW, (leaf) => new BoardView(leaf, taste)); this.registerView(OLD, (leaf) => new OldBoardView(leaf)); this.registerExtensions(OLD_ENDS.map((e) => e.slice(1)), OLD);
    this.register(boardsAreBoards()); this.registerEvent(workspace.on('quit', (tasks) => tasks.addPromise(tidyAll())));
    this.registerEvent(vault.on('rename', (file, was) => { if (isBoard(file.path) && isBoard(was)) followNote(full(this.app, { path: was }), full(this.app, file)).catch(warn); }));
    this.registerEvent(vault.on('delete', (file) => { if (isBoard(file.path)) forgetNote(full(this.app, file)).catch(warn); }));
    this.registerEvent(workspace.on('file-menu', (menu, file, _, leaf) => { if (leaf?.view.getViewType() === TEXT && isBoard(file.path)) menu.addItem((i) => i.setTitle('Open as board').setIcon('presentation').setSection('pane').onClick(() => { asText.delete(leaf); void leaf.setViewState({ type: VIEW, state: { file: file.path }, active: true }); })); }));
    workspace.onLayoutReady(() => { for (const leaf of workspace.getLeavesOfType(TEXT)) { const { state } = leaf.getViewState(); if (isBoard(String(state?.file ?? ''))) void leaf.setViewState(leaf.getViewState()); } });   // those that were open before the plugin was
  }
}

/** To Obsidian every `.md` is text, and there is no way to register another view for some of them. So the one door through which every tab gets its view is watched, and a board gets the view of a board. */
function boardsAreBoards(): () => void {
  const door = WorkspaceLeaf.prototype, was = door.setViewState; let on = true;
  const now = function (this: WorkspaceLeaf, to: ViewState, spot?: unknown): Promise<void> {
    if (!on) return was.call(this, to, spot); const file = to.state?.file, board = typeof file === 'string' && isBoard(file); let type = to.type;
    if (type === TEXT && board && !asText.has(this)) type = VIEW; else if (type === VIEW && typeof file === 'string' && !board) type = TEXT;
    if (!board) asText.delete(this); return was.call(this, type === to.type ? to : { ...to, type }, spot);
  };
  door.setViewState = now; return () => { on = false; if (door.setViewState === now) door.setViewState = was; };   // another plugin may have come after this one and still call it
}

/** A tab of Obsidian with a board in it. The board is an object of its own: Obsidian's views have many unlisted members, and a name used twice breaks them. */
class BoardView extends FileView {
  icon = 'presentation';
  private board: Board | undefined; private cam: Camera | undefined;

  constructor(leaf: WorkspaceLeaf, private readonly taste: Taste) {
    super(leaf); this.navigation = true;
    this.registerEvent(this.app.workspace.on('active-leaf-change', (now) => { if (now === this.leaf) this.board?.host.say(); }));
    this.register(this.contentEl.onWindowMigrated(() => this.board?.listen()));   // in a window of its own the frame starts anew and speaks to that window
    this.addAction('file-text', 'Open as text', () => this.openText());
  }

  getViewType(): string { return VIEW; }
  getDisplayText(): string { return this.file ? this.file.basename.replace(/\.revelio$/i, '') : 'Board'; }
  canAcceptExtension(extension: string): boolean { return extension === 'md'; }

  async onLoadFile(file: TFile): Promise<void> { await super.onLoadFile(file); this.show(file); }
  async onUnloadFile(file: TFile): Promise<void> { this.show(null); await super.onUnloadFile(file); }
  async onRename(file: TFile): Promise<void> { await super.onRename(file); if (isBoard(file.path)) this.show(file); else this.openText(); }
  async onClose(): Promise<void> { this.show(null); await super.onClose(); }
  onPaneMenu(menu: Menu, source: string): void { super.onPaneMenu(menu, source); menu.addItem((i) => i.setTitle('Open as text').setIcon('file-text').setSection('pane').onClick(() => this.openText())); }

  getState(): Record<string, unknown> { return { ...super.getState(), ...(this.cam && { cam: this.cam }) }; }
  async setState(state: { cam?: Camera } | undefined, result: ViewStateResult): Promise<void> { this.cam = state?.cam; await super.setState(state, result); }
  setEphemeralState(state: Spot | undefined): void { super.setEphemeralState(state); if (this.file && state) void this.lead(this.file, state).catch(warn); }

  /** `[[mla.revelio#The KV cache]]` leads to that element, and so does a place that was found by searching. */
  private async lead(file: TFile, { subpath, line, match }: Spot): Promise<void> {
    if (!subpath && line === undefined && !match?.matches?.length) return;
    const text = await this.app.vault.cachedRead(file), { items } = split(text), at = line !== undefined ? text.split('\n').slice(0, line + 1).join('\n').length : match?.matches?.[0]?.[0] ?? -1;
    const to = subpath ? items.find((q) => slug(parse(q.src).title) === slug(subpath) || q.id === subpath.slice(1)) : items.filter((q) => q.from <= at).pop(); if (to) this.board?.host.go(to.id);
  }

  private openText(): void { if (!this.file) return; asText.add(this.leaf); void this.leaf.setViewState({ type: TEXT, state: { file: this.file.path }, active: true }); }

  private show(file: TFile | null): void {
    this.board?.dispose(); this.board = undefined; if (!file) return;
    this.board = new Board(this.app, this.contentEl, file, this.cam, this.taste, {
      kept: (cam) => { this.cam = cam; this.app.workspace.requestSaveLayout(); },
      touched: () => { if (this.app.workspace.getActiveViewOfType(BoardView) !== this) this.app.workspace.setActiveLeaf(this.leaf, { focus: false }); },
    });
  }
}

/** The page runs in a frame that can reach neither the vault nor the network; everything it wants goes through the host. */
class Board {
  readonly host: BoardHost;
  private readonly frame: HTMLIFrameElement; private deaf: (() => void) | undefined;

  constructor(private readonly app: App, private readonly at: HTMLElement, file: TFile, private cam: Camera | undefined, taste: Taste, private readonly tell: { kept(cam: Camera): void; touched(): void }) {
    const frame = this.frame = at.createEl('iframe', { cls: 'revelio-board', attr: { sandbox: 'allow-scripts', title: file.basename } });
    this.host = new BoardHost(full(app, file), {
      id: file.path, path: BROWSER ? file.path : short(full(app, file)), agent: !BROWSER, watch: (changed) => (BROWSER ? this.watchVault(file, changed) : watchDisk(full(app, file), changed, warn)),
      post: (m) => frame.contentWindow?.postMessage({ ...m, cam: this.cam }, '*'), shown: () => frame.checkVisibility({ opacityProperty: true }),
      copy: (text) => navigator.clipboard.writeText(text), ...taste, complain: say, note: warn,
      ask: (question, detail, yes) => new Ask(app, question, detail, yes).answer(),
      done: (what, undo) => { const text = createFragment((f) => { f.createSpan({ text: what }); f.createEl('button', { text: 'Undo', cls: 'revelio-undo' }).onclick = () => { undo().catch(say); }; }); new Notice(text, 12_000); },
    });
    this.listen(); frame.srcdoc = page;
  }

  dispose(): void { this.deaf?.(); this.host.dispose(); this.frame.remove(); }

  /** What Obsidian itself hears about the file. A sync program may put a new one in the place of the old. */
  private watchVault(file: TFile, changed: () => void): () => void {
    const { vault } = this.app, hear = (f: TAbstractFile) => { if (f.path === file.path) changed(); }, all = [vault.on('modify', hear), vault.on('create', hear), vault.on('delete', hear)];
    return () => all.forEach((r) => vault.offref(r));
  }

  listen(): void {
    this.deaf?.(); const win = this.at.win, hear = (e: MessageEvent<FromFrame>) => { if (e.source === this.frame.contentWindow) this.take(e.data); };
    win.addEventListener('message', hear); this.deaf = () => win.removeEventListener('message', hear);
  }

  private take(m: FromFrame): void {
    switch (m.type) {
      case 'keep': this.tell.kept(this.cam = m.cam); break;
      case 'touch': this.tell.touched(); break;
      case 'key': { const { type, ...keys } = m; this.at.dispatchEvent(new KeyboardEvent('keydown', { ...keys, bubbles: true, cancelable: true })); break; }
      default: void this.host.take(m);
    }
  }
}

/** A board from before it was one note: says so, and makes one note of it when he wants that. */
class OldBoardView extends FileView {
  icon = 'presentation';
  getViewType(): string { return OLD; }
  async onLoadFile(file: TFile): Promise<void> {
    await super.onLoadFile(file); this.contentEl.empty(); const box = this.contentEl.createDiv({ cls: 'revelio-older' }); box.createEl('p', { text: OLDER.text });
    if (BROWSER) { box.createEl('p', { text: 'Open it in Obsidian on your computer to do that.' }); return; }
    const b = box.createEl('button', { text: OLDER.button, cls: 'mod-cta' }); b.onclick = () => { b.disabled = true; this.change(file).catch((e) => { b.disabled = false; say(e); }); };
  }

  private async change(file: TFile): Promise<void> {
    const { vault, fileManager } = this.app, root = (vault.adapter as FileSystemAdapter).getBasePath(), inside = (p: string) => path.relative(root, p).split(path.sep).join('/'), { note, old } = await convert(full(this.app, file));
    let made = null; for (let n = 0; n < 100 && !(made = vault.getFileByPath(inside(note))); n++) await new Promise((r) => setTimeout(r, 100)); if (!made) throw new Error(`${path.basename(note)} was written, but Obsidian does not list it yet.`);
    await this.leaf.openFile(made); for (const p of old) { const f = vault.getAbstractFileByPath(inside(p)); if (f) await fileManager.trashFile(f); }
  }
}

class Ask extends Modal {
  private sure = false;
  constructor(app: App, private readonly question: string, private readonly detail: string, private readonly yes: string) { super(app); }
  answer(): Promise<boolean> { return new Promise((done) => { this.onClose = () => done(this.sure); this.open(); }); }
  onOpen(): void {
    this.setTitle(this.question); if (this.detail) this.contentEl.createEl('p', { text: this.detail });
    const row = this.modalEl.createDiv({ cls: 'modal-button-container' }), b = row.createEl('button', { text: this.yes, cls: 'mod-warning' }); b.onclick = () => { this.sure = true; this.close(); };
    row.createEl('button', { text: 'Cancel', cls: 'mod-cancel' }).onclick = () => this.close(); b.focus();
  }
}
