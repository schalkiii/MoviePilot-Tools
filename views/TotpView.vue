<template>
  <div class="totp-manager">
    <div class="toolbar">
      <div class="toolbar-row">
        <el-input
          v-model="searchKeyword"
          placeholder="搜索站点..."
          size="small"
          clearable
          class="search-input"
        >
          <template #prefix>
            <svg viewBox="0 0 24 24" width="14" height="14" class="icon-prefix">
              <path :d="mdiMagnify" />
            </svg>
          </template>
        </el-input>

        <el-dropdown trigger="click" @command="handleSortCommand">
          <el-button class="compact sort-button" size="small" title="排序">
            <svg viewBox="0 0 24 24" width="16" height="16" class="icon-btn-only">
              <path :d="mdiSortVariant" />
            </svg>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="name" :disabled="sortBy === 'name'">按名称排序</el-dropdown-item>
              <el-dropdown-item command="createdAt" :disabled="sortBy === 'createdAt'">按创建时间排序</el-dropdown-item>
              <el-dropdown-item command="updatedAt" :disabled="sortBy === 'updatedAt'">按更新时间排序</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <el-button
          class="compact add-button"
          size="small"
          type="primary"
          :title="currentTab === 'custom' ? '添加自定义站点' : '添加PT站点'"
          @click="openAddDialog"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" class="icon-btn-only">
            <path :d="mdiPlus" />
          </svg>
        </el-button>

        <el-dropdown trigger="click" @command="handleMoreCommand">
          <el-button class="compact more-button" size="small" title="更多操作">
            <svg viewBox="0 0 24 24" width="16" height="16" class="icon-btn-only">
              <path :d="mdiDotsVertical" />
            </svg>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="refresh">
                <div class="dropdown-item-content">
                  <svg viewBox="0 0 24 24" width="14" height="14" class="mr-1"><path :d="mdiRefresh" /></svg>
                  刷新验证码
                </div>
              </el-dropdown-item>
              <el-dropdown-item command="json-export" divided>
                <div class="dropdown-item-content">
                  <svg viewBox="0 0 24 24" width="14" height="14" class="mr-1"><path :d="mdiExportVariant" /></svg>
                  导出本地 JSON
                </div>
              </el-dropdown-item>
              <el-dropdown-item command="json-import">
                <div class="dropdown-item-content">
                  <svg viewBox="0 0 24 24" width="14" height="14" class="mr-1"><path :d="mdiImport" /></svg>
                  导入本地 JSON
                </div>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </div>

    <div class="totp-tabs">
      <div
        class="totp-tab-item"
        :class="{ active: currentTab === 'pt' }"
        @click="currentTab = 'pt'"
      >
        PT站点
      </div>
      <div
        class="totp-tab-item"
        :class="{ active: currentTab === 'custom' }"
        @click="currentTab = 'custom'"
      >
        自定义
      </div>
    </div>

    <div class="totp-grid">
      <div v-if="loading && sites.length === 0" class="totp-loading-cards">
        <div v-for="item in 3" :key="item" class="totp-loading-card">
          <div class="totp-loading-main">
            <div class="totp-loading-avatar totp-loading-shimmer"></div>
            <div class="totp-loading-info">
              <div class="totp-loading-line name totp-loading-shimmer"></div>
              <div class="totp-loading-line domain totp-loading-shimmer"></div>
            </div>
            <div class="totp-loading-actions">
              <div class="totp-loading-action totp-loading-shimmer"></div>
              <div class="totp-loading-action totp-loading-shimmer"></div>
              <div class="totp-loading-action totp-loading-shimmer"></div>
            </div>
          </div>
          <div class="totp-loading-code-row">
            <div class="totp-loading-code totp-loading-shimmer"></div>
            <div class="totp-loading-timer totp-loading-shimmer"></div>
          </div>
        </div>
      </div>

      <div v-else-if="filteredSites.length === 0" class="empty-state">
        <svg viewBox="0 0 24 24" width="48" height="48" class="empty-icon">
          <path :d="mdiShieldKeyOutline" />
        </svg>
        <p class="empty-text">
          {{ searchKeyword ? '无匹配站点' : currentTab === 'pt' ? '暂无 PT 站点' : '暂无自定义站点' }}
        </p>
        <el-button type="primary" size="small" @click="openAddDialog">添加站点</el-button>
      </div>

      <div v-else class="totp-cards">
        <div v-for="site in filteredSites" :key="site.id" class="totp-card">
          <div class="card-main">
            <div
              class="site-avatar"
              :class="{ 'has-icon': !!totpIconOf(site) }"
              :style="totpIconOf(site) ? undefined : { background: avatarBg(site) }"
            >
              <img
                v-if="totpIconOf(site)"
                :src="totpIconOf(site)!"
                class="site-icon-img"
                alt=""
                :data-domain="displayDomain(site)"
                :data-site-id="site.id"
                @error="onIconError"
              />
              <span v-else>{{ avatarChar(site) }}</span>
            </div>
            <div class="site-details">
              <div class="site-name" :title="site.name">{{ site.name }}</div>
              <div
                v-if="displayDomain(site)"
                class="site-domain"
                :class="{ 'link-style': !!siteUrl(site) }"
                :title="displayDomain(site)"
                @click="openSite(site)"
              >
                <svg viewBox="0 0 24 24" width="11" height="11" class="domain-icon">
                  <path :d="mdiOpenInNew" />
                </svg>
                <span class="domain-text">{{ displayDomain(site) }}</span>
              </div>
            </div>
            <div class="card-actions">
              <el-button class="action-btn" size="small" title="复制验证码" @click="copyCode(site)">
                <svg viewBox="0 0 24 24" width="14" height="14"><path :d="mdiContentCopy" /></svg>
              </el-button>
              <el-button
                class="action-btn"
                size="small"
                title="打开站点"
                :disabled="!siteUrl(site)"
                @click="openSite(site)"
              >
                <svg viewBox="0 0 24 24" width="14" height="14"><path :d="mdiOpenInNew" /></svg>
              </el-button>
              <el-dropdown
                trigger="click"
                popper-class="totp-more-dropdown"
                @command="(c: string) => onCardMenu(c, site)"
              >
                <el-button class="action-btn" size="small" title="更多">
                  <svg viewBox="0 0 24 24" width="14" height="14"><path :d="mdiDotsVertical" /></svg>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="edit">
                      <div class="dropdown-item-content">
                        <svg viewBox="0 0 24 24" width="14" height="14" class="mr-1"><path :d="mdiPencil" /></svg>
                        编辑
                      </div>
                    </el-dropdown-item>
                    <el-dropdown-item command="toggle-category">
                      <div class="dropdown-item-content">
                        <svg viewBox="0 0 24 24" width="14" height="14" class="mr-1"><path :d="mdiSwapHorizontal" /></svg>
                        {{ getCategory(site) === 'pt' ? '移到自定义' : '移到PT站点' }}
                      </div>
                    </el-dropdown-item>
                    <el-dropdown-item command="delete" divided class="delete-menu-item">
                      <div class="dropdown-item-content text-danger">
                        <svg viewBox="0 0 24 24" width="14" height="14" class="mr-1"><path :d="mdiDelete" /></svg>
                        删除
                      </div>
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </div>

          <div class="card-code-row">
            <div class="code-wrap">
              <span class="code-label">验证码</span>
              <span
                class="code-value code-value--round"
                :class="{ loading: !codes[site.id], error: codes[site.id] === 'ERROR' }"
                :title="codes[site.id] && codes[site.id] !== 'ERROR' ? codes[site.id] : undefined"
                @click="copyCode(site)"
              >
                {{ formatCode(codes[site.id]) }}
              </span>
            </div>
            <div class="circular-timer" :title="`剩余 ${remainingSec}s`">
              <svg class="timer-svg" viewBox="0 0 36 36">
                <circle class="timer-bg" cx="18" cy="18" r="15.5" />
                <circle
                  class="timer-progress"
                  cx="18"
                  cy="18"
                  r="15.5"
                  :stroke-dasharray="timerDash"
                  stroke-dashoffset="0"
                />
              </svg>
              <span class="timer-text">{{ remainingSec }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑站点' : '添加站点'"
      width="92%"
      class="mp-sub-dialog"
      append-to-body
      :align-center="false"
      :close-on-click-modal="false"
      @closed="resetForm"
    >
      <div class="mp-sub-form">
        <el-form :model="form" label-position="top">
          <el-form-item label="名称">
            <el-input v-model="form.name" size="small" placeholder="可选，不填则使用域名" class="mp-sub-control" />
          </el-form-item>
          <el-form-item label="域名" required>
            <el-input
              v-model="form.domain"
              size="small"
              placeholder="必填，需含 http:// 或 https:// 前缀"
              class="mp-sub-control"
            />
          </el-form-item>
          <el-form-item label="分组">
            <el-radio-group v-model="form.category" class="mp-sub-radio">
              <el-radio value="pt">PT站点</el-radio>
              <el-radio value="custom">自定义</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="密钥" required>
            <el-input
              v-model="form.secret"
              size="small"
              show-password
              placeholder="请输入或扫描二维码获取密钥"
              class="mp-sub-control secret-input"
              @input="onSecretInput"
            >
              <template #append>
                <el-button
                  class="secret-get-btn"
                  :loading="scanningPage"
                  :title="scanningPage ? '正在识别…' : '识别当前页面二维码'"
                  @click="scanFromActiveTab"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" class="secret-append-icon" aria-hidden="true">
                    <path :d="mdiQrcodeScan" />
                  </svg>
                  <span class="secret-get-text">获取</span>
                </el-button>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item label="二维码">
            <div class="qr-upload-row">
              <el-button type="primary" plain size="small" :loading="scanningUpload" @click="uploadQrImage">
                上传二维码
              </el-button>
              <span class="qr-upload-hint">支持识别当前页面二维码，或上传本地二维码图片</span>
            </div>
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <div class="mp-sub-footer">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="saving" :disabled="!canSave" @click="onSave">
            保存
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
// 两步验证页面负责验证码列表、分组、导入和编辑交互。
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import {
  mdiMagnify,
  mdiSortVariant,
  mdiPlus,
  mdiDotsVertical,
  mdiRefresh,
  mdiExportVariant,
  mdiImport,
  mdiQrcodeScan,
  mdiShieldKeyOutline,
  mdiContentCopy,
  mdiOpenInNew,
  mdiPencil,
  mdiDelete,
  mdiSwapHorizontal,
} from '@mdi/js'
import {
  loadSites,
  saveSites,
  codeFor,
  remaining,
  importSitesPayload,
} from '../services/totp'
import {
  parseQrPayload,
  parseQrFromImageSrc,
  extractQrFromActiveTab,
  fetchImageAsDataUrl,
  type QrParseResult,
} from '../services/qr-scan'
import type { TotpSite } from '../core/types'
import { ElMessage, confirmDelete, promptPassword } from '../utils/ui'
import { downloadText } from '../utils/file'
import {
  consumePickedPageFiles,
  requestFilesFromActivePage,
  type PickedPageFile,
} from '../core/page-file-picker'
import { resolveSiteIconsBatch } from '../services/site-icon'
import { faviconFallbackChain } from '../services/favicon-discover'
import { stablePaletteValue } from '../utils/format'
import { encryptLocalJsonWithSavedKey } from '../services/local-json-envelope'
import {
  importCompatibleLocalJson,
  inspectLocalJsonImport,
} from '../services/local-json-import-compat'


 type TabKey = 'pt' | 'custom'
type SortKey = 'name' | 'createdAt' | 'updatedAt'

const sites = ref<TotpSite[]>([])
const totpIconMap = ref<Record<string, string>>({})
const codes = ref<Record<string, string>>({})
const loading = ref(true)
const searchKeyword = ref('')
const currentTab = ref<TabKey>('pt')
const sortBy = ref<SortKey>('name')
const scanningPage = ref(false)
const scanningUpload = ref(false)
const remainingSec = ref(remaining())
let timer: number | undefined

const dialogVisible = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)

interface FormState {
  name: string
  /** 域名或完整网址（保存时自动拆成 domain + url） */
  domain: string
  secret: string
  category: TabKey
}
function emptyForm(): FormState {
  return { name: '', domain: '', secret: '', category: 'pt' }
}

/** 是否带有 http(s) 前缀 */
function hasHttpPrefix(raw: string): boolean {
  return /^https?:\/\//i.test((raw || '').trim())
}

/**
 * 将域名/网址规范为带 http(s) 前缀的展示值。
 * 已有前缀则保留；裸域名默认补 https://
 */
function ensureHttpPrefix(raw: string, preferOrigin?: string): string {
  const input = (raw || '').trim()
  if (!input) {
    if (preferOrigin && hasHttpPrefix(preferOrigin)) return preferOrigin.replace(/\/$/, '')
    return ''
  }
  if (hasHttpPrefix(input)) return input
  // issuer 可能是「站点名」而非域名，仍按用户要求补前缀
  return `https://${input.replace(/^\/+/, '')}`
}

/** 从「域名/网址」输入解析 domain 与 url（要求输入含协议前缀） */
function parseHostInput(raw: string): { domain?: string; url?: string; ok: boolean } {
  const input = raw.trim()
  if (!input) return { ok: false }
  if (!hasHttpPrefix(input)) return { ok: false }
  try {
    const u = new URL(input)
    const domain = u.hostname.replace(/^\./, '') || undefined
    if (!domain) return { ok: false }
    return { domain, url: input, ok: true }
  } catch {
    return { ok: false }
  }
}
const form = ref<FormState>(emptyForm())

const CIRCUM = 2 * Math.PI * 15.5
const timerDash = computed(() => {
  const p = remainingSec.value / 30
  return `${(CIRCUM * p).toFixed(2)} ${CIRCUM.toFixed(2)}`
})

const canSave = computed(() => {
  const secretOk = /^[A-Z2-7]+=*$/i.test(form.value.secret.replace(/\s/g, ''))
  const domainOk = parseHostInput(form.value.domain).ok
  return secretOk && domainOk
})

function getCategory(site: TotpSite): TabKey {
  if (site.category === 'pt' || site.category === 'custom') return site.category
  if (site.group === 'pt' || site.group === 'custom') return site.group
  // 兼容：有 url/domain 视为 pt
  return site.url || site.domain ? 'pt' : 'custom'
}

const filteredSites = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  let list = sites.value.filter((s) => getCategory(s) === currentTab.value)
  if (kw) {
    list = list.filter(
      (s) =>
        s.name.toLowerCase().includes(kw) ||
        (s.domain || '').toLowerCase().includes(kw) ||
        (s.url || '').toLowerCase().includes(kw),
    )
  }
  const sorted = [...list]
  if (sortBy.value === 'createdAt') {
    sorted.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  } else if (sortBy.value === 'updatedAt') {
    sorted.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
  } else {
    sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  }
  return sorted
})

/** 列表展示域名：只显示主机名，不带 http(s):// 前缀 */
function displayDomain(site: TotpSite): string {
  const raw = (site.domain || site.url || '').trim()
  if (!raw) return ''
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
    return new URL(withProto).hostname.replace(/^\./, '') || raw
  } catch {
    return raw.replace(/^https?:\/\//i, '').split('/')[0]
  }
}

function siteUrl(site: TotpSite): string {
  if (site.url && /^https?:\/\//i.test(site.url)) return site.url
  const raw = (site.url || site.domain || '').trim()
  if (!raw) return ''
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
}

function avatarChar(site: TotpSite): string {
  return (site.name || '?').charAt(0).toUpperCase()
}

const TOTP_AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
  'linear-gradient(135deg, #10b981 0%, #059669 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
  'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)',
] as const

function avatarBg(site: TotpSite): string {
  return stablePaletteValue(site.name || site.domain || '', TOTP_AVATAR_GRADIENTS)
}

function formatCode(code?: string): string {
  if (!code) return '------'
  if (code === 'ERROR') return 'ERROR'
  // 3-3 分组，更易读
  if (code.length === 6) return `${code.slice(0, 3)} ${code.slice(3)}`
  return code
}

/** 站点自带 icon 加载失败后的屏蔽（避免死循环重试坏图） */
const totpBrokenSiteIcons = ref<Set<string>>(new Set())

function onIconError(e: Event) {
  const img = e.target as HTMLImageElement
  const domain = img.dataset.domain || ''
  const siteId = img.dataset.siteId || ''
  const src = img.currentSrc || img.src || ''

  // 站点自带 icon 失败：记入屏蔽，再走 map 中的 favicon / 字母
  if (siteId) {
    const site = sites.value.find((s) => s.id === siteId)
    if (site?.icon && (src === site.icon || !domain)) {
      const next = new Set(totpBrokenSiteIcons.value)
      next.add(siteId)
      totpBrokenSiteIcons.value = next
      return
    }
  }

  // favicon / 图标包地址失败：先试其它静态路径 → 公共服，再清 map 降级字母
  if (domain) {
    const tried = Number(img.dataset.favTry || '0')
    const chain = faviconFallbackChain(domain, src)
    const nextUrl = chain[tried]
    if (nextUrl && nextUrl !== src) {
      img.dataset.favTry = String(tried + 1)
      const next = { ...totpIconMap.value }
      next[domain] = nextUrl
      for (const [k, v] of Object.entries(next)) {
        if (v === src) next[k] = nextUrl
      }
      totpIconMap.value = next
      return
    }
  }
  if (domain || src) {
    const next = { ...totpIconMap.value }
    if (domain && next[domain]) delete next[domain]
    for (const [k, v] of Object.entries(next)) {
      if (v === src) delete next[k]
    }
    totpIconMap.value = next
  }
}

function totpIconOf(site: TotpSite): string | null {
  // 站点自带 icon（未失败过）
  if (
    site.icon &&
    (site.icon.startsWith('data:') || site.icon.startsWith('http')) &&
    !totpBrokenSiteIcons.value.has(site.id)
  ) {
    return site.icon
  }
  const host = displayDomain(site)
  if (host && totpIconMap.value[host]) return totpIconMap.value[host]
  return null
}

async function loadTotpIcons(): Promise<void> {
  totpBrokenSiteIcons.value = new Set()
  const inputs = sites.value
    .map((s) => ({
      domain: displayDomain(s),
      name: s.name,
      url: s.url || s.domain,
      icon: s.icon,
    }))
    .filter((x) => x.domain && x.domain.includes('.'))
  if (!inputs.length) {
    totpIconMap.value = {}
    return
  }
  // 先返回本地图标，网络发现结果通过回调补充。
  await resolveSiteIconsBatch(inputs, {
    allowApi: false,
    allowFavicon: true,
    deferNetworkDiscover: true,
    discoverConcurrency: 3,
    onUpdate: (map) => {
      totpIconMap.value = map
    },
  })
}

function onSecretInput() {
  form.value.secret = form.value.secret.toUpperCase().replace(/\s/g, '')
}

async function load(): Promise<void> {
  loading.value = true
  try {
    sites.value = await loadSites()
    await refreshCodes()
    // 列表与验证码先上屏；图标后台渐进填充
    loading.value = false
    void loadTotpIcons()
  } catch {
    loading.value = false
  }
}

async function refreshCodes(): Promise<void> {
  const next: Record<string, string> = {}
  for (const s of sites.value) {
    try {
      next[s.id] = await codeFor(s.secret)
    } catch {
      next[s.id] = 'ERROR'
    }
  }
  codes.value = next
}

function startTimer(): void {
  stopTimer()
  timer = window.setInterval(() => {
    remainingSec.value = remaining()
    if (remainingSec.value === 30) void refreshCodes()
  }, 1000)
}
function stopTimer(): void {
  if (timer) window.clearInterval(timer)
}

function handleSortCommand(cmd: string) {
  sortBy.value = cmd as SortKey
}

function handleMoreCommand(cmd: string) {
  if (cmd === 'refresh') {
    void refreshCodes().then(() => ElMessage.success('已刷新验证码'))
  } else if (cmd === 'json-export') {
    void onExport()
  } else if (cmd === 'json-import') {
    void onImport()
  }
}

async function onExport(): Promise<void> {
  try {
    const exportedAt = new Date().toISOString()
    const text = await encryptLocalJsonWithSavedKey('totp', {
      version: 1,
      exportedAt,
      sites: await loadSites(),
    })
    downloadText(`totp-sites-${exportedAt.slice(0, 10)}.json`, text)
    ElMessage.success('已导出加密本地 JSON')
  } catch (e) {
    ElMessage.error(`导出失败：${String(e)}`)
  }
}

async function onImport(): Promise<void> {
  const files = await requestFilesFromActivePage({
    action: 'totp:json',
    view: 'totp',
    accept: 'application/json,.json',
    title: '选择两步验证备份文件',
  })
  if (files[0]) await importTotpFile(files[0])
}

async function importTotpFile(item: PickedPageFile): Promise<void> {
  try {
    const text = new TextDecoder().decode(item.bytes)
    const inspection = inspectLocalJsonImport(text)
    let legacyPassword: string | undefined
    if (inspection.needsLegacyPassword) {
      try {
        legacyPassword = await promptPassword(
          '此文件由旧项目加密导出，请输入正确的旧版备份密钥。',
          '导入旧版两步验证',
          'totp',
        )
      } catch {
        return
      }
    }
    const result = await importCompatibleLocalJson(text, 'totp', legacyPassword)
    if (result.type !== 'totp') throw new Error('请选择两步验证备份文件')
    const count = await importSitesPayload(result.payload)
    await load()
    const warning = result.warnings.length ? `；${result.warnings.join('；')}` : ''
    ElMessage.success(
      result.source === 'legacy-totp-v2'
        ? `已导入旧版加密备份中的 ${count} 条${warning}`
        : `已导入 ${count} 条（同名/同 id 已合并）${warning}`,
    )
  } catch (e) {
    ElMessage.error(`导入失败：${String(e)}`)
  }
}

function applyQrResult(parsed: QrParseResult, pageOrigin?: string): void {
  form.value.secret = parsed.secret.replace(/\s/g, '').toUpperCase()
  if (parsed.name && !form.value.name.trim()) {
    form.value.name = parsed.name.replace(/^\/+/, '').trim()
  }
  // 域名必填且需 http(s) 前缀：扫码/页面识别时自动补全
  if (!form.value.domain.trim()) {
    const candidate =
      (parsed.url && hasHttpPrefix(parsed.url) ? parsed.url : '') ||
      (parsed.domain ? ensureHttpPrefix(parsed.domain) : '') ||
      (pageOrigin ? ensureHttpPrefix(pageOrigin) : '') ||
      (parsed.url ? ensureHttpPrefix(parsed.url) : '')
    if (candidate) form.value.domain = candidate.replace(/\/$/, '')
  } else if (!hasHttpPrefix(form.value.domain)) {
    form.value.domain = ensureHttpPrefix(form.value.domain)
  }
  onSecretInput()
}

function openAddDialog() {
  editingId.value = null
  form.value = { ...emptyForm(), category: currentTab.value }
  dialogVisible.value = true
}

function resetForm() {
  editingId.value = null
  form.value = emptyForm()
}

function editSite(site: TotpSite) {
  editingId.value = site.id
  // 编辑时优先展示带协议的完整网址
  const domainDisplay =
    (site.url && hasHttpPrefix(site.url) ? site.url : '') ||
    (site.domain ? ensureHttpPrefix(site.domain) : '') ||
    ''
  form.value = {
    name: site.name || '',
    domain: domainDisplay,
    secret: site.secret,
    category: getCategory(site),
  }
  dialogVisible.value = true
}

async function onSave() {
  const parsed = parseHostInput(form.value.domain)
  if (!parsed.ok) {
    ElMessage.warning('请填写合法域名，且必须以 http:// 或 https:// 开头')
    return
  }
  if (!/^[A-Z2-7]+=*$/i.test(form.value.secret.replace(/\s/g, ''))) {
    ElMessage.warning('请填写合法 Base32 密钥')
    return
  }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const list = [...sites.value]
    const hostName = parsed.domain || ''
    const displayName = form.value.name.trim() || hostName || '未命名'
    const payload: TotpSite = {
      id: editingId.value || crypto.randomUUID(),
      name: displayName,
      secret: form.value.secret.replace(/\s/g, '').toUpperCase(),
      url: parsed.url,
      domain: parsed.domain,
      category: form.value.category,
      group: form.value.category,
      createdAt: editingId.value
        ? list.find((s) => s.id === editingId.value)?.createdAt || now
        : now,
      updatedAt: now,
    }
    if (editingId.value) {
      const i = list.findIndex((s) => s.id === editingId.value)
      if (i >= 0) list[i] = { ...list[i], ...payload }
    } else {
      list.push(payload)
    }
    await saveSites(list)
    sites.value = list
    await refreshCodes()
    ElMessage.success('已保存')
    dialogVisible.value = false
  } finally {
    saving.value = false
  }
}

async function onCardMenu(cmd: string, site: TotpSite) {
  if (cmd === 'edit') editSite(site)
  else if (cmd === 'toggle-category') await toggleCategory(site)
  else if (cmd === 'delete') await onDelete(site)
}

async function toggleCategory(site: TotpSite) {
  const next: TabKey = getCategory(site) === 'pt' ? 'custom' : 'pt'
  const list = sites.value.map((s) =>
    s.id === site.id
      ? { ...s, category: next, group: next, updatedAt: new Date().toISOString() }
      : s,
  )
  await saveSites(list)
  sites.value = list
  ElMessage.success(next === 'pt' ? '已移到 PT站点' : '已移到自定义')
}

async function onDelete(site: TotpSite) {
  try {
    await confirmDelete(`确认删除「${site.name}」的两步验证？`)
  } catch {
    return
  }
  const list = sites.value.filter((x) => x.id !== site.id)
  await saveSites(list)
  sites.value = list
  ElMessage.success('已删除')
}

async function copyCode(site: TotpSite) {
  const code = codes.value[site.id]
  if (!code || code === 'ERROR') return
  try {
    await navigator.clipboard.writeText(code.replace(/\s/g, ''))
    ElMessage.success('已复制验证码')
  } catch {
    ElMessage.info(code)
  }
}

function openSite(site: TotpSite) {
  const url = siteUrl(site)
  if (!url) return
  try {
    chrome.tabs.create({ url })
  } catch {
    window.open(url, '_blank')
  }
}

/** 识别当前活动标签页中的二维码或 otpauth 链接。 */
async function scanFromActiveTab(): Promise<void> {
  if (scanningPage.value) return
  scanningPage.value = true
  try {
    const { pageOrigin, result } = await extractQrFromActiveTab()
    // 先用当前页 origin（已含协议）预填域名
    if (pageOrigin && !form.value.domain.trim()) {
      form.value.domain = ensureHttpPrefix(pageOrigin)
    }
    if (!result) {
      ElMessage.warning('未在当前页面检测到二维码或 otpauth 链接')
      return
    }
    if (result.type === 'otpauth') {
      const parsed = parseQrPayload(result.data)
      if (!parsed?.secret) {
        ElMessage.error('识别到 otpauth，但解析失败')
        return
      }
      applyQrResult(parsed, pageOrigin)
      ElMessage.success('已识别 otpauth 链接并自动填入密钥')
      return
    }
    if (result.type === 'image') {
      const parsed = await parseQrFromImageSrc(result.data)
      if (!parsed?.secret) {
        ElMessage.error('未检测到有效二维码')
        return
      }
      applyQrResult(parsed, pageOrigin)
      ElMessage.success('二维码解析成功')
      return
    }
    if (result.type === 'image-url') {
      try {
        const dataUrl = await fetchImageAsDataUrl(result.data)
        const parsed = await parseQrFromImageSrc(dataUrl)
        if (!parsed?.secret) {
          ElMessage.error('未检测到有效二维码')
          return
        }
        applyQrResult(parsed, pageOrigin)
        ElMessage.success('二维码解析成功')
        return
      } catch (e) {
        console.error('跨域获取二维码失败:', e)
        ElMessage.warning('未能识别二维码')
        return
      }
    }
    ElMessage.warning('未能识别二维码')
  } catch (e) {
    console.error('识别二维码失败:', e)
    const msg = e instanceof Error ? e.message : String(e)
    // 内部页/权限类错误：友好提示，避免把 chrome:// 原始异常直接抛给用户
    if (/浏览器内部页|chrome:\/\/|edge:\/\/|cannot be scripted/i.test(msg)) {
      ElMessage.warning(
        msg.includes('浏览器内部页')
          ? msg
          : '当前标签页为浏览器内部页，无法识别二维码。请先打开含二维码的站点页面后再试',
      )
    } else {
      ElMessage.error(`识别二维码失败：${msg}`)
    }
  } finally {
    scanningPage.value = false
  }
}

/** 上传本地二维码图片并解析 TOTP 密钥。 */
async function uploadQrImage(): Promise<void> {
  if (scanningUpload.value) return
  const files = await requestFilesFromActivePage({
    action: 'totp:qr-image',
    view: 'totp',
    accept: 'image/*',
    title: '选择二维码图片',
  })
  if (files[0]) await importQrImageFile(files[0])
}

async function importQrImageFile(item: PickedPageFile): Promise<void> {
  scanningUpload.value = true
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('读取二维码图片失败'))
      reader.readAsDataURL(new Blob([item.bytes], { type: item.type }))
    })
    const parsed = await parseQrFromImageSrc(dataUrl)
    if (!parsed?.secret) {
      ElMessage.error('未检测到有效二维码或内容不符合要求')
      return
    }
    if (!dialogVisible.value) {
      editingId.value = null
      form.value = { ...emptyForm(), category: currentTab.value }
      dialogVisible.value = true
    }
    applyQrResult(parsed)
    ElMessage.success('二维码解析成功')
  } catch (e) {
    ElMessage.error(`二维码解析失败：${String(e)}`)
  } finally {
    scanningUpload.value = false
  }
}

onMounted(async () => {
  await load()
  const [jsonFiles, qrImages] = await Promise.all([
    consumePickedPageFiles('totp:json'),
    consumePickedPageFiles('totp:qr-image'),
  ])
  if (jsonFiles[0]) await importTotpFile(jsonFiles[0])
  if (qrImages[0]) await importQrImageFile(qrImages[0])
  startTimer()
})
onBeforeUnmount(stopTimer)
</script>

<style scoped src="../styles/views/totp.css"></style>
