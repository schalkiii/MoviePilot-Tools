<template>
  <div class="download-manager">
    <template v-if="loadingClients">
      <div class="download-loading-state">
        <div class="download-loading-spinner"></div>
        <div class="download-loading-title">正在加载下载器</div>
        <div class="download-loading-desc">请稍候，正在读取下载器配置...</div>
      </div>
    </template>

    <div v-else-if="downloaders.length > 0" class="action-bar">
      <el-select
        v-model="activeDownloader"
        placeholder="选择下载器"
        size="small"
        class="downloader-select"
        @change="onDownloaderChange"
      >
        <el-option
          v-for="d in downloaders"
          :key="d.name"
          :label="d.name"
          :value="d.name"
        />
      </el-select>
      <div class="action-buttons">
        <el-button size="small" type="default" :loading="refreshing" @click="loadDownloads">
          <el-icon class="btn-ico"><Refresh /></el-icon>
          刷新
        </el-button>
        <el-dropdown trigger="click" @command="onAddDownloadCommand">
          <el-button size="small" type="primary">
            <el-icon class="btn-ico"><Plus /></el-icon>
            添加下载
            <el-icon class="el-icon--right"><ArrowDown /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="torrent">
                <el-icon><Document /></el-icon>
                种子链接
              </el-dropdown-item>
              <el-dropdown-item command="magnet">
                <el-icon><Link /></el-icon>
                磁力链接
              </el-dropdown-item>
              <el-dropdown-item command="site">
                <el-icon><Download /></el-icon>
                站点下载
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </div>

    <div v-if="!loadingClients && downloaders.length > 0 && activeDownloader" class="download-content">
      <div class="download-list">
        <div v-if="isFirstLoad && downloads.length === 0" class="download-checking-state">
          <div class="download-checking-indicator">
            <span></span>
            <span></span>
            <span></span>
          </div>
          <div class="download-checking-title">正在检查下载任务</div>
          <div class="download-checking-desc">加载完成后将显示下载任务或空状态</div>
        </div>

        <div v-else-if="downloads.length > 0" class="download-items">
          <!-- 下载卡片使用海报背景、渐变遮罩和白色信息文字。 -->
          <div
            v-for="item in downloads"
            :key="item.hash"
            class="dl-card"
            :class="[`is-${stateOf(item) || 'unknown'}`]"
          >
            <div
              class="dl-card-bg"
              :style="posterStyle(item)"
              aria-hidden="true"
            />
            <div class="dl-card-shade" aria-hidden="true" />

            <div class="dl-card-body">
              <!-- 标题与状态同行；描述单独整行，避免被右上角标签挤窄 -->
              <div class="dl-card-top">
                <div class="dl-title-row">
                  <div class="dl-title" :title="displayTitle(item)">
                    {{ displayTitle(item) }}
                    <span v-if="episodeLabelOf(item)" class="dl-episode">
                      {{ episodeLabelOf(item) }}
                    </span>
                  </div>
                  <span
                    class="dl-status"
                    :class="[
                      `dl-status--${stateOf(item) || 'unknown'}`,
                      { 'is-dot-only': isStatusDotOnly(item) },
                    ]"
                    :title="statusTextOf(item)"
                    :aria-label="statusTextOf(item)"
                  >
                    <i class="dl-status-dot" aria-hidden="true" />
                    <span v-if="!isStatusDotOnly(item)" class="dl-status-text">
                      {{ statusTextOf(item) }}
                    </span>
                  </span>
                </div>
                <div class="dl-subtitle" :title="item.title || item.name">
                  {{ item.title || item.name }}
                </div>
              </div>

              <div class="dl-meta">
                {{ speedLineOf(item) }}
              </div>

              <!-- 此处只显示进度条；百分比和剩余时间显示在速度信息行。 -->
              <div v-if="normalizeProgress(item.progress) > 0" class="dl-progress">
                <el-progress
                  :percentage="normalizeProgress(item.progress)"
                  :stroke-width="5"
                  :color="progressColorOf(item)"
                  :show-text="false"
                />
              </div>

              <div class="dl-actions">
                <button
                  type="button"
                  class="dl-act"
                  :class="{
                    'is-pause': isDownloading(item),
                    'is-loading': !!actionLoading[item.hash],
                  }"
                  :disabled="!!actionLoading[item.hash]"
                  :title="isDownloading(item) ? '暂停' : '开始'"
                  @click="toggleDownload(item)"
                >
                  <!-- 暂停和继续操作使用对应状态图标。 -->
                  <svg class="dl-act-ico" viewBox="0 0 24 24" aria-hidden="true">
                    <path :d="isDownloading(item) ? mdiPause : mdiPlay" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="dl-act is-danger"
                  :class="{ 'is-loading': !!actionLoading[item.hash] }"
                  :disabled="!!actionLoading[item.hash]"
                  title="删除"
                  @click="deleteDownload(item)"
                >
                  <!-- 删除操作使用垃圾桶轮廓图标。 -->
                  <svg class="dl-act-ico" viewBox="0 0 24 24" aria-hidden="true">
                    <path :d="mdiTrashCanOutline" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="empty">
          <el-empty description="暂无下载任务" />
        </div>
      </div>
    </div>

    <div v-else-if="!loadingClients" class="no-downloader">
      <el-empty description="未配置下载器">
        <el-button type="primary" @click="onOpenWeb">前往配置</el-button>
      </el-empty>
    </div>

    <!-- 添加下载对话框（ AddDownloadDialog 样式） -->
    <el-dialog
      v-model="showAddDownload"
      width="92%"
      :title="dialogTitle"
      :close-on-click-modal="false"
      append-to-body
      :align-center="false"
      class="add-download-dialog"
      @closed="resetAddForm"
    >
      <div class="add-dl-form">
        <el-form label-position="top">
          <el-form-item :label="inputLabel" required>
            <el-input
              v-model="inputValue"
              :type="downloadType === 'site' ? 'text' : 'textarea'"
              :rows="downloadType === 'site' ? undefined : 3"
              :placeholder="inputPlaceholder"
              class="add-dl-input"
            />
          </el-form-item>
          <div class="add-dl-row-two">
            <el-form-item label="下载器" class="add-dl-half">
              <el-select
                v-model="addDownloader"
                size="small"
                placeholder="请选择下载器"
                class="add-dl-control"
              >
                <el-option
                  v-for="item in downloaders"
                  :key="item.name"
                  :label="item.name"
                  :value="item.name"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="下载任务标签" class="add-dl-half">
              <el-input
                v-model="downloadLabel"
                size="small"
                placeholder="请输入标签，多个标签用逗号分隔"
                class="add-dl-control"
              />
            </el-form-item>
          </div>
          <el-form-item label="下载目录">
            <el-select
              v-model="savePath"
              size="small"
              placeholder="请选择下载目录"
              clearable
              class="add-dl-control"
            >
              <el-option
                v-for="dir in directories"
                :key="dir.name + (dir.save_path || dir.download_path)"
                :label="`${dir.name} (${dir.download_path})`"
                :value="dir.save_path || dir.download_path"
              />
            </el-select>
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <div class="add-dl-footer">
          <el-button @click="showAddDownload = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="onSubmitAdd">
            {{ downloadType === 'site' ? '确定下载' : '直接添加' }}
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
// 下载管理： DownloadManager + ListView + Item + 简化添加对话框
import { ref, computed, onMounted, onUnmounted, watch, reactive } from 'vue'
import {
  Refresh,
  Plus,
  ArrowDown,
  Document,
  Link,
  Download,
} from '@element-plus/icons-vue'
// 下载操作图标：mdi-play / mdi-pause / mdi-trash-can-outline
import { mdiPlay, mdiPause, mdiTrashCanOutline } from '@mdi/js'
import {
  fetchClients,
  fetchTasks,
  startDownload,
  stopDownload,
  deleteTask,
  addDownload,
  addDownloadWithMedia,
  recognizeMedia,
  fetchDirectories,
  fetchSiteResources,
} from '../services/download'
import { fetchSites, fetchSupporting } from '../services/site-manage'
import { loadCustomDomainAliases } from '../services/site-domain-alias'
import {
  findConfiguredSiteForUrl,
  resolveSiteTorrentForPage,
} from '../services/site-torrent'
import type { DownloadClient, DownloadTask, DownloadDirectory } from '../core/types'
import { STORAGE_KEYS, storageGet, storageRemove } from '../core/storage'
import { getActiveBaseUrl } from '../core/auth-session'
import { resolveWallpaperUrl } from '../core/theme'
import { ElMessage, confirmAction, confirmDelete } from '../utils/ui'
import { formatFileSize } from '../utils/format'
import {
  directDownloadMagnet,
  directDownloadTorrentUrl,
  isMediaRecognitionFailure,
} from '../services/direct-download'

 type DownloadType = 'torrent' | 'magnet' | 'site'

const downloaders = ref<DownloadClient[]>([])
const activeDownloader = ref('')
const downloads = ref<DownloadTask[]>([])
const loadingClients = ref(true)
const refreshing = ref(false)
const isFirstLoad = ref(true)
const actionLoading = reactive<Record<string, boolean>>({})
/** 乐观本地状态 hash → state */
const localState = reactive<Record<string, string>>({})

const showAddDownload = ref(false)
const downloadType = ref<DownloadType>('torrent')
const inputValue = ref('')
const addDownloader = ref('')
const savePath = ref('')
const downloadLabel = ref('MOVIEPILOT')
const sitePageTitle = ref('')
const sitePageEnclosure = ref('')
const sitePageDescription = ref('')
const siteSourcePageUrl = ref('')
const submitting = ref(false)
const directories = ref<DownloadDirectory[]>([])
const activeServerBaseUrl = ref('')

let refreshTimer: ReturnType<typeof setInterval> | null = null

// 工具
/**
 * 统一进度为 0–100。
 * MP 后端约定：qB/rtorrent 已是百分比；极少数 0–1 小数（且 >1% 场景下不会落在 ≤1）不二次放大。
 * 文字与进度条必须共用本函数，避免显示不一致。
 */
function normalizeProgress(progress?: number | string | null): number {
  if (progress == null || progress === '') return 0
  const n = typeof progress === 'number' ? progress : Number(progress)
  if (!Number.isFinite(n) || n <= 0) return 0
  if (n >= 100) return 100
  // 仅当值非常小的“看起来像比例”且状态接近完成时不在此处理；
  // 接口值按 0–100 百分比使用（0.5 表示 0.5%，不是 50%）
  return Math.min(100, Math.max(0, n))
}



function speedText(v?: number | string): string {
  if (v == null || v === '') return '0 B/s'
  if (typeof v === 'string') {
    // 已格式化则补 /s 或原样
    if (/\/s$/i.test(v)) return v
    if (/[KMGTkmgt]?B/.test(v)) return `${v}/s`
    const n = Number(v)
    if (!Number.isNaN(n)) return `${formatFileSize(n)}/s`
    return v
  }
  return `${formatFileSize(v)}/s`
}

function stateOf(item: DownloadTask): string {
  return localState[item.hash] ?? item.state ?? ''
}

function isDownloading(item: DownloadTask): boolean {
  return stateOf(item) === 'downloading'
}

function displayTitle(item: DownloadTask): string {
  return item.media?.title || item.name || item.title || '未知任务'
}

function formatMediaPart(
  val: number | number[] | string | undefined,
  prefix: 'S' | 'E',
): string {
  if (val == null || val === '') return ''
  if (Array.isArray(val)) {
    const nums = val.filter((n) => Number.isFinite(n))
    if (!nums.length) return ''
    const start = `${prefix}${String(nums[0]).padStart(2, '0')}`
    return nums.length > 1
      ? `${start}-${prefix}${String(nums[nums.length - 1]).padStart(2, '0')}`
      : start
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? `${prefix}${String(val).padStart(2, '0')}` : ''
  }
  const s = val.trim()
  if (!s) return ''
  return /^\d+$/.test(s) ? `${prefix}${s.padStart(2, '0')}` : s
}

/** 季集标签：优先 season_episode，否则格式化 media.season / media.episode */
function episodeLabelOf(item: DownloadTask): string {
  const direct = (item.season_episode || '').trim()
  if (direct) return direct
  const se = formatMediaPart(item.media?.season, 'S')
  const ep = formatMediaPart(item.media?.episode, 'E')
  return [se, ep].filter(Boolean).join(' ')
}

/** 体积 ↑上传 ↓下载 剩余时间 */
function speedLineOf(item: DownloadTask): string {
  const size = formatFileSize(item.size)
  const up = speedText(item.upspeed).replace(/\/s$/i, '')
  const down = speedText(item.dlspeed).replace(/\/s$/i, '')
  const left = (item.left_time || '').trim()
  return `${size}  ↑ ${up}/s  ↓ ${down}/s${left ? `  ${left}` : ''}`
}

function posterStyle(item: DownloadTask): Record<string, string> {
  const raw = item.media?.backdrop || item.media?.image || item.media?.poster || ''
  const img = raw ? resolveWallpaperUrl(raw, activeServerBaseUrl.value) : ''
  if (img) {
    return {
      backgroundImage: `url("${img}")`,
    }
  }
  return {}
}

const PROGRESS_COLORS: Record<string, string> = {
  downloading: '#4ade80',
  paused: '#fbbf24',
  error: '#f87171',
  completed: '#94a3b8',
}
function progressColorOf(item: DownloadTask): string {
  return PROGRESS_COLORS[stateOf(item)] || '#4ade80'
}

const STATUS_TEXTS: Record<string, string> = {
  downloading: '下载中',
  paused: '已暂停',
  error: '错误',
  completed: '已完成',
}
function statusTextOf(item: DownloadTask): string {
  return STATUS_TEXTS[stateOf(item)] || '未知'
}

/** 下载中 / 已暂停：只显示色点，文字放 title */
function isStatusDotOnly(item: DownloadTask): boolean {
  const s = stateOf(item)
  return s === 'downloading' || s === 'paused'
}

// 数据加载
async function loadDownloaders() {
  try {
    loadingClients.value = true
    downloaders.value = await fetchClients()
    if (downloaders.value.length > 0 && !activeDownloader.value) {
      activeDownloader.value = downloaders.value[0].name
    }
  } catch (e) {
    console.error(e)
    ElMessage.error('加载下载器配置失败')
  } finally {
    loadingClients.value = false
  }
}

async function fetchList(first = false) {
  if (!activeDownloader.value) return
  if (first) isFirstLoad.value = true
  try {
    const data = await fetchTasks(activeDownloader.value)
    downloads.value = data
    // 同步乐观状态：若服务端已一致则清除
    for (const d of data) {
      if (localState[d.hash] && localState[d.hash] === d.state) {
        delete localState[d.hash]
      }
    }
  } catch (e) {
    console.error(e)
    if (first) ElMessage.error('加载下载任务失败')
  } finally {
    if (first) isFirstLoad.value = false
  }
}

async function loadDownloads() {
  try {
    refreshing.value = true
    await fetchList(false)
  } finally {
    refreshing.value = false
  }
}

function onDownloaderChange() {
  void fetchList(true)
  startAutoRefresh()
}

function startAutoRefresh() {
  stopAutoRefresh()
  refreshTimer = setInterval(() => {
    void fetchList(false)
  }, 5000)
}
function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
}

// 任务操作
async function toggleDownload(item: DownloadTask) {
  actionLoading[item.hash] = true
  const wasDownloading = isDownloading(item)
  try {
    const ok = wasDownloading
      ? await stopDownload(item.hash, activeDownloader.value)
      : await startDownload(item.hash, activeDownloader.value)
    if (ok) {
      localState[item.hash] = wasDownloading ? 'paused' : 'downloading'
      ElMessage.success(wasDownloading ? '已暂停' : '已开始')
      void fetchList(false)
    } else {
      ElMessage.error('操作失败')
    }
  } catch (e) {
    console.error(e)
    ElMessage.error('操作失败')
  } finally {
    actionLoading[item.hash] = false
  }
}

async function deleteDownload(item: DownloadTask) {
  try {
    await confirmDelete('确定要删除这个下载任务吗？', {
      title: '确认删除',
      confirmButtonText: '确定',
    })
  } catch {
    return
  }
  actionLoading[item.hash] = true
  try {
    const ok = await deleteTask(item.hash, activeDownloader.value)
    if (ok) {
      ElMessage.success('删除成功')
      void fetchList(false)
    } else {
      ElMessage.error('删除失败')
    }
  } catch (e) {
    console.error(e)
    ElMessage.error('删除失败')
  } finally {
    actionLoading[item.hash] = false
  }
}

async function onOpenWeb() {
  const base = await getActiveBaseUrl()
  if (base) {
    try {
      await chrome.tabs.create({ url: base })
    } catch {
      window.open(base, '_blank')
    }
  } else {
    ElMessage.warning('未配置服务器地址')
  }
}

// 添加下载
const dialogTitle = computed(() => {
  if (downloadType.value === 'torrent') return '添加种子链接'
  if (downloadType.value === 'magnet') return '添加磁力链接'
  if (downloadType.value === 'site') return 'PT站种子下载'
  return '添加下载'
})
const inputLabel = computed(() => {
  if (downloadType.value === 'torrent') return '下载链接'
  if (downloadType.value === 'magnet') return '磁力链接'
  if (downloadType.value === 'site') return 'PT站种子详情页链接'
  return '链接'
})
const inputPlaceholder = computed(() => {
  if (downloadType.value === 'torrent') return '请输入种子链接，每行一个\n支持 http/https 链接'
  if (downloadType.value === 'magnet') return '请输入磁力链接，每行一个\n格式：magnet:?xt=urn:btih:...'
  if (downloadType.value === 'site') return '请输入PT站种子详情页链接，如 details.php?id=xxxxx'
  return '请输入链接'
})

function onAddDownloadCommand(command: string) {
  downloadType.value = command as DownloadType
  addDownloader.value = activeDownloader.value
  showAddDownload.value = true
  void loadDirectories()
}

async function loadDirectories() {
  try {
    directories.value = await fetchDirectories()
  } catch {
    directories.value = []
  }
}

function resetAddForm() {
  inputValue.value = ''
  downloadLabel.value = 'MOVIEPILOT'
  sitePageTitle.value = ''
  sitePageEnclosure.value = ''
  sitePageDescription.value = ''
  siteSourcePageUrl.value = ''
  savePath.value = ''
}

function extractTitleFromUrl(url: string): string {
  try {
    if (url.startsWith('magnet:?')) {
      const qs = new URLSearchParams(url.substring(8))
      const dn = qs.get('dn')
      if (dn) return decodeURIComponent(dn).replace(/[._]+/g, ' ').trim()
      return 'magnet'
    }
    const u = new URL(url)
    const path = decodeURIComponent(u.pathname || '/')
    const base = path.split('/').filter(Boolean).pop() || u.hostname
    return base.replace(/\.(torrent|txt|html?)$/i, '').replace(/[._]+/g, ' ').trim() || u.hostname
  } catch {
    return url
  }
}

function directDownloadOptions(downloader: string) {
  return {
    downloader,
    savePath: savePath.value,
    labels: downloadLabel.value || undefined,
  }
}

async function confirmDirectFallback(title: string): Promise<boolean> {
  try {
    await confirmAction(
      `MoviePilot 无法识别“${title}”的媒体信息。\n\n是否跳过媒体识别，直接将种子任务提交到下载器？`,
      {
        title: '使用直接下载',
        kind: 'warning',
        confirmButtonText: '直接提交',
        cancelButtonText: '取消',
      },
    )
    return true
  } catch {
    return false
  }
}

async function submitSiteDownload(pageUrl: string): Promise<boolean> {
  const [sites, supporting, aliases] = await Promise.all([
    fetchSites(),
    fetchSupporting(),
    loadCustomDomainAliases(),
  ])
  const site = findConfiguredSiteForUrl(pageUrl, sites, supporting, aliases)
  if (!site) throw new Error('未找到与该详情页匹配的 MoviePilot 站点配置')

  // 仅当输入框仍为悬浮按钮传入的同一详情页时，复用从该页面采集到的标题与下载链接
  const sameCapturedPage =
    !siteSourcePageUrl.value || siteSourcePageUrl.value.trim() === pageUrl.trim()
  const fallbackTitle =
    (sameCapturedPage ? sitePageTitle.value : '') || extractTitleFromUrl(pageUrl)
  const resolved = await resolveSiteTorrentForPage({
    pageUrl,
    site,
    fallbackTitle,
    pageEnclosure: sameCapturedPage ? sitePageEnclosure.value : '',
    pageDescription: sameCapturedPage ? sitePageDescription.value : '',
    fetchResources: (siteId, options) => fetchSiteResources(siteId, options),
  })
  if (!resolved.ok) {
    throw new Error(resolved.message)
  }

  const torrent = resolved.torrent
  const downloader = addDownloader.value || torrent.site_downloader || site.downloader || ''
  if (!downloader) throw new Error('未找到可用下载器')

  // 详情页直链兜底分支尚未经过站点索引元数据富化，先尝试预识别媒体信息以提升归档准确度
  if (resolved.source === 'page-enclosure' && torrent.title && torrent.title !== '未知种子') {
    try {
      const recognized = await recognizeMedia(torrent.title, torrent.description || undefined)
      if (recognized.media_info) {
        const withMedia = await addDownloadWithMedia({
          torrent_in: torrent,
          media_in: recognized.media_info,
          downloader: downloader || undefined,
          save_path: savePath.value || undefined,
        })
        if (withMedia.ok) return true
      }
    } catch {
      /* 预识别异常时继续走标准添加链路 */
    }
  }

  const res = await addDownload({
    torrent_in: torrent,
    downloader: downloader || undefined,
    save_path: savePath.value || undefined,
  })
  if (res.ok) return true

  const reason = res.message || '添加失败'
  if (!isMediaRecognitionFailure(reason)) throw new Error(reason)
  if (!(await confirmDirectFallback(torrent.title))) return false

  // MoviePilot V3 `/api/v1/download/add` 支持 `allow_unrecognized` 原生跳过识别下载；
  // 若服务端为 V2 仍返回识别失败，再回退 MoviePilotTools 插件直连下载。
  const forceAdd = await addDownload({
    torrent_in: torrent,
    downloader: downloader || undefined,
    save_path: savePath.value || undefined,
    allow_unrecognized: true,
  })
  if (forceAdd.ok) return true
  if (forceAdd.message && !isMediaRecognitionFailure(forceAdd.message)) {
    throw new Error(forceAdd.message)
  }

  const direct = torrent.enclosure.startsWith('magnet:')
    ? await directDownloadMagnet(torrent.enclosure, directDownloadOptions(downloader))
    : await directDownloadTorrentUrl(torrent.enclosure, directDownloadOptions(downloader))
  if (!direct.ok) throw new Error(direct.error || '直接下载失败')
  return true
}

async function onSubmitAdd() {
  if (!inputValue.value.trim()) {
    ElMessage.error(
      downloadType.value === 'magnet'
        ? '请填写至少一个磁力链接'
        : downloadType.value === 'site'
          ? '请填写PT站种子详情页链接'
          : '请填写至少一个种子链接',
    )
    return
  }
  if (!addDownloader.value) {
    ElMessage.error('请选择下载器')
    return
  }
  if (!savePath.value) {
    ElMessage.error('请选择下载目录')
    return
  }
  submitting.value = true
  try {
    if (downloadType.value === 'site') {
      if (!(await submitSiteDownload(inputValue.value.trim()))) return
    } else {
      const lines = inputValue.value
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
      let allOk = true
      for (const url of lines) {
        const title = extractTitleFromUrl(url)
        try {
          const res = downloadType.value === 'magnet'
            ? await directDownloadMagnet(url, directDownloadOptions(addDownloader.value))
            : await directDownloadTorrentUrl(url, directDownloadOptions(addDownloader.value))
          if (!res.ok) throw new Error(res.error || '未知错误')
        } catch (error) {
          allOk = false
          const message = error instanceof Error ? error.message : '未知错误'
          ElMessage.error(`添加下载: ${title} 失败: ${message}`)
        }
      }
      if (!allOk) {
        ElMessage.warning('部分下载任务提交失败')
        return
      }
    }
    ElMessage.success('已提交下载任务')
    showAddDownload.value = false
    resetAddForm()
    void fetchList(false)
  } catch (e) {
    console.error(e)
    ElMessage.error(e instanceof Error ? e.message : '提交失败')
  } finally {
    submitting.value = false
  }
}

watch(
  () => activeDownloader.value,
  () => {
    if (activeDownloader.value) {
      void fetchList(true)
      startAutoRefresh()
    }
  },
)

onMounted(async () => {
  activeServerBaseUrl.value = (await getActiveBaseUrl()) || ''
  await loadDownloaders()
  if (activeDownloader.value) {
    await fetchList(true)
    startAutoRefresh()
  }
  // 消费 pending 路由（PT 悬浮按钮入口）
  try {
    type PendingRoute =
      | string
      | {
          path?: string
          query?: {
            from?: string
            url?: string
            title?: string
            enclosure?: string
            description?: string
          }
        }
    const route = (await storageGet<PendingRoute>(STORAGE_KEYS.PENDING_ROUTE)) as PendingRoute | null
    // 兼容仅字符串 'downloads' 的历史格式
    const isDownloads =
      route === 'downloads' ||
      (typeof route === 'object' &&
        route &&
        (route.path === 'downloads' || route.path === '/download'))
    if (isDownloads) {
      downloadType.value = 'site'
      const queryUrl =
        typeof route === 'object' && route?.query?.url ? String(route.query.url) : ''
      if (queryUrl) {
        inputValue.value = queryUrl
        siteSourcePageUrl.value = queryUrl
      }
      const titleFromRoute =
        typeof route === 'object' && route?.query?.title ? String(route.query.title) : ''
      const titleStored = (await storageGet<string>(STORAGE_KEYS.PT_DOWNLOAD_TITLE)) || ''
      sitePageTitle.value = (titleFromRoute || titleStored).trim()
      sitePageEnclosure.value =
        typeof route === 'object' && route?.query?.enclosure
          ? String(route.query.enclosure).trim()
          : ''
      sitePageDescription.value =
        typeof route === 'object' && route?.query?.description
          ? String(route.query.description).trim()
          : ''
      showAddDownload.value = true
      addDownloader.value = activeDownloader.value
      void loadDirectories()
      await storageRemove(STORAGE_KEYS.PENDING_ROUTE)
      await storageRemove(STORAGE_KEYS.PT_DOWNLOAD_TITLE)
    }
  } catch {
    /* 待打开路由读取失败时保留下载列表。 */
  }
})

onUnmounted(() => {
  stopAutoRefresh()
})
</script>

<style scoped src="../styles/views/downloads.css"></style>
