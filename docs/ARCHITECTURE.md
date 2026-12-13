<!-- markdownlint-disable MD013 -->

# 架构说明

面向接手开发的人，讲清扩展分几层、数据从哪来到哪去、改功能该动哪里。
运行方式、构建命令见 `README.md`；站点同步排障见 `docs/SITE-SYNC.md`。

## 运行时分区

- `entrypoints/background.ts`：Service Worker。定时任务（Cookie/UA 同步、
  自动打开站点、备份）、消息路由、扩展更新检查。
- `entrypoints/content.ts` + `content/`：注入页面的脚本。PT 站点悬浮窗、
  登录态读取、登录凭据与验证码自动填充、MP 页面桥接、文件选择器。
- `views/` + `components/`：弹窗界面，Vue 3 + Element Plus。12 个页面，
  由 `components/AppShell.vue` 统一外壳。
- `core/`：与业务无关的基础设施。HTTP 客户端、存储、加密仓库、消息总线、
  主题、类型定义。
- `services/`：业务服务。站点管理、Cookie 同步、下载、订阅、备份、TOTP 等。
- `utils/`：纯函数工具。Cookie 解析、URL、格式化、导出图片。

依赖方向：`views/content -> services -> core -> utils`。`npm run lint:deps`
检查反向引用。

## 数据与凭据

- 公共配置存 `chrome.storage.local`，入口是 `core/storage.ts`；
  读写经过 `core/store-repository.ts`，带缓存与版本迁移。
- 私有数据（MoviePilot 地址、管理员 Token、站点凭据）存加密仓：
  `core/private-vault.ts` + `core/local-vault.ts`。信封格式
  `mpt2-local-vault`，密钥由设备根密钥经 HKDF 派生，AES-256-GCM 加密；
  设备根密钥在 `core/device-root.ts`。
- 所有服务端请求走 `core/http.ts`，自动带 Bearer Token；401/403 由
  `core/auth-session.ts` 统一处理。
- 明文凭据只在内存中短暂存在，不写日志、不进导出包。
- 登录填充按页面来源匹配凭据；同站多条时先按用户名去重，仍有多个可填充
  账号时只向页面下发候选元数据，用户选中后再按用户名获取该条密码。

## 站点 Cookie/UA 同步链路

1. `services/site-manage.ts` 拉服务器站点列表，与适配站点字典
   （`services/site-supporting.ts`）、浏览器会话合并成列表行。
2. 解析单个站点的有效会话用 `resolveEffectiveSiteBrowserCookie()`：依次尝试
   站点地址主机、`www.` 对偶域、用户绑定的自定义备用域名、站点根域；
   都拿不到登录态时，再按适配字典补登录入口域名。
3. 列表页另用 `sessionForConfigured()` 做严格主从匹配，避免把兄弟子域的旧
   Cookie 混进来。
4. 比对 `hasCookieDiff` / `hasUADiff`；无差异、无登录态、禁用、不自动更新、
   API 站点都跳过，跳过原因计入 `skippedDetail`。
5. 有差异调 `syncSiteToServer()`：优先 `POST /api/v1/site/cookie/{id}/set`，
   老版本没有该接口时回退整对象 `PUT`。

后台调度在 `services/cookie-sync.ts`：`syncCookieUa()` 单次同步，
`runDailyCookieUaIfNeeded()` 管每日首次，失败不写当天标记，允许重试。

## 构建与发布

- 构建：`npm run build`，产物在 `.output/chrome-mv3`。
- 打包：`npm run zip`、`npm run pack:crx`；外置资源用 `pack:icons`、
  `pack:ocr`。
- CI：`release.yml` 在构建前跑 lint、`tsc --noEmit`、测试；
  `publish-edge.yml` 只负责把 Release 包提交到 Edge 商店。
- 本机部署目录是 `C:\CommonTools\Edge\Ext\MoviePilot-Tools-v1.3.4`，
  更新后要在 `edge://extensions` 重新加载。
- 覆盖部署目录前，同级建 `.bak-YYYYMMDD-<主题>` 备份；只保留最近一份作回滚点，
  旧备份确认新版本稳定后再清。

## 测试

- `tests/` 下按模块命名，`vitest` node 环境；`chrome.*`、`core/http`、
  存储仓库在用例里 mock。
- `npm test` 跑全量；`npm run test:coverage` 生成 `coverage/`。
  `docs/AUDIT-REPORT-*` 是 2026-12-08 的历史审计记录，只作追溯，不再作为当前覆盖率基线。
- 服务层测试关注解析、回退和边界；界面交互没有自动化覆盖。

## 改功能去哪

- 新增服务端接口：`core/http.ts` 不用动，直接在对应 `services/*.ts` 加函数。
- 新增站点字段：`core/types.ts` 的 `Site`，再改 `site-manage.ts` 的合并逻辑
  和列表页展示。
- 新增页面：`views/` 加组件，在 `components/AppShell.vue` 的导航里注册。
- 新增定时任务：`core/alarms.ts` 注册，`entrypoints/background.ts` 接消息。
- 改样式：优先用主题变量（`styles/`），不要在页面里写死颜色。
