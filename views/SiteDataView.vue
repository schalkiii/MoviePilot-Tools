<template>
  <div class="sites-root" ref="sitesRootRef">
    <div class="overview">
      <div class="ov-card">
        <span class="icon-wrap green">
          <svg viewBox="0 0 24 24"><path :d="mdiUpload" /></svg>
        </span>
        <div class="text">
          <div class="num">{{ formatSize(totalUploaded) }}</div>
          <div class="label">总上传</div>
        </div>
      </div>
      <div class="ov-card">
        <span class="icon-wrap blue">
          <svg viewBox="0 0 24 24"><path :d="mdiDownload" /></svg>
        </span>
        <div class="text">
          <div class="num">{{ formatSize(totalDownloaded) }}</div>
          <div class="label">总下载</div>
        </div>
      </div>
      <div class="ov-card">
        <span class="icon-wrap orange">
          <svg viewBox="0 0 24 24"><path :d="mdiSeed" /></svg>
        </span>
        <div class="text">
          <div class="num">{{ totalSeedCount }}</div>
          <div class="label">总做种数</div>
        </div>
      </div>
      <div class="ov-card">
        <span class="icon-wrap red">
          <svg viewBox="0 0 24 24"><path :d="mdiDatabaseOutline" /></svg>
        </span>
        <div class="text">
          <div class="num">{{ formatSize(totalSeedingSize) }}</div>
          <div class="label">总做种体积</div>
        </div>
      </div>
    </div>

    <div class="toolbar">
      <div class="toolbar-row inputs">
        <el-input v-model="keyword" placeholder="搜索站点..." size="small" clearable class="full">
          <template #prefix>
            <svg viewBox="0 0 24 24" width="16" height="16" class="icon-prefix">
              <path :d="mdiMagnify" />
            </svg>
          </template>
        </el-input>
        <el-select v-model="sortKey" size="small" class="full">
          <el-option label="上传量排序" value="uploaded" />
          <el-option label="下载量排序" value="downloaded" />
          <el-option label="做种量排序" value="seeding" />
          <el-option label="耗时排序" value="seconds" />
        </el-select>
      </div>
      <div class="toolbar-row actions">
        <div class="action-group">
          <el-button class="compact" size="small" :disabled="loading" @click="refreshAll">
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              class="icon-btn"
              :class="{ 'icon-spin': loading }"
            >
              <path :d="mdiRefresh" />
            </svg>
            刷新
          </el-button>
          <el-dropdown trigger="click" @command="handleExportCommand">
            <el-button class="compact" size="small">
              <svg viewBox="0 0 24 24" width="14" height="14" class="icon-btn"><path :d="mdiExportVariant" /></svg>
              导出
              <svg viewBox="0 0 24 24" width="12" height="12" class="ml-1 chevron">
                <path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z" fill="currentColor" />
              </svg>
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="image">导出为图片</el-dropdown-item>
                <el-dropdown-item command="json">导出为JSON</el-dropdown-item>
                <el-dropdown-item command="csv">导出为CSV</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
        <div class="action-group">
          <el-button
            class="compact"
            size="small"
            type="primary"
            :disabled="syncing"
            @click="onSyncClick()"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              class="icon-btn"
              :class="{ 'icon-spin': syncing }"
            >
              <path :d="mdiSync" />
            </svg>
            <span v-if="syncing" class="sync-count">
              {{ syncProgress.finished }}/{{ syncProgress.total }}
            </span>
            <span v-else>同步</span>
          </el-button>
          <el-button
            class="compact"
            size="small"
            :type="privacyMode ? 'success' : 'default'"
            @click="togglePrivacyMode"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" class="icon-btn"><path :d="mdiShieldOutline" /></svg>
            {{ privacyMode ? '关闭隐私' : '启用隐私' }}
          </el-button>
        </div>
      </div>
    </div>

    <div class="grid">
      <div v-if="loading" class="site-cards">
        <div v-for="item in 3" :key="item" class="sites-loading-card">
          <div class="card-header">
            <div class="sites-loading-line sites-loading-time sites-loading-shimmer"></div>
          </div>
          <div class="status-indicators">
            <div class="sites-loading-status-icon sites-loading-shimmer"></div>
            <div class="sites-loading-label sites-loading-shimmer"></div>
            <div class="sites-loading-label short sites-loading-shimmer"></div>
          </div>
          <div class="site-info">
            <div class="sites-loading-logo sites-loading-shimmer"></div>
            <div class="site-details">
              <div class="sites-loading-line sites-loading-name sites-loading-shimmer"></div>
              <div class="user-info">
                <div class="sites-loading-pill sites-loading-shimmer"></div>
                <div class="sites-loading-line sites-loading-user sites-loading-shimmer"></div>
              </div>
            </div>
          </div>
          <div class="metrics-grid">
            <div v-for="metric in 4" :key="metric" class="metric-item">
              <div class="sites-loading-line sites-loading-metric-label sites-loading-shimmer"></div>
              <div class="sites-loading-line sites-loading-metric-value sites-loading-shimmer"></div>
            </div>
          </div>
          <div class="data-transfer">
            <div class="transfer-column upload">
              <div class="sites-loading-transfer-icon sites-loading-shimmer"></div>
              <div class="transfer-data">
                <div class="sites-loading-line sites-loading-transfer-line sites-loading-shimmer"></div>
                <div class="sites-loading-line sites-loading-transfer-line short sites-loading-shimmer"></div>
              </div>
            </div>
            <div class="transfer-divider"></div>
            <div class="transfer-column download">
              <div class="sites-loading-transfer-icon sites-loading-shimmer"></div>
              <div class="transfer-data">
                <div class="sites-loading-line sites-loading-transfer-line sites-loading-shimmer"></div>
                <div class="sites-loading-line sites-loading-transfer-line short sites-loading-shimmer"></div>
              </div>
            </div>
          </div>
          <div class="card-actions">
            <div class="sites-loading-button sites-loading-shimmer"></div>
            <div class="sites-loading-button secondary sites-loading-shimmer"></div>
          </div>
        </div>
      </div>

      <div v-else-if="filteredAndSorted.length === 0" class="empty-state">
        <svg viewBox="0 0 24 24" width="48" height="48" class="empty-icon">
          <path :d="mdiDatabaseOutline" />
        </svg>
        <p class="empty-text">{{ error || '暂无站点数据' }}</p>
        <el-button v-if="error" type="primary" size="small" @click="refreshAll">重试</el-button>
      </div>

      <div v-else class="site-cards">
        <div v-for="s in filteredAndSorted" :key="s.domain" class="site-card">
          <div class="card-header">
            <div class="update-time">加入时间: {{ formatJoinDate(userJoinAt[s.domain]) }}</div>
          </div>

          <div class="status-indicators">
            <div v-if="getSiteProxy(s)" class="status-indicator proxy" title="启用代理">
              <svg viewBox="0 0 24 24" width="20" height="20" class="status-icon">
                <path :d="mdiNetworkOutline" />
              </svg>
            </div>
            <div v-if="getSiteRender(s)" class="status-indicator render" title="启用浏览器模拟">
              <svg viewBox="0 0 24 24" width="20" height="20" class="status-icon">
                <path :d="mdiAppleSafari" />
              </svg>
            </div>
            <div v-if="getSiteLimitInterval(s)" class="status-indicator limit" title="限制站点访问频率">
              <svg viewBox="0 0 24 24" width="20" height="20" class="status-icon">
                <path :d="mdiSpeedometer" />
              </svg>
            </div>
            <div class="status-label" :class="getActiveStatusClass(s)" :title="getActiveStatusTitle(s)">
              {{ getActiveStatusText(s) }}
            </div>
            <div
              class="status-label"
              :class="getConnectionStatusClass(s)"
              :title="getConnectionStatusTitle(s)"
            >
              {{ getConnectionStatusText(s) }}
            </div>
          </div>

          <div class="site-info">
            <div class="site-logo" :class="{ 'privacy-blur': privacyMode }">
              <img
                v-if="isIconUrl(siteIcons[s.domain])"
                :src="siteIcons[s.domain]"
                :alt="nameOf(s.domain)"
                class="site-icon"
                @error="handleIconError(s.domain)"
              />
              <div v-else class="logo-placeholder">{{ nameOf(s.domain).charAt(0) }}</div>
            </div>
            <div class="site-details">
              <div class="site-name" :class="{ 'privacy-blur': privacyMode }">{{ nameOf(s.domain) }}</div>
              <div class="user-info">
                <div
                  v-if="userLevel[s.domain]"
                  class="user-level"
                  :class="{ 'privacy-blur': privacyMode }"
                >
                  {{ userLevel[s.domain] }}
                </div>
                <div
                  v-if="username[s.domain]"
                  class="username"
                  :class="{ 'privacy-blur': privacyMode }"
                >
                  {{ username[s.domain] }}
                </div>
              </div>
            </div>
          </div>

          <div class="metrics-grid">
            <div class="metric-item seeding-size">
              <div class="metric-label">做种体积</div>
              <div class="metric-value">{{ formatSize(userSeedingSize[s.domain]) }}</div>
            </div>
            <div class="metric-item seeding-count">
              <div class="metric-label">做种数</div>
              <div class="metric-value">{{ userSeedingCount[s.domain] || 0 }}</div>
            </div>
            <div class="metric-item bonus">
              <div class="metric-label">魔力值</div>
              <div class="metric-value">{{ formatBonus(userBonus[s.domain]) }}</div>
            </div>
            <div class="metric-item ratio">
              <div class="metric-label">分享率</div>
              <div class="metric-value">
                {{ userRatio[s.domain] != null ? Number(userRatio[s.domain]).toFixed(2) : '0.00' }}
              </div>
            </div>
          </div>

          <div class="data-transfer">
            <div class="transfer-column upload">
              <div class="transfer-icon">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <path
                    d="M12 4L12 20M8 8L12 4L16 8"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    fill="none"
                  />
                </svg>
              </div>
              <div class="transfer-data">
                <div class="transfer-item">
                  <span class="transfer-label">今日:</span>
                  <span class="transfer-value">{{ formatSize(userUploadedToday[s.domain]) }}</span>
                </div>
                <div class="transfer-item">
                  <span class="transfer-label">总计:</span>
                  <span class="transfer-value">{{ formatSize(userUploaded[s.domain]) }}</span>
                </div>
              </div>
            </div>
            <div class="transfer-divider"></div>
            <div class="transfer-column download">
              <div class="transfer-icon">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <path
                    d="M12 20L12 4M8 16L12 20L16 16"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    fill="none"
                  />
                </svg>
              </div>
              <div class="transfer-data">
                <div class="transfer-item">
                  <span class="transfer-label">今日:</span>
                  <span class="transfer-value">{{ formatSize(userDownloadedToday[s.domain]) }}</span>
                </div>
                <div class="transfer-item">
                  <span class="transfer-label">总计:</span>
                  <span class="transfer-value">{{ formatSize(userDownloaded[s.domain]) }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="card-actions">
            <button
              type="button"
              class="action-btn primary"
              :disabled="syncing"
              @click="onSyncClick(s)"
            >
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                class="btn-icon"
                :class="{ 'icon-spin': syncingDomain === s.domain }"
              >
                <path
                  d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"
                />
              </svg>
              {{ syncingDomain === s.domain ? '同步中' : '同步数据' }}
            </button>
            <button
              type="button"
              class="action-btn secondary"
              :title="`访问 ${nameOf(s.domain)}`"
              @click="openSite(s)"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" class="btn-icon">
                <path
                  d="M10.59 13.41c.41.39.41 1.03 0 1.42-.39.39-1.03.39-1.42 0a5.003 5.003 0 0 1 0-7.07l3.54-3.54a5.003 5.003 0 0 1 7.07 0 5.003 5.003 0 0 1 0 7.07l-1.49 1.49c.01-.82-.12-1.64-.4-2.42l.47-.48a2.982 2.982 0 0 0 0-4.24 2.982 2.982 0 0 0-4.24 0l-3.53 3.53a2.982 2.982 0 0 0 0 4.24zm2.82-4.24c.39-.39 1.03-.39 1.42 0a5.003 5.003 0 0 1 0 7.07l-3.54 3.54a5.003 5.003 0 0 1-7.07 0 5.003 5.003 0 0 1 0-7.07l1.49-1.49c-.01.82.12 1.64.4 2.42l-.47.48a2.982 2.982 0 0 0 0 4.24 2.982 2.982 0 0 0 4.24 0l3.53-3.53a2.982 2.982 0 0 0 0-4.24z"
                />
              </svg>
              访问站点
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 站点数据仪表板由概览、工具栏和站点卡片组成。
import { onMounted, ref, computed, watch } from 'vue'
import {
  mdiUpload,
  mdiDownload,
  mdiSeed,
  mdiDatabaseOutline,
  mdiMagnify,
  mdiRefresh,
  mdiExportVariant,
  mdiSync,
  mdiShieldOutline,
  mdiNetworkOutline,
  mdiAppleSafari,
  mdiSpeedometer,
} from '@mdi/js'
import { fetchSites } from '../services/site-manage'
import {
  fetchConnectionStats,
  fetchUserDataLatest,
  refreshSiteUserData,
} from '../services/site-stat'
import { resolveSiteIconsBatch, isIconUrl } from '../services/site-icon'
import type { Site, SiteConnectionStat } from '../core/types'
import { STORAGE_KEYS, storageGet, storageSet } from '../core/storage'
import { formatSize, formatBonus, formatDate } from '../utils/format'
import { ElMessage } from '../utils/ui'
import { exportElementAsImage, getDefaultImageFilename } from '../utils/export-image'

type SiteStat = {
  domain: string
  seconds?: number
  succ_rate?: number
  lst_state?: number
  id?: number
  name?: string
  url?: string
}

const items = ref<SiteStat[]>([])
const sites = ref<Site[]>([])
const siteStats = ref<SiteConnectionStat[]>([])
const sortedItems = ref<SiteStat[]>([])

const precomputedStats = ref({
  totalUploaded: 0,
  totalDownloaded: 0,
  totalSeedCount: 0,
  totalSeedingSize: 0,
})

const mapping = ref<Record<string, string>>({})
const userUploaded = ref<Record<string, number>>({})
const userDownloaded = ref<Record<string, number>>({})
const userSeedingCount = ref<Record<string, number>>({})
const userSeedingSize = ref<Record<string, number>>({})
const userBonus = ref<Record<string, number>>({})
const userRatio = ref<Record<string, number>>({})
const userUploadedToday = ref<Record<string, number>>({})
const userDownloadedToday = ref<Record<string, number>>({})
const userJoinAt = ref<Record<string, string>>({})
const userLevel = ref<Record<string, string>>({})
const username = ref<Record<string, string>>({})
const siteIcons = ref<Record<string, string>>({})
const loading = ref(false)
const syncing = ref(false)
const syncingDomain = ref('')
const syncProgress = ref({ finished: 0, total: 0 })
const error = ref('')
const keyword = ref('')
const sortKey = ref<'uploaded' | 'downloaded' | 'seeding' | 'seconds'>('uploaded')
const privacyMode = ref(false)
const sitesRootRef = ref<HTMLElement>()

function getNumber(obj: Record<string, unknown> | null | undefined, keys: string[], def = 0): number {
  if (!obj) return def
  for (const k of keys) {
    const v = obj[k]
    if (typeof v === 'number' && !Number.isNaN(v)) return v
    if (typeof v === 'string' && v !== '' && !Number.isNaN(Number(v))) return Number(v)
  }
  return def
}

function findSite(domain: string): Site | undefined {
  return sites.value.find((s) => s.domain === domain)
}

function getSiteActive(s: SiteStat): boolean {
  return findSite(s.domain)?.is_active !== false
}

function getSiteProxy(s: SiteStat): boolean {
  const site = findSite(s.domain) as Site & { proxy?: number }
  if (!site) return false
  return !!(site.is_proxy || site.proxy === 1)
}

function getSiteRender(s: SiteStat): boolean {
  const site = findSite(s.domain) as Site & { render?: number }
  if (!site) return false
  return !!(site.is_browser_simulated || site.render === 1)
}

function getSiteLimitInterval(s: SiteStat): boolean {
  const site = findSite(s.domain)
  return !!(site?.limit_interval && site.limit_interval > 0)
}

function getActiveStatusClass(s: SiteStat): string {
  return getSiteActive(s) ? 'active' : 'inactive'
}
function getActiveStatusTitle(s: SiteStat): string {
  return getSiteActive(s) ? '站点已启用' : '站点已停用'
}
function getActiveStatusText(s: SiteStat): string {
  return getSiteActive(s) ? '启用' : '停用'
}

function getConnStat(s: SiteStat): SiteConnectionStat | undefined {
  return siteStats.value.find((stat) => stat.domain === s.domain)
}

function getConnectionStatusClass(s: SiteStat): string {
  const stats = getConnStat(s)
  if (!stats) return 'connection-unknown'
  if (stats.lst_state === 1) return 'connection-failed'
  if (stats.seconds == null) return 'connection-unknown'
  if (stats.seconds >= 5) return 'connection-slow'
  return 'connection-normal'
}
function getConnectionStatusTitle(s: SiteStat): string {
  const stats = getConnStat(s)
  if (!stats) return '连接状态未知'
  if (stats.lst_state === 1) return '连接失败'
  if (stats.seconds == null) return '连接状态未知'
  if (stats.seconds >= 5) return '连接缓慢'
  return '连接正常'
}
function getConnectionStatusText(s: SiteStat): string {
  const stats = getConnStat(s)
  if (!stats) return '未知'
  if (stats.lst_state === 1) return '失败'
  if (stats.seconds == null) return '未知'
  if (stats.seconds >= 5) return '缓慢'
  return '正常'
}

function formatJoinDate(joinAt?: string): string {
  return formatDate(joinAt)
}

const totalUploaded = computed(() => precomputedStats.value.totalUploaded)
const totalDownloaded = computed(() => precomputedStats.value.totalDownloaded)
const totalSeedCount = computed(() => precomputedStats.value.totalSeedCount)
const totalSeedingSize = computed(() => precomputedStats.value.totalSeedingSize)

const filteredAndSorted = computed(() => {
  if (loading.value) return []
  const kw = keyword.value.trim().toLowerCase()
  const source = sortedItems.value.length > 0 ? sortedItems.value : items.value
  if (!kw) return source
  return source.filter(
    (s) => nameOf(s.domain).toLowerCase().includes(kw) || s.domain.toLowerCase().includes(kw),
  )
})

function nameOf(domain: string): string {
  const site = findSite(domain)
  return mapping.value[domain] || site?.name || domain
}

function sortItems(list: SiteStat[], key: string): SiteStat[] {
  const sorted = [...list]
  if (key === 'seconds') {
    return sorted.sort((a, b) => (a.seconds || 0) - (b.seconds || 0))
  }
  if (key === 'downloaded') {
    return sorted.sort(
      (a, b) => (userDownloaded.value[b.domain] || 0) - (userDownloaded.value[a.domain] || 0),
    )
  }
  if (key === 'seeding') {
    return sorted.sort(
      (a, b) => (userSeedingCount.value[b.domain] || 0) - (userSeedingCount.value[a.domain] || 0),
    )
  }
  return sorted.sort(
    (a, b) => (userUploaded.value[b.domain] || 0) - (userUploaded.value[a.domain] || 0),
  )
}

async function openSite(s: SiteStat) {
  const site = findSite(s.domain)
  const siteUrl = site?.url || `https://${s.domain}`
  try {
    await chrome.tabs.create({ url: siteUrl, active: true })
  } catch {
    try {
      window.open(siteUrl, '_blank')
    } catch {
      /* 浏览器标签页与窗口打开方式均失败时不阻断页面操作。 */
    }
  }
}

async function togglePrivacyMode() {
  privacyMode.value = !privacyMode.value
  await storageSet(STORAGE_KEYS.SITE_PRIVACY_MODE, privacyMode.value)
}

async function loadPrivacyModeState() {
  privacyMode.value = (await storageGet<boolean>(STORAGE_KEYS.SITE_PRIVACY_MODE)) === true
}

async function onSyncClick(target?: SiteStat): Promise<void> {
  if (syncing.value) return

  const targetSite = target ? findSite(target.domain) : undefined
  const syncSites = targetSite
    ? [targetSite]
    : sites.value.filter((site) => site.id > 0 && site.is_active !== false)
  if (!syncSites.length) {
    ElMessage.warning(target ? '未找到对应的站点配置' : '没有可同步的已启用站点')
    return
  }

  syncing.value = true
  syncingDomain.value = targetSite?.domain || ''
  syncProgress.value = { finished: 0, total: syncSites.length }
  let succeeded = 0
  const failures: string[] = []

  try {
    // 顺序刷新站点数据，避免同时访问大量 PT 站点。
    for (const site of syncSites) {
      if (!targetSite) syncingDomain.value = site.domain
      const result = await refreshSiteUserData(site.id)
      if (result.success) succeeded += 1
      else failures.push(`${site.name || site.domain}：${result.message}`)
      syncProgress.value = {
        finished: syncProgress.value.finished + 1,
        total: syncSites.length,
      }
    }

    await Promise.all([loadUserData(), loadConnectionStats()])
    sortedItems.value = sortItems(items.value, sortKey.value)

    if (!failures.length) {
      ElMessage.success(targetSite ? `${targetSite.name || targetSite.domain} 同步成功` : `同步完成，共 ${succeeded} 个站点`)
    } else if (succeeded > 0) {
      ElMessage.warning(`同步完成：成功 ${succeeded} 个，失败 ${failures.length} 个`)
    } else {
      ElMessage.error(failures[0] || '站点数据同步失败')
    }
  } finally {
    syncing.value = false
    syncingDomain.value = ''
    syncProgress.value = { finished: 0, total: 0 }
  }
}

function handleExportCommand(command: string) {
  if (command === 'json') void exportSitesAsJSON()
  else if (command === 'csv') void exportSitesAsCSV()
  else if (command === 'image') void exportSitesAsImage()
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

async function exportSitesAsJSON() {
  if (loading.value) {
    ElMessage.warning('数据尚未加载完成，请稍后再试')
    return
  }
  try {
    const exportData = {
      exportInfo: {
        version: '2.0.0',
        exportTime: new Date().toISOString(),
        totalSites: items.value.length,
        description: 'MoviePilot站点数据导出',
      },
      sites: items.value.map((site) => {
        const siteConfig = findSite(site.domain)
        return {
          id: siteConfig?.id,
          name: nameOf(site.domain),
          domain: site.domain,
          url: siteConfig?.url || `https://${site.domain}`,
          rss: siteConfig?.rss || '',
          downloader: siteConfig?.downloader || '',
          is_active: siteConfig?.is_active !== false,
          pri: siteConfig?.pri || 0,
          statistics: {
            seconds: site.seconds,
            succ_rate: site.succ_rate,
            lst_state: site.lst_state,
          },
          userData: {
            username: username.value[site.domain] || '',
            userLevel: userLevel.value[site.domain] || '',
            joinAt: userJoinAt.value[site.domain] || '',
            uploaded: userUploaded.value[site.domain] || 0,
            downloaded: userDownloaded.value[site.domain] || 0,
            uploadedToday: userUploadedToday.value[site.domain] || 0,
            downloadedToday: userDownloadedToday.value[site.domain] || 0,
            seedingCount: userSeedingCount.value[site.domain] || 0,
            seedingSize: userSeedingSize.value[site.domain] || 0,
            bonus: userBonus.value[site.domain] || 0,
            ratio: userRatio.value[site.domain] || 0,
          },
        }
      }),
    }
    downloadBlob(
      new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' }),
      `moviepilot_sites_export_${new Date().toISOString().split('T')[0]}.json`,
    )
    ElMessage.success('JSON 导出成功')
  } catch (e) {
    console.error(e)
    ElMessage.error('JSON 导出失败')
  }
}

async function exportSitesAsCSV() {
  if (loading.value) {
    ElMessage.warning('数据尚未加载完成，请稍后再试')
    return
  }
  try {
    const headers = [
      '站点名称',
      '域名',
      'URL',
      '用户名',
      '用户等级',
      '加入时间',
      '总上传量',
      '总下载量',
      '今日上传',
      '今日下载',
      '做种数',
      '做种体积',
      '魔力值',
      '分享率',
      '连接状态',
      '平均耗时',
      '成功率',
      '是否启用',
    ]
    const csvRows = [headers.join(',')]
    for (const site of items.value) {
      const siteConfig = findSite(site.domain)
      const stats = getConnStat(site)
      const row = [
        `"${nameOf(site.domain)}"`,
        `"${site.domain}"`,
        `"${siteConfig?.url || `https://${site.domain}`}"`,
        `"${username.value[site.domain] || ''}"`,
        `"${userLevel.value[site.domain] || ''}"`,
        `"${userJoinAt.value[site.domain] || ''}"`,
        `"${formatSize(userUploaded.value[site.domain])}"`,
        `"${formatSize(userDownloaded.value[site.domain])}"`,
        `"${formatSize(userUploadedToday.value[site.domain])}"`,
        `"${formatSize(userDownloadedToday.value[site.domain])}"`,
        userSeedingCount.value[site.domain] || 0,
        `"${formatSize(userSeedingSize.value[site.domain])}"`,
        `"${formatBonus(userBonus.value[site.domain])}"`,
        userRatio.value[site.domain] != null ? Number(userRatio.value[site.domain]).toFixed(2) : '0.00',
        `"${getConnectionStatusText(site)}"`,
        stats?.seconds != null ? stats.seconds.toFixed(2) : '',
        stats?.succ_rate != null ? (stats.succ_rate * 100).toFixed(1) + '%' : '',
        siteConfig?.is_active !== false ? '是' : '否',
      ]
      csvRows.push(row.join(','))
    }
    const BOM = '\uFEFF'
    downloadBlob(
      new Blob([BOM + csvRows.join('\n')], { type: 'text/csv;charset=utf-8' }),
      `moviepilot_sites_export_${new Date().toISOString().split('T')[0]}.csv`,
    )
    ElMessage.success('CSV 导出成功')
  } catch (e) {
    console.error(e)
    ElMessage.error('CSV 导出失败')
  }
}

async function exportSitesAsImage() {
  if (loading.value) {
    ElMessage.warning('数据尚未加载完成，请稍后再试')
    return
  }
  if (!sitesRootRef.value) {
    ElMessage.error('无法获取页面内容')
    return
  }
  const loadingMessage = ElMessage({
    message: '正在生成图片，请稍候...',
    type: 'info',
    duration: 0,
  })
  try {
    await exportElementAsImage(sitesRootRef.value, {
      filename: getDefaultImageFilename('sites'),
      quality: 0.9,
      privacyMode: privacyMode.value,
      blurSensitiveData: true,
      title: 'MoviePilot 站点数据',
      footerSuffix: '导出自 MoviePilot Tools',
    })
    ElMessage.success('图片导出成功')
  } catch (e) {
    console.error(e)
    ElMessage.error((e as Error)?.message || '图片导出失败，请重试')
  } finally {
    loadingMessage.close()
  }
}

function handleIconError(domain: string) {
  delete siteIcons.value[domain]
}

async function loadSitesList() {
  const rawList = await fetchSites()
  const list = Array.isArray(rawList) ? rawList : []
  mapping.value = Object.fromEntries(
    list.filter((site) => site && site.domain && site.name).map((site) => [site.domain, site.name]),
  )
  // 按显示名去重，保留首个
  const unique = list.reduce((acc: Site[], current: Site) => {
    const currentName = mapping.value[current.domain] || current.name || current.domain
    const existingIndex = acc.findIndex((site) => {
      const n = mapping.value[site.domain] || site.name || site.domain
      return n === currentName
    })
    if (existingIndex === -1) acc.push(current)
    else if (current.name && !acc[existingIndex].name) acc[existingIndex] = current
    return acc
  }, [])

  sites.value = unique
  items.value = unique.map((s) => ({
    domain: s.domain,
    id: s.id,
    name: s.name,
    url: s.url,
    seconds: undefined,
    succ_rate: undefined,
    lst_state: undefined,
  }))
}

async function loadConnectionStats() {
  const list = await fetchConnectionStats()
  siteStats.value = list
  // 合并连接耗时到 items
  const map = new Map(list.map((x) => [x.domain, x]))
  items.value = items.value.map((it) => {
    const st = map.get(it.domain)
    if (!st) return it
    return {
      ...it,
      seconds: st.seconds,
      succ_rate: st.succ_rate,
      lst_state: st.lst_state,
    }
  })
}

async function loadUserData() {
  try {
    const arr = await fetchUserDataLatest()
    const up: Record<string, number> = {}
    const down: Record<string, number> = {}
    const seedingCount: Record<string, number> = {}
    const seedingSize: Record<string, number> = {}
    const bonus: Record<string, number> = {}
    const ratio: Record<string, number> = {}
    const upToday: Record<string, number> = {}
    const downToday: Record<string, number> = {}
    const joinAt: Record<string, string> = {}
    const level: Record<string, string> = {}
    const userName: Record<string, string> = {}

    for (const raw of arr) {
      const it = raw as unknown as Record<string, unknown>
      const d = String(it?.domain || it?.site || it?.name || '')
      if (!d) continue
      up[d] = getNumber(it, ['upload'])
      down[d] = getNumber(it, ['download'])
      seedingCount[d] = getNumber(it, ['seeding'])
      seedingSize[d] = getNumber(it, ['seeding_size'])
      bonus[d] = getNumber(it, ['bonus'])
      ratio[d] = getNumber(it, ['ratio'])
      joinAt[d] = String(it?.join_at || '')
      level[d] = String(it?.user_level || '')
      userName[d] = String(it?.username || '')
      // 后端未提供今日分项时，今日数据暂时显示总计。
      upToday[d] = up[d]
      downToday[d] = down[d]
    }

    userUploaded.value = up
    userDownloaded.value = down
    userSeedingCount.value = seedingCount
    userSeedingSize.value = seedingSize
    userBonus.value = bonus
    userRatio.value = ratio
    userUploadedToday.value = upToday
    userDownloadedToday.value = downToday
    userJoinAt.value = joinAt
    userLevel.value = level
    username.value = userName

    precomputedStats.value = {
      totalUploaded: Object.values(up).reduce((a, b) => a + (b || 0), 0),
      totalDownloaded: Object.values(down).reduce((a, b) => a + (b || 0), 0),
      totalSeedCount: Object.values(seedingCount).reduce((a, b) => a + (b || 0), 0),
      totalSeedingSize: Object.values(seedingSize).reduce((a, b) => a + (b || 0), 0),
    }

    sortedItems.value = sortItems(items.value, sortKey.value)
  } catch (e) {
    console.error('Failed to fetch user data:', e)
    sortedItems.value = sortItems(items.value, sortKey.value)
  }
}



async function loadSiteIcons() {
  // 用户图标包（supporting 辅助）> 站点自带 icon > MP API
  const map = await resolveSiteIconsBatch(
    sites.value.map((s) => ({
      domain: s.domain,
      id: s.id,
      icon: s.icon,
      name: s.name,
      url: s.url,
    })),
  )
  siteIcons.value = map
}

async function refreshAll() {
  loading.value = true
  error.value = ''
  try {
    await loadSitesList()
    await Promise.all([loadConnectionStats(), loadUserData(), loadSiteIcons()])
    sortedItems.value = sortItems(items.value, sortKey.value)
  } catch (e) {
    console.error('Failed to refresh data:', e)
    error.value = String(e)
  } finally {
    loading.value = false
  }
}

watch(sortKey, (key) => {
  if (items.value.length > 0) {
    sortedItems.value = sortItems(items.value, key)
  }
})

onMounted(async () => {
  await loadPrivacyModeState()
  await refreshAll()
})
</script>

<style scoped src="../styles/views/site-data.css"></style>
