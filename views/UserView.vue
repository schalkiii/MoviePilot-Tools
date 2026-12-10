<template>
  <div class="user-root">
    <template v-if="loading">
      <!-- 页面依次显示用户卡、账号管理和综合信息。 -->
      <div class="user-loading-card">
        <div class="user-loading-profile">
          <div class="user-loading-avatar user-loading-shimmer"></div>
          <div class="user-loading-meta">
            <div class="user-loading-name-line">
              <div class="user-loading-line name user-loading-shimmer"></div>
              <div class="user-loading-edit user-loading-shimmer"></div>
              <div class="user-loading-spacer"></div>
              <div class="user-loading-button user-loading-shimmer"></div>
            </div>
            <div class="user-loading-badges">
              <div class="user-loading-badge user-loading-shimmer"></div>
              <div class="user-loading-badge user-loading-shimmer"></div>
            </div>
          </div>
        </div>
        <div class="user-loading-divider"></div>
        <div class="user-loading-email-row">
          <div class="user-loading-email user-loading-shimmer"></div>
          <div class="user-loading-perm-tags">
            <div class="user-loading-perm user-loading-shimmer"></div>
            <div class="user-loading-perm user-loading-shimmer"></div>
          </div>
        </div>
        <div class="user-loading-sub-stats">
          <div class="user-loading-sub-stat">
            <div class="user-loading-icon user-loading-shimmer"></div>
            <div class="user-loading-sub-text">
              <div class="user-loading-line count user-loading-shimmer"></div>
              <div class="user-loading-line label user-loading-shimmer"></div>
            </div>
          </div>
          <div class="user-loading-sub-stat">
            <div class="user-loading-icon user-loading-shimmer"></div>
            <div class="user-loading-sub-text">
              <div class="user-loading-line count user-loading-shimmer"></div>
              <div class="user-loading-line label user-loading-shimmer"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="user-loading-account-card">
        <div class="user-loading-account-head">
          <div class="user-loading-account-title-wrap">
            <div class="user-loading-line account-title user-loading-shimmer"></div>
            <div class="user-loading-account-count user-loading-shimmer"></div>
          </div>
          <div class="user-loading-account-add user-loading-shimmer"></div>
        </div>
        <div class="user-loading-account-list">
          <div v-for="item in 2" :key="`acc-${item}`" class="user-loading-account-row">
            <div class="user-loading-account-avatar user-loading-shimmer"></div>
            <div class="user-loading-account-meta">
              <div class="user-loading-account-name-line">
                <div class="user-loading-line account-name user-loading-shimmer"></div>
                <div class="user-loading-account-tag user-loading-shimmer"></div>
              </div>
              <div class="user-loading-line account-sub user-loading-shimmer"></div>
            </div>
            <div class="user-loading-account-actions">
              <div class="user-loading-account-dot user-loading-shimmer"></div>
              <div class="user-loading-account-action user-loading-shimmer"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="user-loading-info-card">
        <div class="user-loading-stats-grid">
          <div v-for="item in 4" :key="item" class="user-loading-stat">
            <div class="user-loading-line stat-num user-loading-shimmer"></div>
            <div class="user-loading-line stat-label user-loading-shimmer"></div>
          </div>
        </div>
        <div class="user-loading-divider"></div>
        <div class="user-loading-version-title user-loading-shimmer"></div>
        <div class="user-loading-version-list">
          <div v-for="item in 4" :key="`v-${item}`" class="user-loading-version-item">
            <div class="user-loading-line version-label user-loading-shimmer"></div>
            <div class="user-loading-line version-value user-loading-shimmer"></div>
          </div>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="user-card">
        <div class="top">
          <div class="left">
            <div class="avatar-box">
              <div v-if="user?.is_superuser" class="crown">
                <svg viewBox="0 0 24 24" width="20" height="20"><path :d="mdiCrown" /></svg>
              </div>
              <el-avatar :size="56" :src="user?.avatar || ''" shape="square" class="avatar-squared">
                {{ initials }}
              </el-avatar>
            </div>
            <div class="meta">
              <div class="name-line">
                <div class="name">{{ displayName }}</div>
                <el-button link class="edit" title="编辑" @click="openEdit">
                  <svg viewBox="0 0 24 24" width="16" height="16"><path :d="mdiPencil" /></svg>
                </el-button>
                <div class="spacer"></div>
                <button type="button" class="logout-btn" title="注销" @click="onLogout">
                  <svg viewBox="0 0 24 24" width="16" height="16" class="power"><path :d="mdiPowerStandby" /></svg>
                  <span>注销</span>
                </button>
              </div>
              <div class="badges">
                <el-tag v-if="user?.is_superuser" size="small" type="danger" effect="plain">管理员</el-tag>
                <el-tag v-else size="small" type="info" effect="plain">普通用户</el-tag>
                <el-tag v-if="user?.is_active !== false" size="small" type="success" effect="plain">激活</el-tag>
              </div>
            </div>
          </div>
        </div>
        <div class="divider"></div>
        <div class="email-row">
          <div class="email">
            <svg viewBox="0 0 24 24" width="16" height="16" class="mail"><path :d="mdiEmailOutline" /></svg>
            <span>{{ user?.email || '未填写邮箱' }}</span>
          </div>
          <!-- 普通用户：仅展示已启用权限分类标签 -->
          <div v-if="showPermissionSection && enabledPermissionTags.length" class="perm-tags">
            <span
              v-for="tag in enabledPermissionTags"
              :key="tag.key"
              class="perm-tag"
              :class="`perm-tag--${tag.key}`"
              :title="tag.desc"
            >
              {{ tag.label }}
            </span>
          </div>
        </div>

        <div class="sub-stats">
          <div class="stat-row movie">
            <span class="bubble">
              <svg viewBox="0 0 24 24" width="16" height="16"><path :d="mdiMovieOutline" /></svg>
            </span>
            <div class="stat-text">
              <div class="num">{{ movieCount }}</div>
              <div class="label">电影订阅</div>
            </div>
          </div>
          <div class="stat-row tv">
            <span class="bubble">
              <svg viewBox="0 0 24 24" width="16" height="16"><path :d="mdiTelevisionClassic" /></svg>
            </span>
            <div class="stat-text">
              <div class="num">{{ tvCount }}</div>
              <div class="label">剧集订阅</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 多账号：切换 / 添加 / 移除 -->
      <div v-if="accounts.length" class="account-card">
        <div class="account-card-head">
          <div class="account-card-title-wrap">
            <span class="account-card-title">账号管理</span>
            <span class="account-card-count">{{ accounts.length }}</span>
          </div>
          <button type="button" class="account-add-btn" @click="onAddAccount">
            <span class="account-add-plus">+</span>
            添加账号
          </button>
        </div>
        <div class="account-list">
          <div
            v-for="acc in accounts"
            :key="acc.id"
            class="account-row"
            :class="{
              active: acc.isActive,
              busy: switchingId === acc.id,
            }"
          >
            <button
              type="button"
              class="account-main"
              :disabled="acc.isActive || !!switchingId"
              :title="acc.isActive ? '当前账号' : '切换到此账号'"
              @click="onSwitchAccount(acc.id)"
            >
              <span class="account-avatar" :class="{ 'has-img': !!acc.avatar }">
                <img v-if="acc.avatar" :src="acc.avatar" alt="" />
                <span v-else>{{ (acc.userName || acc.username || '?').charAt(0).toUpperCase() }}</span>
              </span>
              <span class="account-meta">
                <span class="account-name-line">
                  <span class="account-name">{{ acc.userName || acc.username || acc.label }}</span>
                  <span class="account-role-tags">
                    <el-tag v-if="acc.superUser" size="small" type="danger" effect="plain">管理员</el-tag>
                    <el-tag v-else size="small" type="info" effect="plain">普通用户</el-tag>
                  </span>
                </span>
                <span class="account-sub" :title="hostOf(acc.baseURL)">
                  {{ acc.serverName || hostOf(acc.baseURL) }}
                </span>
              </span>
            </button>
            <div class="account-actions">
              <span
                v-if="acc.isActive"
                class="account-status-dot"
                title="当前账号"
                aria-label="当前账号"
              />
              <button
                v-else
                type="button"
                class="account-switch"
                :class="{ busy: switchingId === acc.id }"
                :title="switchingId === acc.id ? '切换中' : '切换到此账号'"
                :disabled="!!switchingId"
                @click="onSwitchAccount(acc.id)"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path :d="mdiSwapHorizontal" />
                </svg>
              </button>
              <button
                type="button"
                class="account-remove"
                title="删除此账号"
                :disabled="removingId === acc.id || !!switchingId"
                @click="onRemoveAccount(acc)"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path :d="mdiDelete" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="comprehensive-info">
        <div class="comprehensive-card">
          <div class="stats-section">
            <div class="stats-grid">
              <div class="stat-item stat-supporting">
                <div class="stat-num">{{ stats.supportingSites }}</div>
                <div class="stat-label">已适配站点</div>
              </div>
              <div class="stat-item stat-config">
                <div class="stat-num">{{ stats.configSites }}</div>
                <div class="stat-label">已配置站点</div>
              </div>
              <div class="stat-item stat-cookie">
                <div class="stat-num">{{ stats.cookieCount }}</div>
                <div class="stat-label">Cookie数</div>
              </div>
              <div class="stat-item stat-pending">
                <div class="stat-num">{{ stats.pending }}</div>
                <div class="stat-label">待更新</div>
              </div>
            </div>
          </div>
          <div class="divider"></div>
          <div class="version-section">
            <div class="version-title">MoviePilot 版本信息</div>
            <div class="version-list">
              <div class="version-item">
                <span class="version-label">软件版本：</span>
                <span
                  class="version-value"
                  :class="{ 'is-outdated': systemVersionDisplay.outdated }"
                  :title="systemVersionDisplay.outdated ? '当前非最新版本' : undefined"
                >
                  <template v-if="systemVersionDisplay.outdated">
                    <span class="version-current">{{ systemVersionDisplay.current }}</span>
                    <span class="version-arrow" aria-hidden="true">
                      <svg viewBox="0 0 16 16" width="12" height="12">
                        <path
                          d="M3 8h8M8 4.5 11.5 8 8 11.5"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="1.6"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                    </span>
                    <span class="version-latest">{{ systemVersionDisplay.latest }}</span>
                  </template>
                  <template v-else>{{ systemVersionDisplay.text }}</template>
                </span>
              </div>
              <div class="version-item">
                <span class="version-label">前端版本：</span>
                <span
                  class="version-value"
                  :class="{ 'is-outdated': frontendVersionDisplay.outdated }"
                  :title="frontendVersionDisplay.outdated ? '当前非最新版本' : undefined"
                >
                  <template v-if="frontendVersionDisplay.outdated">
                    <span class="version-current">{{ frontendVersionDisplay.current }}</span>
                    <span class="version-arrow" aria-hidden="true">
                      <svg viewBox="0 0 16 16" width="12" height="12">
                        <path
                          d="M3 8h8M8 4.5 11.5 8 8 11.5"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="1.6"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                    </span>
                    <span class="version-latest">{{ frontendVersionDisplay.latest }}</span>
                  </template>
                  <template v-else>{{ frontendVersionDisplay.text }}</template>
                </span>
              </div>
              <div class="version-item">
                <span class="version-label">认证资源版本：</span>
                <span class="version-value">{{ stats.authVersion || '-' }}</span>
              </div>
              <div class="version-item">
                <span class="version-label">站点资源版本：</span>
                <span class="version-value">{{ stats.indexerVersion || '-' }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <el-dialog v-model="dialogVisible" title="编辑资料" width="92%" align-center>
      <el-form :model="edit" label-width="64px">
        <el-form-item label="用户名">
          <el-input v-model="edit.name" />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input v-model="edit.email" placeholder="可选" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button size="small" @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" size="small" :loading="saving" @click="onSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import {
  mdiCrown,
  mdiPencil,
  mdiPowerStandby,
  mdiEmailOutline,
  mdiMovieOutline,
  mdiTelevisionClassic,
  mdiDelete,
  mdiSwapHorizontal,
} from '@mdi/js'
import {
  loadUser,
  updateCurrentUserProfile,
  fetchSystemEnv,
  fetchPublicSystemGlobal,
  unwrapSystemEnv,
  extractGithubToken,
  fetchLatestSoftwareVersion,
  fetchLatestFrontendVersion,
  formatVersionWithLatest,
} from '../services/user'
import { maybeFetchDailyWallpaper } from '../core/theme'
import { fetchSites, fetchSupporting, hasCookieDiff, hasUADiff } from '../services/site-manage'
import {
  logout,
  listAccounts,
  switchAccount,
  removeAccount,
  type MpAccountPublic,
} from '../services/auth'
import { api } from '../core/http'
import { appState } from '../core/state'
import type { UserInfo } from '../core/types'
import { getDomainCookies } from '../utils/cookie'
import { ElMessage, confirmAction } from '../utils/ui'
import { getUserInfo } from '../services/auth'
import { maskBaseUrl } from '../utils/url'

const loading = ref(true)
const user = ref<UserInfo | null>(null)
const movieCount = ref(0)
const tvCount = ref(0)
const dialogVisible = ref(false)
const saving = ref(false)
const edit = reactive({ name: '', email: '' })
const accounts = ref<MpAccountPublic[]>([])
const switchingId = ref<string | null>(null)
const removingId = ref<string | null>(null)
/** 登录会话缓存的权限（/user/current 无 permissions 时兜底） */
const sessionPermissions = ref<Record<string, unknown> | null>(null)

type PermCategoryKey = 'discovery' | 'search' | 'subscribe' | 'manage'

/** 用户编辑对话框支持的权限项目。 */
const PERM_CATEGORY: Array<{ key: PermCategoryKey; label: string; desc: string }> = [
  { key: 'discovery', label: '发现', desc: '访问推荐和探索功能' },
  { key: 'search', label: '搜索', desc: '搜索站点资源和添加下载' },
  { key: 'subscribe', label: '订阅', desc: '管理电影和电视剧订阅' },
  { key: 'manage', label: '管理', desc: '访问下载管理和站点管理等功能' },
]

/** 账号列表仅展示脱敏域名，完整地址不直出 UI */
function hostOf(url: string): string {
  return maskBaseUrl(url)
}

function asPermRecord(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return raw as Record<string, unknown>
}

const resolvedPermissions = computed(() => {
  const fromUser = asPermRecord(user.value?.permissions)
  const fromSession = asPermRecord(sessionPermissions.value)
  // 接口字段优先，会话缓存补缺
  return { ...fromSession, ...fromUser }
})

const showPermissionSection = computed(() => !!user.value && user.value.is_superuser !== true)

function isCategoryEnabled(key: PermCategoryKey, perms: Record<string, unknown>): boolean {
  // 默认启用 discovery、search 和 subscribe 权限，manage 权限默认关闭。
  if (typeof perms[key] === 'boolean') return !!perms[key]
  return key !== 'manage'
}

/** 仅展示已启用的权限分类标签（发现 / 搜索 / 订阅 / 管理） */
const enabledPermissionTags = computed(() => {
  const perms = resolvedPermissions.value
  return PERM_CATEGORY.filter((c) => isCategoryEnabled(c.key, perms)).map((c) => ({
    key: c.key,
    label: c.label,
    desc: c.desc,
  }))
})

async function refreshAccounts(): Promise<void> {
  try {
    accounts.value = await listAccounts()
  } catch {
    accounts.value = []
  }
}

async function loadSessionPermissions(): Promise<void> {
  try {
    const info = await getUserInfo()
    sessionPermissions.value = (info?.permissions as Record<string, unknown>) || null
  } catch {
    sessionPermissions.value = null
  }
}

const stats = reactive({
  supportingSites: 0,
  configSites: 0,
  cookieCount: 0,
  pending: 0,
  systemVersion: '',
  /** GitHub 最新软件版本（/system/versions） */
  systemLatestVersion: '',
  /** 当前前端版本（env.FRONTEND_VERSION） */
  frontendVersion: '',
  /** GitHub MoviePilot-Frontend releases 最新 tag */
  frontendLatestVersion: '',
  authVersion: '',
  indexerVersion: '',
})

const displayName = computed(() => user.value?.name || '用户')
const initials = computed(() => displayName.value.charAt(0).toUpperCase() || 'U')

/** 软件版本展示：最新则仅当前；落后则 `当前→最新` */
const systemVersionDisplay = computed(() =>
  formatVersionWithLatest(stats.systemVersion, stats.systemLatestVersion),
)

/** 前端版本展示：同上 */
const frontendVersionDisplay = computed(() =>
  formatVersionWithLatest(stats.frontendVersion, stats.frontendLatestVersion),
)

async function fetchSubscriptions(name: string): Promise<void> {
  try {
    const res = await api.get<unknown>(
      `/api/v1/subscribe/user/${encodeURIComponent(name)}`,
    )
    const payload = res.data as { success?: boolean; data?: unknown } | null
    const list: Array<{ type?: string }> =
      res.ok && Array.isArray(res.data)
        ? (res.data as Array<{ type?: string }>)
        : res.ok && payload?.success !== false && Array.isArray(payload?.data)
          ? (payload.data as Array<{ type?: string }>)
          : []
    movieCount.value = list.filter((it) => it.type === '电影').length
    tvCount.value = list.filter((it) => it.type === '电视剧').length
  } catch {
    movieCount.value = 0
    tvCount.value = 0
  }
}

async function fetchSiteStats(): Promise<void> {
  try {
    const [sites, supporting] = await Promise.all([fetchSites(), fetchSupporting()])
    const real = sites.filter((s) => s.id && s.id > 0)
    stats.supportingSites = Object.keys(supporting).length
    stats.configSites = real.length
    stats.cookieCount = real.filter((s) => !!(s.cookie && s.cookie.trim())).length

    const ua = navigator.userAgent
    let pending = 0
    await Promise.all(
      real.map(async (s) => {
        try {
          const bc = await getDomainCookies(s.url || '')
          if (hasCookieDiff(s.cookie, bc) || hasUADiff(s.ua, ua)) pending++
        } catch {
          /* 单个站点 Cookie 读取失败时不计入待同步数量。 */
        }
      }),
    )
    stats.pending = pending
  } catch {
    stats.supportingSites = 0
    stats.configSites = 0
    stats.cookieCount = 0
    stats.pending = 0
  }
}

/** 仅内存持有，供后台版本检查使用，不落盘 */
let githubTokenMem = ''

/** 主路径：当前版本字段（管理员读 /system/env，普通用户回退 /system/global） */
async function loadEnvBasics(): Promise<void> {
  try {
    const env = await fetchSystemEnv()
    const data = unwrapSystemEnv(env) as Record<string, string> | null
    if (data) {
      stats.systemVersion = data.VERSION || data.BACKEND_VERSION || ''
      stats.frontendVersion = data.FRONTEND_VERSION || ''
      stats.authVersion = data.AUTH_VERSION || ''
      stats.indexerVersion = data.INDEXER_VERSION || ''
    }
    if (!stats.systemVersion || !stats.frontendVersion) {
      const pub = (await fetchPublicSystemGlobal()) as Record<string, string> | null
      if (pub) {
        stats.systemVersion = stats.systemVersion || pub.BACKEND_VERSION || pub.VERSION || ''
        stats.frontendVersion = stats.frontendVersion || pub.FRONTEND_VERSION || ''
      }
    }
    githubTokenMem = extractGithubToken(env)
  } catch {
    githubTokenMem = ''
  }
}

/** 次路径：GitHub 最新版（缓存/超时，失败只显示当前版本） */
async function loadLatestVersions(): Promise<void> {
  try {
    const [latestSoftware, latestFrontend] = await Promise.all([
      fetchLatestSoftwareVersion(stats.systemVersion),
      fetchLatestFrontendVersion(githubTokenMem, stats.frontendVersion),
    ])
    stats.systemLatestVersion = latestSoftware || ''
    stats.frontendLatestVersion = latestFrontend || ''
  } catch {
    /* 最新版本查询失败时保留当前版本展示。 */
  }
}

/** 主信息就绪后的后台补齐：订阅 / 站点统计 / 最新版本 */
async function loadSecondary(): Promise<void> {
  const name = user.value?.name
  await Promise.all([
    name ? fetchSubscriptions(name) : Promise.resolve(),
    fetchSiteStats(),
    loadLatestVersions(),
  ])
}

async function refreshAll(): Promise<void> {
  loading.value = true
  try {
    // 主路径：只等用户/账号/当前版本，尽快结束 skeleton
    await Promise.all([
      loadUser(),
      refreshAccounts(),
      loadSessionPermissions(),
      loadEnvBasics(),
    ])
    user.value = appState.user
  } catch {
    ElMessage.error('数据加载失败')
  } finally {
    loading.value = false
  }
  // 次路径：不阻塞首屏；订阅数/站点统计/GitHub 最新版后台写入
  void loadSecondary()
}

function onAddAccount(): void {
  // 退回登录页添加新账号（不清除账号库）；强制打开「重新登录」表单而非快捷登录
  appState.preferLoginForm = true
  appState.loggedIn = false
  appState.unlocked = false
  appState.user = null
}

async function onSwitchAccount(id: string): Promise<void> {
  if (switchingId.value) return
  switchingId.value = id
  try {
    const res = await switchAccount(id)
    if (!res.success) {
      ElMessage.error(res.message ?? '切换失败')
      return
    }
    ElMessage.success('已切换账号')
    void maybeFetchDailyWallpaper(false)
    await refreshAll()
  } finally {
    switchingId.value = null
  }
}

async function onRemoveAccount(acc: MpAccountPublic): Promise<void> {
  try {
    await confirmAction(`确定移除账号「${acc.label || acc.username}」？将删除本地保存的密码。`, {
      title: '移除账号',
      kind: 'danger',
      confirmButtonText: '移除',
    })
  } catch {
    return
  }
  removingId.value = acc.id
  try {
    const wasActive = acc.isActive
    await removeAccount(acc.id)
    if (wasActive) {
      appState.loggedIn = false
      appState.unlocked = false
      appState.user = null
      ElMessage.success('已移除当前账号')
      return
    }
    await refreshAccounts()
    ElMessage.success('已移除账号')
  } finally {
    removingId.value = null
  }
}

function openEdit(): void {
  if (!user.value) return
  edit.name = user.value.name
  edit.email = user.value.email ?? ''
  dialogVisible.value = true
}

async function onSave(): Promise<void> {
  if (!edit.name) {
    ElMessage.warning('用户名不能为空')
    return
  }
  saving.value = true
  try {
    const outcome = await updateCurrentUserProfile(
      { name: edit.name, email: edit.email },
      user.value,
    )
    if (outcome.ok) {
      ElMessage.success('已保存')
      dialogVisible.value = false
      await loadUser()
      user.value = appState.user
    } else {
      ElMessage.error(outcome.message || '保存失败')
    }
  } finally {
    saving.value = false
  }
}

async function onLogout(): Promise<void> {
  try {
    await confirmAction('确定退出当前账号吗？本地仍保留该账号密码，可在登录页再次切换。', {
      title: '注销确认',
      kind: 'warning',
      confirmButtonText: '退出',
    })
  } catch {
    return
  }
  await logout()
  appState.loggedIn = false
  appState.unlocked = false
  appState.user = null
  ElMessage.success('已退出当前账号')
}

onMounted(refreshAll)
</script>

<style scoped src="../styles/views/user.css"></style>
