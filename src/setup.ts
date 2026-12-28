import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { replaceFile } from './folder.js';

/** Where each agent looks for project skills: Claude Code, and Codex. Both read the same text. */
export const SKILL_FILES = ['.claude/skills/revelio/SKILL.md', '.agents/skills/revelio/SKILL.md'];

export async function skillState(root: string, skill: string): Promise<{ absent: string[]; differs: string[] }> {
  const absent: string[] = [], differs: string[] = [];
  for (const f of SKILL_FILES) {
    const has = await fs.readFile(path.join(root, f), 'utf8').catch(() => null);
    if (has === null) absent.push(f); else if (has !== skill) differs.push(f);
  }
  return { absent, differs };
}

export async function writeSkill(root: string, files: string[], skill: string): Promise<void> {
  for (const f of files) { const p = path.join(root, f); await fs.mkdir(path.dirname(p), { recursive: true }); await replaceFile(p, skill); }
}
