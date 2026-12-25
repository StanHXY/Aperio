import { watch } from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { BoardFolder, replaceFile, type Place } from './folder.js';

type FromBoard =
  | { type: 'ready' }
  | { type: 'seen'; seen: Record<string, unknown> }
  | { type: 'move'; id: string; at: Place }
  | { type: 'edit'; ask: number; id: string; base: string; text: string }
  | { type: 'remove'; ids: string[] }
  | { type: 'copy'; text: string }
  | { type: 'prefer'; beside: boolean };

const BESIDE = 'aperio.wordsBeside';

export class BoardEditor implements vscode.CustomTextEditorProvider {
  private page: Promise<string> | undefined;
  constructor(private readonly context: vscode.ExtensionContext, private readonly log: vscode.LogOutputChannel) {}

  private html(): Promise<string> {
    this.page ??= Promise.resolve(vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'board.html'))).then((b) => new TextDecoder().decode(b));
    return this.page;
  }

  async resolveCustomTextEditor(document: vscode.TextDocument, panel: vscode.WebviewPanel): Promise<void> {
    const folder = new BoardFolder(document.uri.fsPath), prefix = vscode.workspace.asRelativePath(folder.dir, false).split(path.sep).join('/');
    const open: vscode.Disposable[] = []; let ready = false, closed = false, first = true, timer: NodeJS.Timeout | undefined, reading = false, again = false;
    const complain = (e: unknown) => { this.log.error(e as Error); if (!closed) void vscode.window.showErrorMessage(`Aperio: ${e instanceof Error ? e.message : String(e)}`); };

    const sync = async (): Promise<void> => {
      if (!ready || closed) return; if (reading) { again = true; return; } reading = true;
      try {
        do {
          again = false; const s = await folder.read(); if (closed) return;
          await panel.webview.postMessage({ type: 'sync', id: document.uri.toString(), prefix, src: document.getText(), files: s.files, places: s.places, live: !first || Date.now() - s.newest < 20_000 });
          first = false;
        } while (again);
      } catch (e) { complain(e); } finally { reading = false; }
    };
    const soon = () => { clearTimeout(timer); timer = setTimeout(() => void sync(), 60); };

    // The board watches its own folder: the workspace watcher can miss files in a folder that was itself just made.
    const watcher = watch(folder.dir, (_, name) => { if (!name || name.endsWith('.md')) soon(); });
    watcher.on('error', (e) => { this.log.warn(String(e)); watcher.close(); });
    open.push(new vscode.Disposable(() => watcher.close()),
      vscode.workspace.onDidChangeTextDocument((e) => { if (e.document === document && e.contentChanges.length) soon(); }),
      panel.onDidChangeViewState(() => { if (panel.active) void panel.webview.postMessage({ type: 'say' }); }));
    panel.onDidDispose(() => { closed = true; clearTimeout(timer); open.forEach((d) => d.dispose()); });

    let seen = Promise.resolve();
    open.push(panel.webview.onDidReceiveMessage(async (m: FromBoard) => {
      try {
        switch (m.type) {
          case 'ready': ready = true; await panel.webview.postMessage({ type: 'words', beside: this.context.globalState.get<boolean>(BESIDE) }); await sync(); break;
          case 'seen': if (panel.visible) seen = seen.then(() => this.writeSeen(folder, prefix, document, m.seen)).catch((e) => this.log.warn(String(e))); break;
          case 'move': await folder.move(m.id, m.at); break;
          case 'edit': await panel.webview.postMessage({ type: 'edited', ask: m.ask, result: await folder.editWords(m.id, m.base, m.text).catch((e: Error) => ({ ok: false, text: m.base, note: e.message })) }); break;
          case 'remove': await this.remove(folder, m.ids); break;
          case 'copy': await vscode.env.clipboard.writeText(m.text); break;
          case 'prefer': await this.context.globalState.update(BESIDE, m.beside); break;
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
