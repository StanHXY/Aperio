import { promises as fs, unwatchFile, watchFile, type Stats } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { BoardEditor } from './editor.js';
import { ENDS, isBoard } from './folder.js';
import { adopt, boardsOf, choose, chosen, pointer, short } from './home.js';
import { skillState, writeSkill } from './setup.js';

const VIEW = 'revelio.board';

export function activate(context: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel('Revelio', { log: true });
  const skill = () => fs.readFile(context.asAbsolutePath('dist/SKILL.md'), 'utf8');
  const run = (job: () => Promise<void>) => () => job().catch((e: Error) => { log.error(e); void vscode.window.showErrorMessage(`Revelio: ${e.message}`); });

  /* An agent makes the folder and the board in one go; watchers may then report only the outermost new folder. Listen for all of them, open once. */
  const opened = new Set<string>();
  const appeared = (uri: vscode.Uri) => {
    const key = uri.toString(); if (opened.has(key) || !vscode.workspace.getConfiguration('revelio').get('openNewBoards', true)) return;
    opened.add(key); openBoard(uri, true).then(undefined, (e) => { opened.delete(key); log.warn(String(e)); });
  };
  const gone = (uri: vscode.Uri) => { const key = uri.toString(); for (const k of opened) if (k === key || k.startsWith(key + '/')) opened.delete(k); };
  const boardsIn = async (dir: string, depth: number): Promise<string[]> => {
    const all = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    const inner = depth ? await Promise.all(all.filter((e) => e.isDirectory()).map((e) => boardsIn(path.join(dir, e.name), depth - 1))) : [];
    return [...all.filter((e) => e.isFile() && isBoard(e.name)).map((e) => path.join(dir, e.name)), ...inner.flat()];
  };
  const lookInside = async (dir: string) => {
    for (const wait of [50, 400, 800, 1600]) {
      await new Promise((r) => setTimeout(r, wait));
      const found = await boardsIn(dir, 1); if (found.length) return found.forEach((f) => appeared(vscode.Uri.file(f)));
    }
  };
  const listen = (files: vscode.GlobPattern[], folders: vscode.GlobPattern[]): vscode.Disposable[] => [
    ...files.map((g) => vscode.workspace.createFileSystemWatcher(g, false, true, false)).flatMap((w) => [w, w.onDidCreate(appeared), w.onDidDelete(gone)]),
    ...folders.map((g) => vscode.workspace.createFileSystemWatcher(g, false, true, false)).flatMap((w) => [w, w.onDidCreate((uri) => void lookInside(uri.fsPath)), w.onDidDelete(gone)])];

  /* Boards kept outside: this window opens only those of its own projects, other windows have theirs. */
  let outside: vscode.Disposable[] = [], turn = 0;
  const attend = async () => {
    await adopt(); const mine = ++turn, base = await chosen(); if (base) await fs.mkdir(base, { recursive: true }); if (mine !== turn) return;
    outside.forEach((d) => d.dispose()); outside = [];
    if (!base) return;
    const at = vscode.Uri.file(base), names = (vscode.workspace.workspaceFolders ?? []).map((f) => path.basename(boardsOf(f.uri.fsPath, base)).replace(/[[\]{}*?]/g, '[$&]'));
    outside = names.flatMap((n) => listen(ENDS.map((e) => new vscode.RelativePattern(at, `${n}/**/*${e}`)), [n, `${n}/*`].map((g) => new vscode.RelativePattern(at, g))));
  };
  const follow = run(attend), told = pointer(), changed = (now: Stats, was: Stats) => { if (now.mtimeMs !== was.mtimeMs || now.ino !== was.ino) void follow(); };
  void follow(); watchFile(told, { interval: 1500 }, changed);

  context.subscriptions.push(log, ...listen(ENDS.map((e) => `**/*${e}`), ['**/revelio', '**/revelio/*', '**/aperio', '**/aperio/*']),
    new vscode.Disposable(() => { turn++; unwatchFile(told, changed); outside.forEach((d) => d.dispose()); }), vscode.workspace.onDidChangeWorkspaceFolders(() => void follow()),
    vscode.window.registerCustomEditorProvider(VIEW, new BoardEditor(context, log), { webviewOptions: { retainContextWhenHidden: true }, supportsMultipleEditorsPerDocument: false }),
    vscode.commands.registerCommand('revelio.choosePlace', run(async () => { if (await choosePlace()) await attend(); })),
    vscode.commands.registerCommand('revelio.setUp', run(async () => { const root = await chosen() ? os.homedir() : await pickRoot(); if (root) await setUp(root, await skill(), true); })),
    vscode.commands.registerCommand('revelio.newBoard', run(async () => {
      const root = await pickRoot(), base = await chosen(); if (!root) return;
      const name = (await vscode.window.showInputBox({ prompt: 'Board title', placeHolder: 'Diffusion', validateInput: (v) => (slug(v) ? undefined : 'Give the board a title') }))?.trim(); if (!name) return;
      if (!base) await setUp(root, await skill(), false);
      const id = slug(name), dir = path.join(boardsOf(root, base), id), file = path.join(dir, `${id}.revelio`); await fs.mkdir(dir, { recursive: true });
      opened.add(vscode.Uri.file(file).toString()); await fs.writeFile(file, `# ${name}\n`, { flag: 'wx' }).catch((e: NodeJS.ErrnoException) => { if (e.code !== 'EEXIST') throw e; });
      await openBoard(vscode.Uri.file(file), false);
    })));
}

export function deactivate(): void { /* everything is disposed through the context */ }

const slug = (s: string) => s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');

async function pickRoot(): Promise<string | undefined> {
  const all = vscode.workspace.workspaceFolders ?? [];
  if (!all.length) { void vscode.window.showInformationMessage('Open a folder first, then try again.'); return undefined; }
  return (all.length === 1 ? all[0] : await vscode.window.showWorkspaceFolderPick())?.uri.fsPath;
}

/** Asks where boards are kept from now on. Boards that exist stay where they are. */
async function choosePlace(): Promise<boolean> {
  const base = await chosen().catch(() => undefined), outside = 'One folder outside my projects…', inside = 'In each project, in revelio/';
  const pick = await vscode.window.showQuickPick([{ label: outside, description: base && short(base) }, { label: inside, description: base ? undefined : 'now' }], { placeHolder: 'Where should Revelio keep its boards?' });
  if (!pick) return false;
  if (pick.label === inside) { await choose(undefined); return true; }
  const dir = (await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: 'Keep Boards Here', defaultUri: vscode.Uri.file(base ?? os.homedir()) }))?.[0]; if (!dir) return false;
  await choose(dir.fsPath); void vscode.window.showInformationMessage(`Boards are now kept in ${short(dir.fsPath)}, one folder per project. Nothing is written into your projects.`); return true;
}

/** Gives agents the teaching rules as a skill, in a project or, when nothing may be written there, in the person's home. Never replaces a copy the person changed without asking. */
async function setUp(root: string, skill: string, asked: boolean): Promise<void> {
  const { absent, differs } = await skillState(root, skill); await writeSkill(root, absent, skill);
  if (!asked) return;
  if (differs.length) { const yes = 'Replace'; if (await vscode.window.showWarningMessage(`The Revelio skill in ${short(root)} is a different version. Replace it?`, { modal: true, detail: differs.join('\n') }, yes) === yes) await writeSkill(root, differs, skill); else return; }
  void vscode.window.showInformationMessage(root === os.homedir() ? 'Claude Code and Codex can now teach on boards in every project.' : 'Claude Code and Codex can now teach on boards in this folder.');
}

/** A new board opens where the person is working, without taking the keyboard from the conversation or covering it. */
async function openBoard(uri: vscode.Uri, quiet: boolean): Promise<void> {
  const tab = vscode.window.tabGroups.activeTabGroup.activeTab, talking = quiet && tab?.input instanceof vscode.TabInputWebview;
  await vscode.commands.executeCommand('vscode.openWith', uri, VIEW, { viewColumn: talking ? vscode.ViewColumn.Beside : vscode.ViewColumn.Active, preserveFocus: quiet, preview: false });
}
