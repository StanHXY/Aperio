import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { BoardEditor } from './editor.js';
import { skillState, writeSkill } from './setup.js';

const VIEW = 'aperio.board';

export function activate(context: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel('Aperio', { log: true });
  const skill = () => fs.readFile(context.asAbsolutePath('dist/SKILL.md'), 'utf8');
  const run = (job: () => Promise<void>) => () => job().catch((e: Error) => { log.error(e); void vscode.window.showErrorMessage(`Aperio: ${e.message}`); });

  /* An agent makes the folder and the board in one go; watchers may then report only the outermost new folder. Listen for all of them, open once. */
  const boards = vscode.workspace.createFileSystemWatcher('**/*.aperio', false, true, false), folders = ['**/aperio', '**/aperio/*'].map((g) => vscode.workspace.createFileSystemWatcher(g, false, true, true)), opened = new Set<string>();
  const appeared = (uri: vscode.Uri) => {
    const key = uri.toString(); if (opened.has(key) || !vscode.workspace.getConfiguration('aperio').get('openNewBoards', true)) return;
    opened.add(key); openBoard(uri, true).then(undefined, (e) => { opened.delete(key); log.warn(String(e)); });
  };
  const boardsIn = async (dir: string, depth: number): Promise<string[]> => {
    const all = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    const inner = depth ? await Promise.all(all.filter((e) => e.isDirectory()).map((e) => boardsIn(path.join(dir, e.name), depth - 1))) : [];
    return [...all.filter((e) => e.isFile() && e.name.endsWith('.aperio')).map((e) => path.join(dir, e.name)), ...inner.flat()];
  };
  const lookInside = async (dir: string) => {
    for (const wait of [50, 400, 800, 1600]) {
      await new Promise((r) => setTimeout(r, wait));
      const found = await boardsIn(dir, 1); if (found.length) return found.forEach((f) => appeared(vscode.Uri.file(f)));
    }
  };
  context.subscriptions.push(log, boards, ...folders,
    vscode.window.registerCustomEditorProvider(VIEW, new BoardEditor(context, log), { webviewOptions: { retainContextWhenHidden: true }, supportsMultipleEditorsPerDocument: false }),
    boards.onDidCreate(appeared), boards.onDidDelete((uri) => opened.delete(uri.toString())), ...folders.map((w) => w.onDidCreate((uri) => void lookInside(uri.fsPath))),
    vscode.commands.registerCommand('aperio.setUp', run(async () => { const root = await pickRoot(); if (root) await setUp(root, await skill(), true); })),
    vscode.commands.registerCommand('aperio.newBoard', run(async () => {
      const root = await pickRoot(); if (!root) return;
      const name = (await vscode.window.showInputBox({ prompt: 'Board title', placeHolder: 'Diffusion', validateInput: (v) => (slug(v) ? undefined : 'Give the board a title') }))?.trim(); if (!name) return;
      await setUp(root, await skill(), false);
      const id = slug(name), dir = path.join(root, 'aperio', id), file = path.join(dir, `${id}.aperio`); await fs.mkdir(dir, { recursive: true });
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

/** Gives agents the teaching rules as a project skill. Never replaces a copy the person changed without asking. */
async function setUp(root: string, skill: string, asked: boolean): Promise<void> {
  const { absent, differs } = await skillState(root, skill); await writeSkill(root, absent, skill);
  if (!asked) return;
  if (differs.length) { const yes = 'Replace'; if (await vscode.window.showWarningMessage('The Aperio skill in this folder is a different version. Replace it?', { modal: true, detail: differs.join('\n') }, yes) === yes) await writeSkill(root, differs, skill); else return; }
  void vscode.window.showInformationMessage('Claude Code and Codex can now teach on boards in this folder.');
}

/** A new board opens where the person is working, without taking the keyboard from the conversation or covering it. */
async function openBoard(uri: vscode.Uri, quiet: boolean): Promise<void> {
  const tab = vscode.window.tabGroups.activeTabGroup.activeTab, talking = quiet && tab?.input instanceof vscode.TabInputWebview;
  await vscode.commands.executeCommand('vscode.openWith', uri, VIEW, { viewColumn: talking ? vscode.ViewColumn.Beside : vscode.ViewColumn.Active, preserveFocus: quiet, preview: false });
}
