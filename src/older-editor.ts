import * as path from 'node:path';
import * as vscode from 'vscode';
import { convert, OLDER } from './older.js';

/** A board from before it was one note: says so, and makes one note of it when he wants that. */
export class OldBoard implements vscode.CustomReadonlyEditorProvider {
  constructor(private readonly show: (note: vscode.Uri) => Thenable<void>) {}

  openCustomDocument(uri: vscode.Uri): vscode.CustomDocument { return { uri, dispose: () => undefined }; }

  resolveCustomEditor({ uri }: vscode.CustomDocument, panel: vscode.WebviewPanel): void {
    panel.webview.options = { enableScripts: true, localResourceRoots: [] };
    panel.webview.html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><style>
body{height:100vh;margin:0;display:grid;place-content:center;justify-items:start;gap:14px;font:var(--vscode-font-size)/1.6 var(--vscode-font-family)}p{margin:0;max-width:52ch}button{font:inherit;padding:5px 14px;border:0;border-radius:2px;color:var(--vscode-button-foreground);background:var(--vscode-button-background);cursor:pointer}button:hover{background:var(--vscode-button-hoverBackground)}button:disabled{opacity:.5}</style></head>
<body><p>${OLDER.text}</p><button>${OLDER.button}</button><script>const v=acquireVsCodeApi(),b=document.querySelector('button');b.onclick=()=>{b.disabled=true;v.postMessage(1)};addEventListener('message',()=>{b.disabled=false})</script></body></html>`;
    panel.webview.onDidReceiveMessage(async () => {
      try {
        const { note, old } = await convert(uri.fsPath); await this.show(vscode.Uri.file(note)); panel.dispose();
        try { for (const p of old) await vscode.workspace.fs.delete(vscode.Uri.file(p), { recursive: true, useTrash: true }); } catch { void vscode.window.showWarningMessage(`There is no trash to move the old files to, so they are still there: ${old[0]}`); }   // over a remote connection, for example
      } catch (e) { void vscode.window.showErrorMessage(`Revelio: ${path.basename(uri.fsPath)} could not be converted. ${e instanceof Error ? e.message : String(e)}`); void panel.webview.postMessage(0); }
    });
  }
}
