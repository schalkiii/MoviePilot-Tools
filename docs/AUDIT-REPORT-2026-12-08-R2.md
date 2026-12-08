<!-- markdownlint-disable MD013 MD022 MD032 MD060 -->
# 审计复审报告（2026-12-08 · R2）

范围：R1 报告（`AUDIT-REPORT-2026-12-08-R1.md`）逐项去向核对，加上本轮交付门禁复核。
方法：只读核对代码与文档现状，跑一遍 L1/L2 命令；不改业务代码。

## 一、R1 逐项去向

| 编号 | R1 级别 | 状态 | 证据 |
| --- | --- | --- | --- |
| F1 | 中 | 已关闭 | `README.md` 第 1 节补「专用接口 + 回退」「同步保护」「同步结果记录」三条说明 |
| F2 | 低 | 仍开 | 仍无 `docs/SITE-SYNC.md` 排障文档，留给下一轮 |
| F3 | 低 | 仍开 | `collectSiteCookies` 仍只读 domain+url；已降级为边缘场景口径漂移 |
| F4 | 低 | 仍开 | 标签表达式仍重复 3 处 |
| F5 | 低 | 仍开 | `skipped` 仍不区分原因 |
| F6 | 低 | 仍开 | 每日同步失败仍会标记当天已执行 |
| F7 | 中 | 已关闭 | 新增 `tests/cookie-sync-orchestration.test.ts`：跳过禁用/不自动更新/API/无 Cookie、无 Cookie 不清空服务器、`success:false` 计入失败 |
| F8 | 低 | 仍开 | `runDailyCookieUaIfNeeded` 仍无用例 |
| F9 | 低 | 已关闭 | `cookie-diff-sync.test.ts` 补同名冲突（地址主机覆盖域名查询）与 `chrome.cookies` 缺失两条用例 |
| F10 | 低 | 已关闭 | 同步用例改为断言 `ua` 一并提交 |
| F11 | 中 | 已关闭 | 本轮提交包含 7 个修改文件、2 个新文件 |
| F12 | 低 | 仍开 | 仍未接覆盖率工具，覆盖率数字为 `pending` |

结论：R1 的 5 条（F1、F7、F9、F10、F11）已关闭；剩余 7 条均为低级别、非阻塞，进入 backlog。

## 二、本轮门禁证据

- `npm run lint`（eslint）：无输出，通过
- `npx markdownlint-cli2 docs/AUDIT-REPORT-2026-12-08-R1.md`：通过（修掉一处表格分隔行）
- `npm test`：56 个文件、258 个用例全过（2026-12-08 10:58，4.12s，比 R1 多 5 个用例）
- `npx tsc --noEmit`：通过
- `npm run build`：成功，`.output/chrome-mv3` 20 个文件，总 3.13 MB
- 部署核对：`.output/chrome-mv3` 与 `C:\CommonTools\Edge\Ext\MoviePilot-Tools-v1.3.4` 逐文件 SHA256 完全一致（20/20）
- 覆盖率：未接工具，`pending`，不编造百分比

## 三、下一轮候选（按影响大、风险低排序）

1. F3 统一采集口径：抽出 `cookieHostsForSite()` 供列表与同步共用，补一条「登录 Cookie 只在适配域名主机」的回归用例。
2. F6 + F8：每日同步失败不写「已执行」标记，补开关与日切用例。
3. F5：`skipped` 拆成「禁用 / 不自动更新 / API / 无登录态」四类计数，界面提示更准确。
4. F2：写 `docs/SITE-SYNC.md`，把「待更新清不掉」的排查步骤固化（读站点列表 → 比对浏览器 Cookie → 走专用接口 → 看失败明细）。
5. F12：接入 `@vitest/coverage-v8`，先报告不设阈值。
6. F4：标签表达式抽小函数。

## 四、判定

本轮复审无红灯；但 golden 门禁未全过（覆盖率 `pending`、F2/F3 等未闭环），不宣告项目收工，进入 R2 规划。
