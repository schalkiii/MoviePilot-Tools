# 审计复审报告 R6（2026-12-08）

对应 R4 发现（F13–F18）。本轮次范围：R8–R13 六轮修复 + 本轮复审。

## 结论

| 项 | 状态 | 证据 |
| --- | --- | --- |
| F13 大文件拆分 | **部分关闭**：样式已全部外置；模板/脚本拆分转待办（需视觉回归） | 8 个视图 `<style scoped>` 移入 `styles/views/*.css`；拆分前后 popup CSS 归一化后逐字符一致 |
| F14 覆盖率与零覆盖模块 | **关闭**（纯逻辑部分） | 语句 54.06% → 57.49%；`file`/`ui` 语句 100%，`site-icon` 51.5%，`export-image` 文件名逻辑有测试 |
| F15 CI 不跑测试 | 关闭 | `release.yml` 在 `npm ci` 后执行 lint、`tsc --noEmit`、`npm test` |
| F16 遗留 `console.log` | 关闭 | `content/captcha-auto-fill.ts` 改为 `DEBUG=false` 开关，走 `console.debug` |
| F17 缺架构文档 | 关闭 | 新增 `docs/ARCHITECTURE.md` |
| F18 数组解包重复 | 关闭 | 新增 `utils/api-array.ts`，三处调用统一，6 条用例 |

## R8–R13 明细

1. R8 `331735e`：发布流程加静态检查与测试，顺序为 install → lint/tsc/test → build → zip/crx。
2. R9 `eaebee9`：验证码自动填充日志默认静默。
3. R10 `625da00`：补运行时分区、数据与凭据、同步链路、构建发布、测试与扩展点说明。
4. R11 `9d411e6`：`asArray` 统一列表响应解包，站点、下载、统计三处复用。
5. R12 `35a0eaa`、`48dc2b5`：八个大页面样式外置；用构建产物 CSS 归一化比对证明零行为变化。
6. R13 `6776dca`、`bea92e7`：补图标解析、文件下载、弹窗封装、导出文件名用例，共 22 条。

## 仍开项与去处

### F13 剩余：模板与脚本拆分

现状（行数）：

| 文件 | 行数 |
| --- | --- |
| `views/SettingsView.vue` | 3012 |
| `views/CredentialsView.vue` | 1803 |
| `views/SiteManageView.vue` | 1492 |
| `views/AgentAssistantView.vue` | 1396 |

不继续拆的理由：模板和脚本与组件状态、Element Plus 弹窗、Pinia store 强耦合，自动化测试跑不到真实界面，当前没有截图回归手段；盲拆无法证明零回归，风险高于收益。

验收方式（待办）：

1. 先建立可重复的界面基线（Edge 便携版加载扩展，固定窗口尺寸，逐页截图比对）。
2. 再按功能区抽子组件或组合式函数，每步只动一个区块，构建后做像素级比对。
3. 每步保持 lint、tsc、test 全绿。

### 需要人工确认的一步

扩展需要重新加载才能用上新构建；自动验证只做到构建产物与部署目录 20 个文件哈希一致。

## 本轮门禁

- `npm run lint`：零 error/warning
- `npx tsc --noEmit`：通过
- `npm test`：304 条通过
- `npm run build`：通过
- 部署目录与 `.output/chrome-mv3`：20 个文件 SHA256 一致
