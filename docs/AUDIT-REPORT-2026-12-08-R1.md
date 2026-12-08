<!-- markdownlint-disable MD013 MD022 MD032 MD060 -->
# 站点同步子系统审计报告（R1）

- 日期：2026-12-08
- 审计范围：Cookie/UA 同步链路与站点管理写入路径（`services/cookie-sync.ts`、`services/site-manage.ts`、`entrypoints/background.ts`、`views/SettingsView.vue`、`views/SiteManageView.vue`、`tests/cookie-diff-sync.test.ts`、`README.md` 相关段落）
- 审计方式：只读审计，不改代码
- 说明：本轮是「定向审计」，不是全仓库体检。全仓 98 个源码文件、40,451 行，七维全量检查拆到后续轮次。

## 一、现状描述

- 项目规模：源码 98 个 `.ts/.vue` 文件、40,451 行；测试 55 个文件、253 个用例（`npm test` 全绿，2026-12-08 10:53）。
- 目录结构：`services` 33、`core` 26、`views` 12、`content` 7、`utils` 6、`components` 5、`entrypoints` 4、`types` 3。
- 文档：仅 `README.md` 与 `docs/PRIVACY_POLICY.md`。
- 版本管理：工作区有 6 个文件未提交（上一轮 Cookie 同步修复），部署目录 `C:\CommonTools\Edge\Ext\MoviePilot-Tools-v1.3.4` 已是该未提交版本。
- 本轮审计对象的关键实现：`syncCookieUa()` 遍历站点，跳过禁用/不自动更新/API/无浏览器 Cookie 的站点，差异判定用 `hasCookieDiff`/`hasUADiff`，写入走 `syncSiteToServer()` → 优先 `POST /api/v1/site/cookie/{id}/set`，404/405 回退整对象 PUT。

## 二、问题清单

| 编号 | 维度 | 位置 | 问题 | 严重程度 | 影响范围 |
|---|---|---|---|---|---|
| F1 | 文档一致性 | `README.md` 第 1 节「站点管理与 Cookie/UA 同步」 | 仍描述为"双向覆盖"，未说明新版同步改走 Cookie 专用接口、整对象 PUT 仅作回退、跳过禁用/不自动更新站点、浏览器无登录态时不清空服务器 Cookie | 中 | 使用者按文档理解行为会误判；排查同步失败时缺少依据 |
| F2 | 文档缺漏 | `docs/` | 没有站点同步链路的错误语义说明（失败明细如何呈现、`站点已存在` 的成因与处理） | 低 | 后续维护与排障 |
| F3 | 架构优化点 | `services/site-manage.ts`：`collectSiteCookies()` 与 `sessionForConfigured()` | 两套 Cookie 采集口径：列表页合并「站点域名 + 站点地址主机 + 适配域名（含适配站点 URL 主机）」，同步侧只读「站点域名 + 站点地址主机」。多数站点两者等价（`siteKeyOf` 会去掉 www、适配域名通常等于站点域名），只有"适配站点 URL 主机既不同于站点域名也不同于站点地址主机"时才会出现列表有登录态、同步采集不到，进而每次同步覆盖掉登录项、差异清不掉 | 低 | 站点同步正确性；属于边缘情况，但会造成"永远待更新" |
| F4 | 代码写法 | `services/cookie-sync.ts`、`views/SettingsView.vue`、`views/SiteManageView.vue` | 站点标签表达式 `name \|\| domain \|\| String(id ?? '')` 重复 3 处 | 低 | 可读性、后续维护 |
| F5 | 代码写法 | `services/cookie-sync.ts` `syncCookieUa()` | `skipped` 把"无 domain / 禁用 / 不自动更新 / API / 无 Cookie / 无差异"混为一个计数，日志无法定位跳过原因 | 低 | 排障效率 |
| F6 | 代码写法 | `services/cookie-sync.ts` `runDailyCookieUaIfNeeded()` | 同步全部失败时仍调用 `markDailyCookieUaUpdated()`，当天不再重试；服务器临时不可用会整天不更新 | 低 | 自动同步时效 |
| F7 | 测试覆盖率 | `services/cookie-sync.ts` | `syncCookieUa()` 编排层无用例：跳过禁用/不自动更新/API/无 Cookie、成功计数、失败聚合均未覆盖 | 中 | 本轮新增的 skip 分支无回归保护 |
| F8 | 测试覆盖率 | `services/cookie-sync.ts` | `runDailyCookieUaIfNeeded()` 的开关与日切分支无用例 | 低 | 同上 |
| F9 | 测试严谨性 | `tests/cookie-diff-sync.test.ts` | `collectSiteCookies` 用例只验证合并顺序，未覆盖同名冲突（URL 主机优先）与 `chrome.cookies` 不可用返回空 | 低 | 边界行为无保护 |
| F10 | 测试严谨性 | `tests/cookie-diff-sync.test.ts` | 未断言 Cookie 专用接口同时提交 `ua` | 低 | UA 回写行为无保护 |
| F11 | 工程规范 | git 工作区 | 已部署的修复未提交，部署态与仓库无对应提交，无法按提交回滚 | 中 | 版本管理 |
| F12 | 工程规范 | `vitest.config.ts` | 未配置覆盖率工具，拿不到可信覆盖率数字 | 低 | 质量度量 |

## 三、改进建议

### F1 文档同步（优先级 P1，需串行，因涉及 README 单文件）
- 做法：改写 README 第 1 节「双向覆盖」「自动任务」两条，补一句"同步优先调用站点 Cookie 专用接口，老版本服务端自动回退整对象更新；禁用与不自动更新的站点不参与自动同步；浏览器无登录态时不清空服务器 Cookie"。
- `affected_files`：`README.md`
- 验证：逐条对照 `services/cookie-sync.ts` 的分支与 `services/site-manage.ts::syncSiteToServer`。

### F2 补同步排障文档（P2，可与 F1 并行但同文件需串行）
- 做法：新增 `docs/SITE-SYNC.md`，写清同步流程、失败信息含义（含"xx 站点已存在"的成因与处理）、日志位置。
- `affected_files`：`docs/SITE-SYNC.md`（新增）
- 验证：按文档复现一次失败场景，能对应到日志与页面提示。

### F3 统一 Cookie 采集口径（P2，需串行，涉及 `site-manage.ts` 与调用方）
- 做法：给 `collectSiteCookies` 增加可选 `extraHosts: string[]`；`buildSiteRows` 已算出适配域名主机，可将其传入并缓存在行数据；`syncCookieUa` 通过支持的适配目录为每个站点算出同样的主机集合后再采集。或者反向：让 `sessionForConfigured` 复用 `collectSiteCookies` 的采集结果，二者取其一作为唯一口径。
- `affected_files`：`services/site-manage.ts`、`services/cookie-sync.ts`、`tests/cookie-diff-sync.test.ts`
- 验证：新增单测——仅适配域名主机存在 auth Cookie 时，列表判定与同步采集结果一致；对真实服务端跑一次同步后 `待更新` 归零。

### F4 提取站点标签函数（P2，可并行，仅 `services` 与两个 `views` 文件）
- 做法：在 `utils/format.ts` 或 `services/site-manage.ts` 增加 `siteLabel(site)`，替换 3 处重复表达式。
- `affected_files`：`services/site-manage.ts`、`services/cookie-sync.ts`、`views/SettingsView.vue`、`views/SiteManageView.vue`
- 验证：`npm run lint` + `npm test`。

### F5 跳过原因分解（P2，需与 F7 串行，同文件）
- 做法：`CookieUaSyncResult` 增加 `skippedBy: { disabled, updateDisabled, api, noCookie, noDiff, invalid }`，日志按原因输出。
- `affected_files`：`services/cookie-sync.ts`、`entrypoints/background.ts`
- 验证：单测覆盖每种原因计数。

### F6 失败不标记当日已完成（P2，需与 F7 串行，同文件）
- 做法：`runDailyCookieUaIfNeeded` 仅在 `failed.length === 0` 时 `markDailyCookieUaUpdated()`；失败时保留未完成状态，下次唤醒重试（可加最小重试间隔）。
- `affected_files`：`services/cookie-sync.ts`、`entrypoints/background.ts`
- 验证：单测模拟失败返回，断言未写入每日标记。

### F7 补 `syncCookieUa` 编排测试（P1，本轮执行，需与 F5/F6 串行）
- 做法：新增 `tests/cookie-sync-orchestration.test.ts`，mock `core/http`、`core/store-repository`、`core/private-vault` 与 `chrome.cookies`，覆盖：禁用跳过、不自动更新跳过、API 跳过、无浏览器 Cookie 跳过且不发请求、有差异走 Cookie 专用接口、服务端 `success:false` 计入失败明细。
- `affected_files`：`tests/cookie-sync-orchestration.test.ts`（新增）
- 验证：`npm test` 新增用例全绿。

### F8 补日切用例（P2，需与 F7 串行，同测试文件）
- 做法：mock `storageGet`，覆盖未开启、今日已跑、成功写入标记三种分支。
- `affected_files`：`tests/cookie-sync-orchestration.test.ts`
- 验证：`npm test`。

### F9/F10 补齐断言（P2，需与 F7 串行，同测试文件）
- 做法：新增同名冲突用例（URL 主机值优先）、`chrome.cookies` 缺失用例；在 Cookie 接口用例中断言 `ua` 一并提交。
- `affected_files`：`tests/cookie-diff-sync.test.ts`
- 验证：`npm test`。

### F11 提交工作区（P1，本轮执行）
- 做法：把上一轮 6 个文件与本轮测试一起提交，提交信息写明"Cookie/UA 同步绕开域名查重 + 编排测试"。
- `affected_files`：`.git`（无源码改动）
- 验证：`git status` 干净；`git show --stat` 可查。

### F12 覆盖率工具（P2，可并行，仅 `package.json` 与 `vitest.config.ts`）
- 做法：接入 `@vitest/coverage-v8`，设置 `coverage.include` 到 `services/ core/ utils/`，先只报告不设阈值。
- `affected_files`：`package.json`、`vitest.config.ts`
- 验证：`npx vitest run --coverage` 输出报告。

## 四、优先级与并行性

| 优先级 | 编号 | 并行性 | 说明 |
| --- | --- | --- | --- |
| P0 | 无 | — | 本轮未发现高严重度问题 |
| P1 | F11 | 可立即执行 | 仅 git 操作，本轮执行 |
| P1 | F7 | 串行（与 F9/F10 同测试文件） | 本轮执行 |
| P1 | F1 | 串行（README） | 本轮随交付一并更新 |
| P2 | F3 | 串行（`site-manage.ts` 核心采集） | 下一轮候选，非本轮 |
| P2 | F2/F4/F5/F6/F8/F12 | 见各条 | 后续轮次 |

## 五、本轮结论

- 本轮执行：F7（编排测试）、F9/F10（补齐断言）、F1（README 行为说明）、F11（提交）。
- F3、F6 等 P2 项留给下一轮；F3 是"边缘场景才触发"的口径漂移，不作为本轮阻塞项。
- 全仓七维审计尚未执行，`pending`。
