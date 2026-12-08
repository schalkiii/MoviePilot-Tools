<!-- markdownlint-disable MD013 -->

# 复审报告（2026-12-08 · R5）

范围：R4 首轮全仓审计的 6 项（F13–F18）去向核对，加上本轮修复的门禁复核。

## 一、R4 逐项去向

| 编号 | 级别 | 状态 | 证据 |
| --- | --- | --- | --- |
| F13 | 中 | 仍开 | 9 个 >900 行文件未拆；`SettingsView.vue` 仍 4424 行 |
| F14 | 中 | 部分关闭 | `services/site-stat.ts` 覆盖率 0% → 97.4%，整体 54.06% → 54.6%；`site-icon.ts`、`export-image.ts`、`file.ts`、`ui.ts` 仍 0% |
| F15 | 中 | 仍开 | CI 仍只 build/package，不跑 test/lint |
| F16 | 低 | 仍开 | `content/captcha-auto-fill.ts:62` 仍有 `console.log` |
| F17 | 低 | 仍开 | 仍无架构说明与贡献指南 |
| F18 | 低 | 仍开 | 各 service 仍各自实现 JSON 解包 |

本轮关闭：F14 的站点数据服务部分。
本轮无新发现。

## 二、本轮证据

- 新增 `tests/site-stat.test.ts`：13 个用例，覆盖三种解包形态、无域名过滤、请求失败回退、刷新消息回退、图标四种返回。
- `npx vitest run tests/site-stat.test.ts`：13 通过。
- `npx vitest run --coverage`：`site-stat.ts` 语句 97.4%、分支 93.87%、函数 100%；整体语句 54.6%、分支 68.71%、函数 51.22%。
- `npm test`：57 个文件、276 个用例全过。
- `npm run lint`：零 error/warning。
- `npx tsc --noEmit`：通过。
- `npm run build`：成功；`.output/chrome-mv3` 与部署目录逐文件 SHA256 一致（20/20），测试改动不影响产物。
- 提交：`87301fe test: 补站点数据服务解析用例`（含 R4 审计报告）。

## 三、下一轮排序

1. **F15 CI 门禁**：在 `release.yml` 的安装依赖后加 lint/tsc/test，影响大、改动小；验证要等一次发布流程或手动触发。
2. **F16 + F17**：调试日志加开关；补 `docs/ARCHITECTURE.md`，两项都便宜。
3. **F18**：抽公共解包函数，涉及多个 service，串行改。
4. **F13**：拆分超大 SFC，工作量最大，单独排轮次，从 `SettingsView.vue` 开始。

## 四、判定

仍有可修项，项目未收工。本轮按用户“继续下一轮”的预算只做一轮，
`status=budget_exhausted`；下一轮任务已建好（F15 CI 门禁）。
