# Aperio

agent 在上面讲课的黑板。一块黑板是一个文件夹：`<名字>.aperio` 是标题和主线，旁边每个 `.md` 是一个 element（一张图和它的话）。不联网。

![在 VS Code 里讲 RoPE](assets/screenshot.png)

## 用

1. 打包：`npm install && npm run package`，得到 `aperio-0.1.0.vsix`
2. VS Code → Extensions → 右上角 `…` → Install from VSIX… → 选它
3. 打开一个文件夹，运行命令 `Aperio: Set Up This Folder for Agents`（只需一次）
4. 在 Claude Code 或 Codex 里直接说想弄懂什么

| 操作 | |
|---|---|
| 平移 / 缩放 | 双指滑动 / 捏合，或按住空格拖 |
| 移动 element | 拖标题或图的空白处 |
| 复制地址 | 点标题旁的 `@…md`；选中几块后 ⌘C |
| 改文字 | 双击文字，点别处保存，Esc 放弃 |
| 看全貌 | ⇧1，或点右下角的百分比 |
| 删除 | 选中后按 Delete，进废纸篓 |

## 装 skill

老师的规则是一个标准的 agent skill：一个叫 `aperio` 的文件夹，里面一个 `SKILL.md`。上面第 3 步的命令会把它放进当前文件夹，只对这个文件夹有效。想在所有文件夹里都能用，在这个 repo 里运行：

```bash
# Claude Code
mkdir -p ~/.claude/skills/aperio && cp assets/SKILL.md ~/.claude/skills/aperio/
# Codex
mkdir -p ~/.agents/skills/aperio && cp assets/SKILL.md ~/.agents/skills/aperio/
```

装好后输入 `/skills`，看得到 `aperio` 就行。官方说明：[Claude Code](https://code.claude.com/docs/en/skills)，[Codex](https://learn.chatgpt.com/docs/build-skills)。

## 改代码

`src/` 是 extension，`web/` 是黑板，`assets/SKILL.md` 是老师的规则。

`test/e2e.cjs` 在真的 VS Code（code-server）里从头走一遍，需要 `npm i code-server playwright`。
