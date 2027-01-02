import { promises as fs, unwatchFile, watchFile, type Stats } from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { BoardEditor } from './editor.js';
import { chosen, pointer } from './home.js';
import { tasteChanged, tidyAll } from './host.js';
import { END, followNote, forgetNote, isBoard } from './note.js';
import { OldBoard } from './older-editor.js';
import { showBoards } from './tabs.js';
import { Windows } from './windows.js';

const VIEW = 'revelio.board', OLD = 'revelio.older';
let leave: () => Promise<unknown> = async () => undefined;

/* This extension shows boards and lets him work on them. Where they are kept, who makes them and what an agent knows is not for it to decide: it only reads the place, to show what is made there. */

export function activate(context: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel('Revelio', { log: true }), windows = new Windows(path.join(context.globalStorageUri.fsPath, 'windows')), warn = (e: unknown) => log.warn(String(e));
  const projects = () => (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath); leave = () => windows.close().catch(() => undefined);

  /* An agent makes folders and the board in one go; watchers may then report only the outermost new folder. Listen for all of them, open once. */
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
  const lookInside = async (dir: string, come: (uri: vscode.Uri) => void) => {
    for (const wait of [50, 400, 800, 1600]) {
      await new Promise((r) => setTimeout(r, wait));
      const found = await boardsIn(dir, 1); if (found.length) return found.forEach((f) => come(vscode.Uri.file(f)));
    }
  };
  const listen = (files: vscode.GlobPattern, folder: vscode.GlobPattern, came: (uri: vscode.Uri) => void = appeared): vscode.Disposable[] => {
    const f = vscode.workspace.createFileSystemWatcher(files, false, true, false), d = vscode.workspace.createFileSystemWatcher(folder, false, true, false);
    return [f, f.onDidCreate(came), f.onDidDelete(gone), d, d.onDidCreate((uri) => void lookInside(uri.fsPath, came)), d.onDidDelete(gone)];
  };

  /* Boards kept outside: one made for a project opens in the window of that project, one he wanted in a folder of its own in the window he is in. Whoever writes down
     the place, an agent for example, may go on to the first board before it is noticed here, and the folder itself may come later: what was made meanwhile is opened as well. */
  let outside: vscode.Disposable[] = [], turn = 0; const drop = () => { outside.forEach((d) => d.dispose()); outside = []; };
  const attend = async (since: number) => {
    const mine = ++turn, base = await chosen(); if (mine !== turn) return; drop(); if (!base) return;
    const came = (now: Stats, was: Stats) => { if (now.ino && now.ino !== was.ino) follow(Date.now() - 3000); }; watchFile(base, { interval: 1500 }, came); outside.push(new vscode.Disposable(() => unwatchFile(base, came)));
    if (!(await fs.access(base).then(() => true, () => false)) || mine !== turn) return;
    const at = vscode.Uri.file(base), made = (uri: vscode.Uri) => void (async () => { if (Date.now() - (await fs.stat(uri.fsPath)).mtimeMs < 8000 && await windows.mine(uri.fsPath, base)) appeared(uri); })().catch(warn);   // one that is older was not made now: it was moved here, or came from another computer
    outside.push(...listen(new vscode.RelativePattern(at, `**/*${END}`), new vscode.RelativePattern(at, '*'), made));
    for (const b of await boardsIn(base, 2)) if ((await fs.stat(b)).birthtimeMs >= since) made(vscode.Uri.file(b));
  };
  const follow = (since = Infinity): void => { attend(since).catch((e: Error) => { log.error(e); void vscode.window.showErrorMessage(`Revelio: ${e.message}`); }); };
  const told = pointer(), changed = (now: Stats, was: Stats) => { if (now.mtimeMs !== was.mtimeMs || now.ino !== was.ino) follow(now.mtimeMs || Infinity); };
  const known = () => windows.open(projects()).catch(warn); void known().then(() => follow()); watchFile(told, { interval: 1500 }, changed);

  context.subscriptions.push(log, ...listen(`**/*${END}`, '**/revelio'),
    new vscode.Disposable(() => { turn++; unwatchFile(told, changed); drop(); }), vscode.workspace.onDidChangeWorkspaceFolders(() => void known()),
    vscode.workspace.onDidChangeConfiguration((e) => { if (e.affectsConfiguration('revelio.selection') || e.affectsConfiguration('revelio.words')) tasteChanged(); }),
    vscode.window.onDidChangeWindowState((s) => { if (s.focused) windows.used().catch(warn); }), showBoards(VIEW, (uri, column) => vscode.commands.executeCommand('vscode.openWith', uri, VIEW, { viewColumn: column, preview: false })),
    vscode.window.registerCustomEditorProvider(VIEW, new BoardEditor(context, log), { webviewOptions: { retainContextWhenHidden: true }, supportsMultipleEditorsPerDocument: false }),
    vscode.window.registerCustomEditorProvider(OLD, new OldBoard((uri) => openBoard(uri, false))),
    vscode.workspace.onDidRenameFiles((e) => e.files.filter((f) => isBoard(f.oldUri.fsPath) && isBoard(f.newUri.fsPath)).forEach((f) => { opened.add(f.newUri.toString()); followNote(f.oldUri.fsPath, f.newUri.fsPath).catch((x) => log.warn(String(x))); })),
    vscode.workspace.onDidDeleteFiles((e) => e.files.filter((f) => isBoard(f.fsPath)).forEach((f) => { forgetNote(f.fsPath).catch((x) => log.warn(String(x))); })));
}

/** Everything else is disposed through the context. */
export function deactivate(): Promise<unknown> { return Promise.all([tidyAll(), leave()]); }

/** A new board opens where the person is working, without taking the keyboard from the conversation or covering it. */
async function openBoard(uri: vscode.Uri, quiet: boolean): Promise<void> {
  const tab = vscode.window.tabGroups.activeTabGroup.activeTab, talking = quiet && tab?.input instanceof vscode.TabInputWebview;
  await vscode.commands.executeCommand('vscode.openWith', uri, VIEW, { viewColumn: talking ? vscode.ViewColumn.Beside : vscode.ViewColumn.Active, preserveFocus: quiet, preview: false });
}
