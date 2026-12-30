import * as vscode from 'vscode';
import { END, isBoard } from './note.js';

/* A link in a conversation opens a file as text, whatever editor is there for it. For a board that is its source, and nothing is drawn. So it becomes the board;
   the text stays when it takes the place of the board, because then he asked for it, and when his settings say that boards are text. */

export function showBoards(view: string, open: (uri: vscode.Uri, column: vscode.ViewColumn) => Thenable<void>): vscode.Disposable {
  const left = new Map<string, number>(), turned = new Map<string, number[]>(), later = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const text = (t: vscode.Tab) => (t.input instanceof vscode.TabInputText && t.input.uri.scheme === 'file' && isBoard(t.input.uri.path) ? t.input.uri : undefined);
  const wantsText = (): boolean => { const l = vscode.workspace.getConfiguration('workbench').get<Record<string, string>>('editorAssociations', {}); return Object.entries(l).some(([k, v]) => k.endsWith(END) && v === 'default'); };
  const turn = async (tab: vscode.Tab, uri: vscode.Uri): Promise<void> => {
    const key = uri.toString(), now = Date.now(); await later(200); const before = (turned.get(key) ?? []).filter((t) => now - t < 5000);
    if (Math.abs(now - (left.get(key) ?? 0)) < 300 || before.length > 2 || tab.isDirty || wantsText()) return;   // something that opens it as text again and again has its reasons
    turned.set(key, [...before, now]); const column = tab.group.viewColumn; await open(uri, column);
    const over = vscode.window.tabGroups.all.filter((g) => g.viewColumn === column).flatMap((g) => g.tabs).filter((t) => text(t)?.toString() === key && !t.isDirty); if (over.length) await vscode.window.tabGroups.close(over, true);
  };
  return vscode.window.tabGroups.onDidChangeTabs((e) => {
    for (const t of e.closed) if (t.input instanceof vscode.TabInputCustom && t.input.viewType === view) left.set(t.input.uri.toString(), Date.now());
    for (const t of e.opened) { const uri = text(t); if (uri) turn(t, uri).catch(() => undefined); }
  });
}
