<!-- markdownlint-disable MD013 -->

# 审计报告（2026-12-08 · R4 · 首轮全仓）

范围：`services/ core/ views/ content/ utils/ components/ entrypoints/` 共 93 个源文件；
方法为只读静态检查 + 现有门禁 + 覆盖率报告，不改代码。

## 一、结论摘要

- 代码卫生好：无 TODO/FIXME、无 `any`、无 `@ts-ignore`、无空 catch。
- 依赖方向和注释规范检查通过。
- 主要问题集中在两处：超大单文件组件；覆盖率分布不均且 CI 不跑测试。
- 本轮建议只修测试分支（F14 里的纯逻辑模块），其余进待办。

## 二、七维结论

### 1. 文档与代码一致性

README 描述的功能与代码一致；R1 已补 Cookie/UA 同步的行为说明。
`docs/SITE-SYNC.md` 与当前实现一致。

### 2. 文档缺漏

无架构说明、无贡献指南。README 405 行，含大量历史版本记录，新人定位模块要翻很久。

### 3. 架构

- `services/`、`core/` 分层清楚，`lint:deps` 通过。
- 9 个文件超过 900 行，视图层最重：`SettingsView.vue` 4424 行、
  `CredentialsView.vue` 2895 行、`SiteManageView.vue` 2803 行、
  `AgentAssistantView.vue` 2713 行、`UserView.vue` 1931 行、
  `SiteDataView.vue` 1763 行、`TotpView.vue` 1803 行、
  `DownloadsView.vue` 1366 行，`content/captcha-auto-fill.ts` 1821 行。
  单个 SFC 同时承载模板、状态、接口调用和数百行样式，改动回归面大。

### 4. 代码写法

- 未发现 `any`、`@ts-ignore`、空 `catch {}`、TODO 残留。
- 仅 1 处 `console.log`，在 `content/captcha-auto-fill.ts:62` 的调试函数里。
- JSON 解包逻辑（数组 / `data` / `items`）在多个 service 各写一份。

### 5. 测试覆盖

`npm run test:coverage`：语句 54.06%、分支 68.02%、函数 50.79%。

零覆盖模块：`services/site-stat.ts`、`services/site-icon.ts`、
`utils/export-image.ts`、`utils/file.ts`、`utils/ui.ts`。
其中 `site-stat.ts` 是纯逻辑包装，补测成本最低、收益直接。

### 6. 测试严谨性

263 个用例全绿；服务层测试以 mock 为主，没有真实浏览器端到端。
`site-stat.ts` 的解析分支（数组 / `data` / `items`、图标字符串与对象）完全没有用例。

### 7. 工程规范

- `lint`、`lint:deps`、`lint:comments`、`tsc`、`build` 均可跑通。
- CI 有两个工作流：`release.yml` 只做 `npm ci` + `build` + 打包，
  `publish-edge.yml` 也未跑测试与 lint。回归不会被 CI 拦住。
- 覆盖率无阈值约定。

## 三、问题清单

| 编号 | 维度 | 严重程度 | 位置 | 问题 | 影响 | 验证方式 |
| --- | --- | --- | --- | --- | --- | --- |
| F13 | 架构 | 中 | 9 个 >900 行文件，见上 | 超大 SFC/脚本，职责混杂 | 改动回归面大，评审困难 | 行数统计 |
| F14 | 测试覆盖 | 中 | `services/site-stat.ts` 等 5 个零覆盖模块 | 核心解析逻辑无测试，总覆盖率 54.06% | 解析分支改动无保护 | `test:coverage` |
| F15 | 工程规范 | 中 | `.github/workflows/release.yml`、`publish-edge.yml` | CI 不跑 test/lint | 回归可随发布进包 | 查看工作流 |
| F16 | 代码写法 | 低 | `content/captcha-auto-fill.ts:62` | 保留 `console.log` 调试输出 | 控制台噪声 | 全文检索 |
| F17 | 文档缺漏 | 低 | 仓库根 | 无架构说明与贡献指南 | 上手成本高 | 目录检查 |
| F18 | 代码写法 | 低 | 多个 service | JSON 解包逻辑重复 | 行为漂移风险 | 检索 `asArray` 类函数 |

## 四、本轮分流

只走**测试分支**，修 F14 中的 `services/site-stat.ts`：
补 `tests/site-stat.test.ts`，覆盖数组/`data`/`items` 三种解包、过滤无域名项、
请求失败回退、刷新消息回退、图标四种返回形态。

非目标：F13 拆分大文件、F15 改 CI、F16–F18，全部留待后续轮次。

## 五、验收

- `npx vitest run tests/site-stat.test.ts` 全绿
- `npm run test:coverage` 中 `site-stat.ts` 覆盖率从 0 提升
- `npm test`、`npm run lint`、`npx tsc --noEmit` 通过
