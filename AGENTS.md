# AGENTS.md

## 项目定位

MoviePilot Tools 2.0：连接自建 MoviePilot 的 Chrome Manifest V3 浏览器扩展。
提供站点与 Cookie/UA 同步、下载、TOTP、加密凭据、验证码识别、插件嵌入和备份恢复。

## 启动与门禁

```powershell
npm ci
npm run dev
npm run build
npx tsc --noEmit
npm run lint
npm run lint:deps
npm test
```

提交前至少跑 `npx tsc --noEmit`、`npm run lint`、`npm test`；改界面或构建配置再跑
`npm run build`。覆盖率用 `npm run test:coverage`。

## 技术栈

WXT 0.19、Vue 3、Element Plus、TypeScript、Vitest（node 环境）。构建产物在
`.output/chrome-mv3`，由 WXT 生成。

## 目录

- `entrypoints/background.ts`：Service Worker，消息路由、定时任务、更新检查。
- `content/`：注入页面的脚本，凭据/验证码填充、PT 悬浮窗、页面桥接。
- `views/`、`components/`：弹窗界面，`AppShell.vue` 管导航和外壳。
- `services/`：站点、Cookie 同步、下载、备份、TOTP、凭据等业务逻辑。
- `core/`：存储、加密仓、HTTP、消息总线、主题等基础设施。
- `tests/`：Vitest 测试，按模块命名。
- 依赖方向：`views/content -> services -> core -> utils`，不要反向引用。

## 约定

- 凭据、Token、TOTP Secret 只走 `core/private-vault.ts` / `core/local-vault.ts`；
  不写日志、不进导出包、不在网页 `sessionStorage` 落明文。
- 内容脚本通过后台消息取凭据；多账号候选只允许带用户名、备注、域名，密码在用户
  选中后按用户名单独获取。
- 界面文案用中文；注释和命名沿用所在文件现有风格。
- 不提交 `node_modules/`、`.output/`、`coverage/` 等生成物。
- 主开发分支是 `V2`。`fork` 是可写远端，`origin` 是上游仓库，默认不要直接推。
- 本机部署目录和重载步骤见 `docs/ARCHITECTURE.md`；覆盖前先备份。

## 当前状态（2026-12-13）

版本 `2.3.3`。同步进度与日志页已完成：站点页「更新 / 更新UA / 覆盖」和设置页「立即同步」都会自动打开日志弹窗，显示百分比进度条、逐站结果与最近 10 次历史。
`2.3.2` 已推送到 `fork/V2`，`v2.3.2` 尚未打标签或推送；`2.3.3` 待验证后提交。
`pr/*` 五个分支对应上游 PR #11–#15，仍在 OPEN，合并或关闭前不要删除。
