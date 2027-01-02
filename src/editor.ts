import * as path from 'node:path';
import * as vscode from 'vscode';
import { short } from './home.js';
import { BoardHost, tasteOf, type FromBoard, type Taste } from './host.js';
import { watchDisk } from './watch.js';

/** A board in a tab of VS Code. It is a view of the note on disk, where the agent writes: VS Code holds no copy of its own, which could be older than the note, and whose undo would take back what the agent did. */
export class BoardEditor implements vscode.CustomReadonlyEditorProvider {
  private page: Promise<string> | undefined;
  constructor(private readonly context: vscode.ExtensionContext, private readonly log: vscode.LogOutputChannel) {}

  private html(): Promise<string> {
    this.page ??= Promise.resolve(vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'board.html'))).then((b) => new TextDecoder().decode(b));
    return this.page;
  }

  openCustomDocument(uri: vscode.Uri): vscode.CustomDocument { return { uri, dispose: () => undefined }; }

  async resolveCustomEditor({ uri }: vscode.CustomDocument, panel: vscode.WebviewPanel): Promise<void> {
    const file = uri.fsPath, own = vscode.workspace.getWorkspaceFolder(uri); let closed = false;
    const fail = (e: unknown) => { this.log.error(e as Error); if (!closed) void vscode.window.showErrorMessage(`Revelio: ${e instanceof Error ? e.message : String(e)}`); };
    const taste = (): Taste => { const c = vscode.workspace.getConfiguration('revelio'); return tasteOf({ selection: c.get('selection'), words: c.get('words') }); };
    const host = new BoardHost(file, {
      id: uri.toString(), path: own ? vscode.workspace.asRelativePath(uri, false).split(path.sep).join('/') : short(file),
      post: (m) => panel.webview.postMessage(m), shown: () => panel.visible, copy: (text) => vscode.env.clipboard.writeText(text),
      taste, keepTaste: async (now) => { const was = taste(); for (const k of Object.keys(now) as (keyof Taste)[]) if (now[k] !== was[k]) await vscode.workspace.getConfiguration('revelio').update(k, now[k], vscode.ConfigurationTarget.Global); }, note: (e) => this.log.warn(String(e)), complain: fail,
      agent: true, watch: (changed) => watchDisk(file, changed, (e) => this.log.warn(String(e))),
      ask: async (question, detail, yes) => await vscode.window.showWarningMessage(question, { modal: true, detail }, yes) === yes,
      done: (what, undo) => { const back = 'Undo'; void vscode.window.showInformationMessage(what, back).then((x) => (x === back ? undo() : undefined)).then(undefined, fail); },
    });
    const open = [panel.webview.onDidReceiveMessage((m: FromBoard) => host.take(m)), panel.onDidChangeViewState(() => { if (panel.active) host.say(); })];
    panel.onDidDispose(() => { closed = true; host.dispose(); open.forEach((d) => d.dispose()); });
    panel.webview.options = { enableScripts: true, localResourceRoots: [] };
    panel.webview.html = await this.html();
  }
}
