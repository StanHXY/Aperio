import { unwatchFile, watch, watchFile, type FSWatcher, type Stats } from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { BoardFolder, isBoard, replaceFile, type Place } from './folder.js';
import { short } from './home.js';

type FromBoard =
  | { type: 'ready' }
  | { type: 'seen'; seen: Record<string, unknown> }
  | { type: 'faults'; all: Record<string, string[]> }
  | { type: 'move'; id: string; at: Place | null }
  | { type: 'edit'; ask: number; id: string; base: string; text: string }
  | { type: 'remove'; ids: string[] }
  | { type: 'look'; id: string; png: string; place?: string }
  | { type: 'copy'; text: string };

export class BoardEditor implements vscode.CustomTextEditorProvider {
  private page: Promise<string> | undefined;
  constructor(private readonly context: vscode.ExtensionContext, private readonly log: vscode.LogOutputChannel) {}

  private html(): Promise<string> {
    this.page ??= Promise.resolve(vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'board.html'))).then((b) => new TextDecoder().decode(b));
    return this.page;
  }

  async resolveCustomTextEditor(document: vscode.TextDocument, panel: vscode.WebviewPanel): Promise<void> {
    const folder = new BoardFolder(document.uri.fsPath), own = vscode.workspace.getWorkspaceFolder(document.uri), prefix = own ? vscode.workspace.asRelativePath(folder.dir, false).split(path.sep).join('/') : short(folder.dir);
    const open: vscode.Disposable[] = []; let ready = false, closed = false, first = true, timer: NodeJS.Timeout | undefined, reading = false, again = false;
    const complain = (e: unknown) => { this.log.error(e as Error); if (!closed) void vscode.window.showErrorMessage(`Revelio: ${e instanceof Error ? e.message : String(e)}`); };

    const sync = async (): Promise<void> => {
      if (!ready || closed) return; if (reading) { again = true; return; } reading = true;
      try {
        do {
          again = false; const s = await folder.read(); if (closed) return;
          await panel.webview.postMessage({ type: 'sync', id: document.uri.toString(), prefix, src: document.isDirty ? document.getText() : s.src, files: s.files, places: s.places, unseen: s.unseen, live: !first || Date.now() - s.newest < 20_000 });
          first = false;
        } while (again);
      } catch (e) { complain(e); } finally { reading = false; }
    };
    const soon = () => { clearTimeout(timer); timer = setTimeout(() => void sync(), 60); };

    // The board watches its own folder: the workspace watcher can miss files in a folder that was itself just made.
    // Such a watcher stays with the folder it was given, so when that one is deleted and made anew, it moves over to the new one.
    let watcher: FSWatcher | undefined;
    const arm = () => {
      watcher?.close(); watcher = undefined;
      try { const w = watcher = watch(folder.dir, (_, name) => { if (!name || name.endsWith('.md') || isBoard(name)) soon(); }); w.on('error', (e) => { this.log.warn(String(e)); w.close(); }); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
    };
    const replaced = (now: Stats, was: Stats) => { if (now.ino !== was.ino) { arm(); soon(); } };
    arm(); watchFile(folder.dir, { interval: 700 }, replaced);
    open.push(new vscode.Disposable(() => { watcher?.close(); unwatchFile(folder.dir, replaced); }),
      vscode.workspace.onDidChangeTextDocument((e) => { if (e.document === document && e.contentChanges.length) soon(); }),
      panel.onDidChangeViewState(() => { if (panel.active) void panel.webview.postMessage({ type: 'say' }); }));
    panel.onDidDispose(() => { closed = true; clearTimeout(timer); open.forEach((d) => d.dispose()); });

    let seen = Promise.resolve();
    open.push(panel.webview.onDidReceiveMessage(async (m: FromBoard) => {
      try {
        switch (m.type) {
          case 'ready': ready = true; await sync(); break;
          case 'seen': if (panel.visible) seen = seen.then(() => this.writeSeen(folder, prefix, document, m.seen)).catch((e) => this.log.warn(String(e))); break;
          case 'faults': await folder.saveFaults(m.all); break;
          case 'move': await folder.move(m.id, m.at); break;
          case 'edit': await panel.webview.postMessage({ type: 'edited', ask: m.ask, result: await folder.editWords(m.id, m.base, m.text).catch((e: Error) => ({ ok: false, text: m.base, note: e.message })) }); break;
          case 'remove': await this.remove(folder, m.ids); break;
          case 'look': await folder.saveLook(m.id, m.png, m.place); break;
          case 'copy': await vscode.env.clipboard.writeText(m.text); break;
        }
      } catch (e) { complain(e); }
    }));

    panel.webview.options = { enableScripts: true, localResourceRoots: [] };
    panel.webview.html = await this.html();
  }

  /** What the agent reads before it speaks: which board is open, where the person is, what they selected and touched. */
  private async writeSeen(folder: BoardFolder, prefix: string, document: vscode.TextDocument, seen: Record<string, unknown>): Promise<void> {
    const home = prefix.includes('/') ? path.dirname(folder.dir) : folder.dir;   // never above the workspace
    await replaceFile(path.join(home, '.seen.json'), JSON.stringify({ board: `${prefix}/${path.basename(document.uri.fsPath)}`, at: new Date().toISOString(), ...seen }, null, 1) + '\n');
  }

  private async remove(folder: BoardFolder, ids: string[]): Promise<void> {
    const files = ids.map((id) => vscode.Uri.file(folder.elementFile(id))), yes = 'Move to Trash';
    const names = files.map((f) => path.basename(f.fsPath)).join(', ');
    if (await vscode.window.showWarningMessage(files.length === 1 ? `Delete ${names}?` : `Delete ${files.length} elements?`, { modal: true, detail: files.length === 1 ? undefined : names }, yes) !== yes) return;
    for (const f of files) await vscode.workspace.fs.delete(f, { useTrash: true });
  }
}
