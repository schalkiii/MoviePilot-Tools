<template>
  <div class="site-manage">
    <!-- 统计面板 -->
    <div class="sm-stats">
      <div class="sm-stat sm-stat--supporting">
        <div class="sm-stat-num">{{ supportingCount }}</div>
        <div class="sm-stat-label">已适配</div>
      </div>
      <div class="sm-stat sm-stat--config">
        <div class="sm-stat-num">{{ configuredCount }}</div>
        <div class="sm-stat-label">已配置</div>
      </div>
      <div class="sm-stat sm-stat--filtered">
        <div class="sm-stat-num">{{ filteredSites.length }}</div>
        <div class="sm-stat-label">过滤后</div>
      </div>
      <div class="sm-stat sm-stat--pending">
        <div class="sm-stat-num">{{ pendingCount }}</div>
        <div class="sm-stat-label">待更新</div>
      </div>
    </div>

    <!-- 工具栏 -->
    <div class="sm-toolbar">
      <div class="sm-filters">
        <el-checkbox v-model="filters.browser" @change="onFilterChange">浏览器</el-checkbox>
        <el-checkbox v-model="filters.server" @change="onFilterChange">服务器</el-checkbox>
        <el-checkbox v-model="filters.cookieDiff" @change="onFilterChange">CK差异</el-checkbox>
        <el-checkbox v-model="filters.uaDiff" @change="onFilterChange">UA差异</el-checkbox>
        <el-checkbox v-model="filters.notLoggedIn" @change="onFilterChange">未登录</el-checkbox>
        <el-checkbox v-model="filters.notAdded" @change="onFilterChange">未添加</el-checkbox>
        <el-checkbox v-model="filters.notOwned" @change="onFilterChange">未拥有</el-checkbox>
      </div>
      <div class="sm-search-row">
        <el-input
          v-model="siteSearch"
          size="small"
          clearable
          class="sm-search-input"
          placeholder="搜索站点..."
          aria-label="搜索当前筛选结果中的站点"
        >
          <template #prefix>
            <svg viewBox="0 0 24 24" class="sm-search-icon"><path :d="mdiMagnify" /></svg>
          </template>
        </el-input>
        <el-button size="small" type="primary" class="sm-add-site-btn" title="添加站点" @click="openCreate">
          <svg viewBox="0 0 24 24" class="sm-btn-icon"><path :d="mdiPlus" /></svg>添加站点
        </el-button>
      </div>
      <div class="sm-tools">
        <el-button
          size="small"
          class="sm-tool-btn"
          title="一键打开所有站点"
          :disabled="!filteredSites.length"
          @click="openAll"
        >
          <svg viewBox="0 0 24 24" class="sm-btn-icon"><path :d="mdiOpenInNew" /></svg>打开
        </el-button>
        <el-button size="small" class="sm-tool-btn" title="刷新站点数据" :disabled="loading" @click="refresh">
          <svg viewBox="0 0 24 24" class="sm-btn-icon" :class="{ 'sm-spin': loading }"><path :d="mdiRefresh" /></svg>刷新
        </el-button>
        <el-button
          size="small"
          class="sm-tool-btn"
          title="一键将服务器Cookie覆盖到浏览器"
          type="danger"
          :disabled="!canOverwrite"
          @click="overwriteAll"
        >
          <svg viewBox="0 0 24 24" class="sm-btn-icon"><path :d="mdiCookie" /></svg>覆盖
        </el-button>
        <el-button
          size="small"
          class="sm-tool-btn"
          title="一键更新Cookie和UserAgent到服务器"
          type="primary"
          :disabled="!canUpdate"
          @click="updateAll"
        >
          <svg viewBox="0 0 24 24" class="sm-btn-icon"><path :d="mdiUpload" /></svg>更新
        </el-button>
        <el-button size="small" class="sm-tool-btn" title="查看同步进度与日志" @click="openSyncLog">
          <svg viewBox="0 0 24 24" class="sm-btn-icon"><path :d="mdiTextBoxOutline" /></svg>日志
        </el-button>
      </div>
    </div>

    <el-skeleton v-if="loading" :rows="6" animated />
    <el-result v-else-if="error" icon="error" title="加载失败" :sub-title="error">
      <template #extra>
        <el-button type="primary" size="small" @click="load">重试</el-button>
      </template>
    </el-result>
    <el-empty v-else-if="!filteredSites.length" description="暂无匹配的站点" />

    <div v-else class="sm-list">
      <div
        v-for="site in visibleSites"
        :key="siteRowKey(site)"
        class="sm-card"
        :class="{
          'sm-card--disabled': site.isDisabled,
          'sm-card--inactive': !site.is_active,
        }"
      >
        <div class="sm-card-head">
          <div
            class="sm-avatar"
            :class="{ 'has-icon': !!siteIconKey(site) }"
            :style="siteIconKey(site) ? undefined : { background: avatarBg(site) }"
          >
            <img
              v-if="siteIconKey(site)"
              :src="siteIconKey(site)!"
              class="sm-icon-img"
              alt=""
              @error="onIconError"
            />
            <span v-else>{{ avatarChar(site) }}</span>
          </div>
          <div class="sm-title">
            <div class="sm-name" :title="site.name || site.domain">
              {{ site.name || site.domain }}
            </div>
            <div
              class="sm-domain"
              :title="site.url || site.domain"
              @click="openLink(site.url || (site.domain ? `https://${site.domain}` : ''))"
            >
              <svg viewBox="0 0 24 24" width="9" height="9" class="sm-domain-icon">
                <path :d="mdiOpenInNew" />
              </svg>
              {{ site.domain || hostnameOf(site.url || '') }}
            </div>
          </div>
          <div v-if="cardTags(site).length" class="sm-card-head-tags">
            <span
              v-for="t in cardTags(site)"
              :key="t.text"
              class="sm-tag"
              :class="t.cls"
              >{{ t.text }}</span
            >
          </div>
        </div>

        <div class="sm-card-bottom">
          <div class="sm-actions">
            <el-button
              v-if="showOverwrite(site)"
              size="small"
              class="sm-act-btn sm-act-overwrite"
              title="将服务器 Cookie 覆盖到浏览器"
              @click="doOverwrite(site)"
            >
              <svg viewBox="0 0 24 24" width="10" height="10"><path :d="mdiDownload" /></svg>覆盖
            </el-button>
            <el-button
              v-if="showUpdate(site)"
              size="small"
              class="sm-act-btn sm-act-update"
              title="更新 Cookie 和 User-Agent 到服务器"
              @click="doUpdate(site)"
            >
              <svg viewBox="0 0 24 24" width="10" height="10"><path :d="mdiUpload" /></svg>更新
            </el-button>
            <el-button
              v-if="showUpdateUA(site)"
              size="small"
              class="sm-act-btn sm-act-update"
              title="更新 User-Agent 到服务器"
              @click="doUpdate(site)"
            >
              <svg viewBox="0 0 24 24" width="10" height="10"><path :d="mdiUpload" /></svg>更新UA
            </el-button>
            <el-button
              v-if="showLogin(site)"
              size="small"
              class="sm-act-btn sm-act-login"
              title="前往站点登录"
              @click="doLogin(site)"
            >
              <svg viewBox="0 0 24 24" width="10" height="10"><path :d="mdiLock" /></svg>登录
            </el-button>
            <el-button
              v-if="showAdd(site)"
              size="small"
              class="sm-act-btn sm-act-add"
              title="添加站点"
              @click="openAddForSite(site)"
            >
              <svg viewBox="0 0 24 24" width="10" height="10"><path :d="mdiPlus" /></svg>添加
            </el-button>
          </div>
          <div class="sm-more-wrap">
            <el-dropdown
              trigger="click"
              popper-class="sm-site-dropdown"
              @command="(c: string) => onMenu(c, site)"
            >
              <button type="button" class="sm-more" title="更多操作">
                <svg viewBox="0 0 24 24" width="13" height="13"><path :d="mdiDotsVertical" /></svg>
              </button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-if="site.id && site.id > 0" command="addDomainAlias">
                    <div class="dropdown-item-content">
                      <svg viewBox="0 0 24 24" width="13" height="13" class="mr-1"><path :d="mdiWeb" /></svg>备用域名
                    </div>
                  </el-dropdown-item>
                  <el-dropdown-item v-if="isPureNotOwned(site)" command="visit">
                    <div class="dropdown-item-content">
                      <svg viewBox="0 0 24 24" width="13" height="13" class="mr-1"><path :d="mdiOpenInNew" /></svg>访问站点
                    </div>
                  </el-dropdown-item>
                  <el-dropdown-item v-if="site.id && site.id > 0" command="test">
                    <div class="dropdown-item-content">
                      <svg viewBox="0 0 24 24" width="13" height="13" class="mr-1"><path :d="mdiWifi" /></svg>测试连接
                    </div>
                  </el-dropdown-item>
                  <el-dropdown-item v-if="site.id && site.id > 0" command="edit">
                    <div class="dropdown-item-content">
                      <svg viewBox="0 0 24 24" width="13" height="13" class="mr-1"><path :d="mdiPencil" /></svg>编辑站点
                    </div>
                  </el-dropdown-item>
                  <el-dropdown-item v-if="site.id && site.id > 0" command="toggleDisable">
                    <div class="dropdown-item-content">
                      <svg viewBox="0 0 24 24" width="13" height="13" class="mr-1"><path :d="mdiUpload" /></svg>
                      {{ site.isDisabled ? '开启站点' : '禁用站点' }}
                    </div>
                  </el-dropdown-item>
                  <el-dropdown-item v-if="site.id && site.id > 0" command="toggleUpdateDisable">
                    <div class="dropdown-item-content">
                      <svg viewBox="0 0 24 24" width="13" height="13" class="mr-1"><path :d="mdiUploadOff" /></svg>
                      {{ site.isUpdateDisabled ? '启用一键更新' : '禁用一键更新' }}
                    </div>
                  </el-dropdown-item>
                  <el-dropdown-item
                    v-if="site.id && site.id > 0"
                    command="delete"
                    divided
                    class="delete-menu-item"
                  >
                    <div class="dropdown-item-content text-danger">
                      <svg viewBox="0 0 24 24" width="13" height="13" class="mr-1"><path :d="mdiDelete" /></svg>删除站点
                    </div>
                  </el-dropdown-item>
                  <el-dropdown-item
                    v-if="showClearCookie(site)"
                    command="clearCookie"
                    :divided="!!(site.id && site.id > 0)"
                    class="delete-menu-item"
                  >
                    <div class="dropdown-item-content text-danger">
                      <svg viewBox="0 0 24 24" width="13" height="13" class="mr-1"><path :d="mdiCookie" /></svg>删除浏览器Cookie
                    </div>
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </div>
      </div>
      <div
        v-if="visibleSites.length < filteredSites.length"
        ref="siteListSentinelRef"
        class="sm-load-sentinel"
      />
    </div>

    <!-- 添加/编辑站点：仅覆盖主内容区，保留侧栏与顶栏 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editing ? '编辑站点' : '添加站点'"
      width="100%"
      class="site-dialog"
      modal-class="site-dialog-modal"
      append-to-body
      destroy-on-close
      :show-close="true"
      :close-on-click-modal="false"
      :fullscreen="true"
      @opened="onDialogOpened"
      @closed="resetForm"
    >
      <div class="dialog-content">
        <el-form :model="form" label-width="0" class="site-form">
          <div class="main-layout">
            <div class="top-section">
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">
                    <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiToggleSwitch">
                      <path :d="mdiToggleSwitch" />
                    </svg>
                    状态
                  </label>
                  <el-select v-model="form.is_active" placeholder="选择状态" class="form-select">
                    <el-option label="启用" :value="true" />
                    <el-option label="停用" :value="false" />
                  </el-select>
                </div>

                <div class="form-group">
                  <label class="form-label">
                    <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiPriorityHigh">
                      <path :d="mdiPriorityHigh" />
                    </svg>
                    优先级
                  </label>
                  <el-select v-model="form.pri" placeholder="选择优先级" class="form-select">
                    <el-option
                      v-for="item in priorityOptions"
                      :key="item.value"
                      :label="item.label"
                      :value="item.value"
                    />
                  </el-select>
                </div>

                <div class="form-group">
                  <label class="form-label">
                    <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiTimer">
                      <path :d="mdiTimer" />
                    </svg>
                    超时时间
                  </label>
                  <el-input v-model="form.timeout" placeholder="秒" class="form-input" />
                </div>

                <div class="form-group">
                  <label class="form-label">
                    <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiDownload">
                      <path :d="mdiDownload" />
                    </svg>
                    下载器
                  </label>
                  <el-select v-model="form.downloader" placeholder="默认" class="form-select">
                    <el-option label="默认" value="" />
                    <el-option
                      v-for="item in downloaderOptions"
                      :key="item.name"
                      :label="item.name"
                      :value="item.name"
                    />
                  </el-select>
                </div>
              </div>
            </div>

            <div class="bottom-section">
              <div class="form-group">
                <label class="form-label">
                  <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiWeb">
                    <path :d="mdiWeb" />
                  </svg>
                  站点地址
                </label>
                <el-input
                  v-model="form.url"
                  placeholder="格式: http://www.example.com/"
                  class="form-input"
                />
              </div>

              <div class="form-group">
                <label class="form-label">
                  <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiRss">
                    <path :d="mdiRss" />
                  </svg>
                  RSS地址
                </label>
                <el-input v-model="form.rss" placeholder="RSS订阅地址" class="form-input" />
                <div class="form-hint">订阅模式为`站点RSS`时使用的订阅链接,如未自动获取需手动补充</div>
              </div>
            </div>
          </div>

          <div class="auth-section">
            <el-tabs v-model="siteType" class="auth-tabs">
              <el-tab-pane name="cookie">
                <template #label>
                  <span class="tab-label">
                    <svg viewBox="0 0 24 24" width="16" height="16" class="tab-icon" data-icon="mdiCookie">
                      <path :d="mdiCookie" />
                    </svg>
                    COOKIE
                  </span>
                </template>
                <div class="auth-content">
                  <div class="form-group">
                    <div class="form-label-row">
                      <label class="form-label">
                        <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiCookie">
                          <path :d="mdiCookie" />
                        </svg>
                        站点Cookie
                      </label>
                      <el-button
                        size="small"
                        class="field-fill-btn"
                        :loading="fetchingCookie"
                        title="根据站点地址读取当前浏览器 Cookie"
                        @click="fillSiteCookieFromBrowser"
                      >
                        获取
                      </el-button>
                    </div>
                    <el-input
                      v-model="form.cookie"
                      type="textarea"
                      :rows="3"
                      placeholder="站点请求头中的Cookie信息"
                      class="form-textarea"
                    />
                  </div>
                  <div class="form-group">
                    <label class="form-label">
                      <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiAccount">
                        <path :d="mdiAccount" />
                      </svg>
                      站点User-Agent
                    </label>
                    <el-input
                      v-model="form.ua"
                      placeholder="获取Cookie的浏览器对应的User-Agent"
                      class="form-input ua-input"
                    >
                      <template #append>
                        <el-button class="field-fill-btn ua-fill-btn" title="填充当前浏览器 User-Agent" @click="fillCurrentUserAgent">
                          获取
                        </el-button>
                      </template>
                    </el-input>
                  </div>
                </div>
              </el-tab-pane>

              <el-tab-pane name="api">
                <template #label>
                  <span class="tab-label">
                    <svg viewBox="0 0 24 24" width="16" height="16" class="tab-icon" data-icon="mdiApi">
                      <path :d="mdiApi" />
                    </svg>
                    API
                  </span>
                </template>
                <div class="auth-content">
                  <div class="form-group">
                    <label class="form-label">
                      <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiKey">
                        <path :d="mdiKey" />
                      </svg>
                      请求头 (Authorization)
                    </label>
                    <el-input
                      v-model="form.token"
                      placeholder="站点请求头中的Authorization信息,特殊站点需要"
                      class="form-input"
                    />
                  </div>
                  <div class="form-group">
                    <label class="form-label">
                      <svg viewBox="0 0 24 24" width="16" height="16" class="label-icon" data-icon="mdiApi">
                        <path :d="mdiApi" />
                      </svg>
                      令牌 (API Key)
                    </label>
                    <el-input
                      v-model="form.apikey"
                      placeholder="站点的访问API Key,特殊站点需要"
                      class="form-input"
                    />
                  </div>
                </div>
              </el-tab-pane>
            </el-tabs>
          </div>

          <div class="bottom-options">
            <div class="option-item">
              <el-switch v-model="isLimit" />
              <span class="option-label">限制站点访问频率</span>
            </div>
            <div class="option-item">
              <el-switch v-model="form.proxy" />
              <span class="option-label">使用代理访问</span>
            </div>
            <div class="option-item">
              <el-switch v-model="form.render" />
              <span class="option-label">浏览器仿真</span>
            </div>
          </div>

          <div v-if="isLimit" class="limit-settings">
            <div class="limit-title">限流设置</div>
            <div class="limit-fields">
              <div class="form-group">
                <label class="form-label">限流间隔</label>
                <el-input-number v-model="form.limit_interval" :min="0" class="form-input-number" />
              </div>
              <div class="form-group">
                <label class="form-label">限流次数</label>
                <el-input-number v-model="form.limit_count" :min="0" class="form-input-number" />
              </div>
              <div class="form-group">
                <label class="form-label">限流秒数</label>
                <el-input-number v-model="form.limit_seconds" :min="0" class="form-input-number" />
              </div>
            </div>
          </div>
        </el-form>
      </div>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="onSave">
          {{ editing ? '更新' : '添加' }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="aliasDialogVisible"
      title="备用域名"
      class="alias-dialog"
      width="92%"
      append-to-body
      :align-center="false"
      :close-on-click-modal="false"
      @closed="resetAliasDialog"
    >
      <div class="alias-dialog__content">
        <div class="alias-field-label">新增备用域名</div>
        <div class="alias-add-row">
          <el-input
            v-model="aliasInput"
            size="small"
            placeholder="输入域名或完整地址"
            clearable
            @keyup.enter="addAliasToSite"
          />
          <el-button
            type="primary"
            size="small"
            class="alias-add-button"
            :loading="aliasSaving"
            title="添加备用域名"
            @click="addAliasToSite"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path :d="mdiPlus" /></svg>
            <span class="sr-only">添加备用域名</span>
          </el-button>
        </div>
        <p class="alias-dialog__hint">仅填写备用网址；系统会自动提取并保存域名。</p>

        <div class="alias-primary">
          <div>
            <span class="alias-primary__label">当前主域名</span>
            <strong>{{ aliasSite?.domain || '未设置' }}</strong>
          </div>
          <span>默认用于站点访问与同步</span>
        </div>

        <div class="alias-list-label">备用域名<span>{{ aliasDomains.length }}</span></div>
        <div class="alias-list" aria-live="polite">
          <div v-if="!aliasDomains.length" class="alias-empty">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path :d="mdiWeb" /></svg>
            <span>可添加备用域名，并在需要时一键切换</span>
          </div>
          <div v-for="domain in aliasDomains" :key="domain" class="alias-list__item">
            <span class="alias-list__domain">{{ domain }}</span>
            <div class="alias-list__actions">
              <el-button text type="primary" size="small" :loading="aliasSwitching === domain" @click="setAliasAsPrimary(domain)">设为主域名</el-button>
              <el-button text size="small" class="alias-list__remove" :disabled="!!aliasSwitching" @click="removeAliasFromSite(domain)">移除</el-button>
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <div class="alias-dialog__footer">
          <el-button size="small" @click="aliasDialogVisible = false">完成</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import {
  mdiPlus,
  mdiMagnify,
  mdiOpenInNew,
  mdiRefresh,
  mdiCookie,
  mdiUpload,
  mdiDownload,
  mdiLock,
  mdiDotsVertical,
  mdiWifi,
  mdiPencil,
  mdiDelete,
  mdiUploadOff,
  mdiToggleSwitch,
  mdiPriorityHigh,
  mdiTimer,
  mdiWeb,
  mdiRss,
  mdiAccount,
  mdiKey,
  mdiApi,
  mdiTextBoxOutline,
} from '@mdi/js'
import {
  fetchSites,
  updateSite,
  createSite,
  deleteSite,
  fetchSupporting,
  overwriteSiteCookie,
  syncSiteToServer,
  clearSiteBrowserCookie,
  testConnection,
  saveDisableState,
  saveUpdateDisableState,
  withSiteDisableStates,
  buildSiteRows,
  applySiteFilters,
  migrateSiteFilters,
  DEFAULT_SITE_FILTERS,
  isApiSite,
  siteLabel,
  type SiteFilterKey,
  type SupportingDict,
} from '../services/site-manage'
import { fetchClients } from '../services/download'
import type { DownloadClient, Site, SiteDomainAlias, SiteRow, SiteStatus } from '../core/types'
import { STORAGE_KEYS, storageGet, storageSet } from '../core/storage'
import { hostnameOf } from '../utils/url'
import { stablePaletteValue } from '../utils/format'
import { buildBrowserCookieMap, getDomainCookies, type BrowserSessionMap } from '../utils/cookie'
import { ElMessage, confirmAction, confirmDelete } from '../utils/ui'
import { resolveSiteIconsBatch } from '../services/site-icon'
import {
  addCustomDomainAlias,
  loadCustomDomainAliases,
  removeCustomDomainAlias,
  swapPrimaryDomainAlias,
} from '../services/site-domain-alias'
import {
  finishSyncRun,
  isSyncRunning,
  openSyncLog,
  pushSyncLog,
  startSyncRun,
  updateSyncProgress,
} from '../components/sync-log-state'

const sites = ref<Site[]>([])
const siteRows = ref<SiteRow[]>([])
const siteIconMap = ref<Record<string, string>>({})
const loading = ref(true)
const error = ref('')
const dialogVisible = ref(false)
const saving = ref(false)
const fetchingCookie = ref(false)
const editing = ref<Site | null>(null)
const aliasDialogVisible = ref(false)
const aliasSite = ref<Site | null>(null)
const aliasInput = ref('')
const aliasDomains = ref<string[]>([])
const aliasSaving = ref(false)
const aliasSwitching = ref('')

/** 重建行用的缓存（刷新 load 时更新） */
const configuredCache = ref<Site[]>([])
const supportingDetails = ref<SupportingDict>({})
const browserSessionMap = ref<BrowserSessionMap>(new Map())
const customAliasesCache = ref<SiteDomainAlias[]>([])

const filters = reactive<Record<SiteFilterKey, boolean>>({ ...DEFAULT_SITE_FILTERS })
const siteSearch = ref('')

const siteType = ref<'cookie' | 'api'>('cookie')
const isLimit = ref(false)
const downloaderOptions = ref<DownloadClient[]>([])
const priorityOptions = Array.from({ length: 100 }, (_, i) => ({ label: String(i), value: i }))

interface SiteForm {
  url: string
  rss: string
  cookie: string
  ua: string
  apikey: string
  token: string
  pri: number
  timeout: string
  downloader: string
  is_active: boolean
  proxy: boolean
  render: boolean
  limit_interval: number
  limit_count: number
  limit_seconds: number
}
function emptyForm(): SiteForm {
  return {
    url: '',
    rss: '',
    cookie: '',
    ua: '',
    apikey: '',
    token: '',
    pri: 0,
    timeout: '',
    downloader: '',
    is_active: true,
    proxy: false,
    render: false,
    limit_interval: 0,
    limit_count: 0,
    limit_seconds: 0,
  }
}
const form = reactive<SiteForm>(emptyForm())

onMounted(async () => {
  await Promise.all([load(), loadDownloaders()])
})

async function loadDownloaders(): Promise<void> {
  try {
    downloaderOptions.value = await fetchClients()
  } catch {
    downloaderOptions.value = []
  }
}

async function onDialogOpened(): Promise<void> {
  if (!downloaderOptions.value.length) await loadDownloaders()
}

// 数据加载
function rebuildRows(): void {
  siteRows.value = buildSiteRows({
    configured: configuredCache.value,
    supporting: supportingDetails.value,
    browserMap: browserSessionMap.value,
    browserUA: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    expandNotOwned: !!filters.notOwned,
    customAliases: customAliasesCache.value,
  })
  sites.value = siteRows.value.map((r) => r.site!).filter(Boolean)
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const [serverSites, supporting, allCookies, customAliases] = await Promise.all([
      fetchSites(),
      fetchSupporting(),
      new Promise<chrome.cookies.Cookie[]>((resolve) => {
        try {
          chrome.cookies.getAll({}, (c) => resolve(c ?? []))
        } catch {
          resolve([])
        }
      }),
      loadCustomDomainAliases(),
    ])
    supportingDetails.value = supporting
    browserSessionMap.value = buildBrowserCookieMap(allCookies)
    customAliasesCache.value = customAliases

    const configured = await withSiteDisableStates(serverSites)
    configuredCache.value = configured
    rebuildRows()

    const iconInputs = sites.value.map((s) => {
      const domain = (s.domain || hostnameOf(s.url || '')).toLowerCase()
      return { domain, id: s.id, icon: s.icon, name: s.name, url: s.url }
    })
    loading.value = false
    void resolveSiteIconsBatch(iconInputs, {
      deferNetworkDiscover: true,
      onUpdate: (map) => {
        siteIconMap.value = map
      },
    }).then((map) => {
      siteIconMap.value = map
    })
  } catch (e) {
    error.value = String(e)
  } finally {
    loading.value = false
  }
}

async function refresh(): Promise<void> {
  await load()
  ElMessage.success('已刷新')
}

// 辅助
function statusOf(s: Site): SiteStatus {
  return s.status || {
    browser: false,
    server: false,
    cookieDiff: false,
    uaDiff: false,
    notLoggedIn: false,
    notAdded: false,
    notOwned: false,
  }
}

function siteRowKey(site: Site): string {
  if (!site.id) return `v:${site.domain || site.url || site.name || ''}`
  return `c:${site.id}`
}

function cardTags(s: Site): { text: string; cls: string }[] {
  // 禁用态（已禁用 / 禁更新）互斥且优先级最高：仅显示单一灰色标签，不再叠加运行态差异
  if (s.isDisabled) return [{ text: '已禁用', cls: 'sm-tag--disabled' }]
  if (s.isUpdateDisabled && !!s.id) return [{ text: '禁更新', cls: 'sm-tag--disabled' }]
  const t: { text: string; cls: string }[] = []
  if (!!s.public && !!s.id) t.push({ text: '公开站点', cls: 'sm-tag--public' })
  const st = statusOf(s)
  if (isApiSite(s) && s.id) t.push({ text: 'API站点', cls: 'sm-tag--api' })
  if (st.notAdded) t.push({ text: '未添加', cls: 'sm-tag--not-added' })
  else if (st.notOwned) t.push({ text: '未拥有', cls: 'sm-tag--unsupported' })
  if (st.notLoggedIn) t.push({ text: '未登录', cls: 'sm-tag--login' })
  // 未登录时不展示 CK/UA 差异（未登录本身即解释差异）
  if (!st.notLoggedIn && st.cookieDiff) t.push({ text: 'CK差异', cls: 'sm-tag--cookie' })
  if (!st.notLoggedIn && st.uaDiff) t.push({ text: 'UA差异', cls: 'sm-tag--ua' })
  if (!s.is_active && !!s.id) t.push({ text: '已停用', cls: 'sm-tag--disabled' })
  return t
}

function showOverwrite(s: Site): boolean {
  // 已配置 + 服务端有 CK +（CK 差异 或 未登录）+ 非 API
  const st = statusOf(s)
  return !!(
    s.id &&
    s.cookie &&
    !s.isDisabled &&
    !isApiSite(s) &&
    (s.cookieDiff || st.notLoggedIn)
  )
}
function showUpdate(s: Site): boolean {
  const st = statusOf(s)
  return !!(
    s.id &&
    (s.cookieDiff || s.uaDiff) &&
    !s.isDisabled &&
    !s.isUpdateDisabled &&
    !isApiSite(s) &&
    !st.notLoggedIn
  )
}
function showUpdateUA(s: Site): boolean {
  return !!(isApiSite(s) && s.id && s.uaDiff && !s.isDisabled && !s.isUpdateDisabled)
}
function isSitePendingUpdate(s: Site): boolean {
  return showUpdate(s) || showUpdateUA(s)
}
function showLogin(s: Site): boolean {
  return !!(s.id && statusOf(s).notLoggedIn && !s.isDisabled)
}
function showAdd(s: Site): boolean {
  // 仅「未添加」可添加；纯「未拥有」左下角不显示任何按钮
  return !s.id && !s.isDisabled && !!statusOf(s).notAdded
}
function isPureNotOwned(s: Site): boolean {
  const st = statusOf(s)
  return !!(st.notOwned && !st.notAdded)
}
function showClearCookie(s: Site): boolean {
  // 纯未拥有：无鉴权会话，不展示清 Cookie
  const st = statusOf(s)
  if (st.notOwned && !st.notAdded) return false
  return !!(s.browserCookies || st.browser || st.notAdded)
}

function siteIconKey(s: Site): string | null {
  const domain = (s.domain || hostnameOf(s.url || '')).toLowerCase()
  return (domain && siteIconMap.value[domain]) || null
}

function avatarChar(s: Site): string {
  const name = (s.name || s.domain || '?').replace(/^www\./i, '')
  return name.charAt(0).toUpperCase() || '?'
}

const SITE_AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
  'linear-gradient(135deg, #10b981 0%, #059669 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
  'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)',
  'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
] as const

function avatarBg(s: Site): string {
  const name = (s.domain || s.name || '').replace(/^www\./i, '')
  return stablePaletteValue(name, SITE_AVATAR_GRADIENTS)
}

function onIconError(e: Event): void {
  ;(e.target as HTMLImageElement).style.display = 'none'
}
function openLink(url?: string): void {
  if (!url) return
  try {
    chrome.tabs.create({ url })
  } catch {
    window.open(url, '_blank')
  }
}

// 计算属性
const filteredSites = computed<Site[]>(() => {
  if (loading.value) return []
  const filtered = applySiteFilters(siteRows.value, filters)
    .map((r) => r.site!)
    .filter(Boolean)
  const keyword = siteSearch.value.trim().toLowerCase()
  if (!keyword) return filtered
  return filtered.filter((site) =>
    [site.name, site.domain, site.url]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLowerCase().includes(keyword)),
  )
})
const SITE_RENDER_BATCH = 36
const visibleSiteCount = ref(SITE_RENDER_BATCH)
const siteListSentinelRef = ref<HTMLElement | null>(null)
const visibleSites = computed<Site[]>(() =>
  filteredSites.value.slice(0, visibleSiteCount.value),
)
let sentinelObserver: IntersectionObserver | null = null

watch([() => filteredSites.value.length, siteSearch], () => {
  visibleSiteCount.value = SITE_RENDER_BATCH
})

watch(
  siteListSentinelRef,
  (sentinel) => {
    sentinelObserver?.disconnect()
    sentinelObserver = null
    if (!sentinel || typeof IntersectionObserver === 'undefined') return
    sentinelObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          if (visibleSiteCount.value < filteredSites.value.length) {
            visibleSiteCount.value += SITE_RENDER_BATCH
          }
        }
      },
      { rootMargin: '360px 0px' },
    )
    sentinelObserver.observe(sentinel)
  },
  { flush: 'post' },
)

onBeforeUnmount(() => {
  sentinelObserver?.disconnect()
  sentinelObserver = null
})

const configuredCount = computed(() => configuredCache.value.length)
const supportingCount = computed(() => Object.keys(supportingDetails.value).length)
const pendingCount = computed(
  () => filteredSites.value.filter(isSitePendingUpdate).length,
)
const canOverwrite = computed(() =>
  filteredSites.value.some((s) => showOverwrite(s)),
)
const canUpdate = computed(() =>
  filteredSites.value.some(isSitePendingUpdate),
)

// 筛选持久化
async function saveFilters(): Promise<void> {
  const active = (Object.entries(filters) as [SiteFilterKey, boolean][])
    .filter(([, v]) => v)
    .map(([k]) => k)
  await storageSet(STORAGE_KEYS.SITE_FILTERS, active)
}
async function loadFilters(): Promise<void> {
  const saved = await storageGet<unknown>(STORAGE_KEYS.SITE_FILTERS)
  Object.assign(filters, migrateSiteFilters(saved))
}
async function onFilterChange(): Promise<void> {
  await saveFilters()
  rebuildRows()
}

// 批量操作
async function openAll(): Promise<void> {
  const list = filteredSites.value
  if (!list.length) return
  try {
    for (let i = 0; i < list.length; i += 5) {
      const batch = list.slice(i, i + 5)
      await Promise.all(
        batch.map((s) =>
          chrome.tabs.create({ url: s.url || `https://${s.domain}`, active: false }),
        ),
      )
      if (i + 5 < list.length) await new Promise((r) => setTimeout(r, 500))
    }
    ElMessage.success(`已打开 ${list.length} 个站点`)
  } catch {
    ElMessage.error('打开站点失败')
  }
}

async function overwriteAll(): Promise<void> {
  const list = filteredSites.value.filter((s) => showOverwrite(s))
  if (!list.length) return
  if (isSyncRunning()) {
    ElMessage.info('已有同步任务正在进行，请稍候')
    return
  }
  try {
    await confirmAction(`确定将 ${list.length} 个站点的服务器 Cookie 覆盖到浏览器吗？`, {
      title: '确认覆盖',
      kind: 'warning',
      confirmButtonText: '确定覆盖',
    })
  } catch {
    return
  }
  startSyncRun('batch', `批量覆盖 ${list.length} 个站点`, list.length)
  pushSyncLog('info', `开始批量覆盖，共 ${list.length} 个站点`)
  let ok = 0
  const fails: string[] = []
  try {
    for (const [i, s] of list.entries()) {
      const label = siteLabel(s)
      pushSyncLog('info', `开始（${i + 1}/${list.length}）`, label)
      try {
        const res = await overwriteSiteCookie(s)
        if (res.ok) {
          ok++
          pushSyncLog('success', '覆盖成功', label)
        } else {
          const msg = res.failed.join(', ') || '未知错误'
          fails.push(`${label}: ${msg}`)
          pushSyncLog('error', msg, label)
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : '覆盖失败'
        fails.push(`${label}: ${msg}`)
        pushSyncLog('error', msg, label)
      }
      updateSyncProgress({ done: i + 1, updated: ok, failed: fails.length })
    }
    pushSyncLog(
      fails.length ? 'warning' : 'success',
      `结束：成功 ${ok} 个，失败 ${fails.length} 个`,
    )
  } finally {
    await finishSyncRun()
  }
  await refresh()
  if (fails.length) {
    ElMessage.warning(`已覆盖 ${ok} 个，失败 ${fails.length} 个：${fails.join('；')}`)
  } else {
    ElMessage.success(`已覆盖 ${ok} 个站点`)
  }
}

async function updateAll(): Promise<void> {
  const list = filteredSites.value.filter(isSitePendingUpdate)
  if (!list.length) return
  if (isSyncRunning()) {
    ElMessage.info('已有同步任务正在进行，请稍候')
    return
  }
  try {
    await confirmAction(`确定要更新 ${list.length} 个有差异的站点信息吗？`, {
      title: '确认更新',
      kind: 'warning',
      confirmButtonText: '确定',
    })
  } catch {
    return
  }
  startSyncRun('batch', `批量更新 ${list.length} 个站点`, list.length)
  pushSyncLog('info', `开始批量更新，共 ${list.length} 个站点`)
  let ok = 0
  const fails: string[] = []
  try {
    for (const [i, s] of list.entries()) {
      const label = siteLabel(s)
      pushSyncLog('info', `开始（${i + 1}/${list.length}）`, label)
      try {
        const result = await syncSiteToServer(s, { customAliases: customAliasesCache.value })
        if (result.ok) {
          ok++
          pushSyncLog('success', '更新成功', label)
        } else {
          fails.push(`${label}: ${result.message || '更新失败'}`)
          pushSyncLog('error', result.message || '更新失败', label)
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : '更新失败'
        fails.push(`${label}: ${msg}`)
        pushSyncLog('error', msg, label)
      }
      updateSyncProgress({ done: i + 1, updated: ok, failed: fails.length })
    }
    pushSyncLog(
      fails.length ? 'warning' : 'success',
      `结束：成功 ${ok} 个，失败 ${fails.length} 个`,
    )
  } finally {
    await finishSyncRun()
  }
  await refresh()
  if (fails.length) {
    ElMessage.warning(`已更新 ${ok} 个，失败 ${fails.length} 个：${fails.slice(0, 3).join('；')}`)
  } else {
    ElMessage.success(`已更新 ${ok} 个站点`)
  }
}

// 单站操作
async function doOverwrite(s: Site): Promise<void> {
  if (isSyncRunning()) {
    ElMessage.info('已有同步任务正在进行，请稍候')
    return
  }
  const label = siteLabel(s)
  startSyncRun('single', `覆盖 Cookie：${label}`, 1)
  pushSyncLog('info', '从服务器读取 Cookie 并写入浏览器', label)
  try {
    const res = await overwriteSiteCookie(s)
    if (!res.ok) {
      const msg = res.failed.join(', ') || '未知错误'
      pushSyncLog('error', msg, label)
      updateSyncProgress({ done: 1, failed: 1 })
      await finishSyncRun()
      ElMessage.error(`覆盖失败：${msg}`)
      return
    }
    pushSyncLog('success', 'Cookie 覆盖成功', label)
    updateSyncProgress({ done: 1, updated: 1 })
    await finishSyncRun()
    await refresh()
    ElMessage.success('Cookie 覆盖成功')
  } catch (e) {
    const msg = e instanceof Error ? e.message : '覆盖失败'
    pushSyncLog('error', msg, label)
    updateSyncProgress({ done: 1, failed: 1 })
    await finishSyncRun()
    ElMessage.error(msg)
  }
}
async function doUpdate(s: Site): Promise<void> {
  if (isSyncRunning()) {
    ElMessage.info('已有同步任务正在进行，请稍候')
    return
  }
  const label = siteLabel(s)
  startSyncRun('single', `更新站点：${label}`, 1)
  pushSyncLog('info', '开始更新 Cookie / UA', label)
  try {
    const result = await syncSiteToServer(s, {
      customAliases: customAliasesCache.value,
      onStep: (step) => pushSyncLog('info', step, label),
    })
    if (result.ok) {
      pushSyncLog('success', '更新成功', label)
      updateSyncProgress({ done: 1, updated: 1 })
      await finishSyncRun()
      await refresh()
      ElMessage.success('站点信息更新成功')
    } else {
      pushSyncLog('error', result.message || '更新失败', label)
      updateSyncProgress({ done: 1, failed: 1 })
      await finishSyncRun()
      ElMessage.error(result.message || '更新失败')
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : '更新失败'
    pushSyncLog('error', msg, label)
    updateSyncProgress({ done: 1, failed: 1 })
    await finishSyncRun()
    ElMessage.error(msg)
  }
}
function doLogin(s: Site): void {
  openLink(s.url || (s.domain ? `https://${s.domain}` : ''))
}
async function onMenu(command: string, s: Site): Promise<void> {
  switch (command) {
    case 'visit':
      openLink(s.url || (s.domain ? `https://${s.domain}` : ''))
      break
    case 'test':
      await doTest(s)
      break
    case 'edit':
      openEdit(s)
      break
    case 'addDomainAlias':
      await openDomainAliasManager(s)
      break
    case 'toggleDisable':
      await toggleDisable(s)
      break
    case 'toggleUpdateDisable':
      await toggleUpdateDisable(s)
      break
    case 'clearCookie':
      await clearCookie(s)
      break
    case 'delete':
      await onDelete(s)
      break
    case 'add':
      openAddForSite(s)
      break
  }
}
async function openDomainAliasManager(s: Site): Promise<void> {
  if (!s.id) return
  aliasSite.value = s
  aliasInput.value = ''
  aliasDomains.value = (await loadCustomDomainAliases())
    .filter((alias) => String(alias.siteId) === String(s.id))
    .map((alias) => alias.domain)
  aliasDialogVisible.value = true
}

async function addAliasToSite(): Promise<void> {
  const site = aliasSite.value
  const value = aliasInput.value.trim()
  if (!site?.id || !value) {
    ElMessage.warning('请输入备用域名')
    return
  }

  aliasSaving.value = true
  try {
    await addCustomDomainAlias(site.id, value)
    const allAliases = await loadCustomDomainAliases()
    customAliasesCache.value = allAliases
    aliasDomains.value = allAliases
      .filter((alias) => String(alias.siteId) === String(site.id))
      .map((alias) => alias.domain)
    rebuildRows()
    aliasInput.value = ''
    ElMessage.success('备用域名已关联')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '保存备用域名失败')
  } finally {
    aliasSaving.value = false
  }
}

async function removeAliasFromSite(domain: string): Promise<void> {
  const site = aliasSite.value
  if (!site?.id) return

  try {
    await removeCustomDomainAlias(domain)
    customAliasesCache.value = await loadCustomDomainAliases()
    aliasDomains.value = aliasDomains.value.filter((alias) => alias !== domain)
    rebuildRows()
    ElMessage.success('备用域名已移除')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '移除备用域名失败')
  }
}

async function setAliasAsPrimary(domain: string): Promise<void> {
  const site = aliasSite.value
  const nextDomain = hostnameOf(domain)
  const currentDomain = site?.domain || ''
  if (!site?.id || !currentDomain || !nextDomain) return

  try {
    await confirmAction(`将「${domain}」设为主域名后，原主域名会自动保留为备用域名。`, {
      title: '切换主域名',
      confirmButtonText: '确认切换',
    })
  } catch {
    return
  }

  aliasSwitching.value = domain
  try {
    const baseUrl = site.url || `https://${currentDomain}`
    const parsed = new URL(baseUrl)
    parsed.hostname = nextDomain
    const nextSite = {
      ...site,
      domain: nextDomain,
      url: parsed.toString(),
    }
    const result = await updateSite(nextSite)
    if (!result.ok) throw new Error(result.message || '主域名更新失败')

    await swapPrimaryDomainAlias(site.id, currentDomain, nextDomain)
    aliasSite.value = nextSite
    const index = sites.value.findIndex((item) => item.id === site.id)
    if (index >= 0) sites.value[index] = nextSite
    aliasDomains.value = (await loadCustomDomainAliases())
      .filter((alias) => String(alias.siteId) === String(site.id))
      .map((alias) => alias.domain)
    ElMessage.success('主域名已切换')
    await refresh()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '切换主域名失败')
  } finally {
    aliasSwitching.value = ''
  }
}

function resetAliasDialog(): void {
  aliasSite.value = null
  aliasInput.value = ''
  aliasDomains.value = []
  aliasSaving.value = false
  aliasSwitching.value = ''
}

async function doTest(s: Site): Promise<void> {
  try {
    const ok = await testConnection(s)
    if (ok) {
      ElMessage.success(`「${s.name || s.domain}」连接测试成功`)
    } else {
      ElMessage.error(`「${s.name || s.domain}」连接测试失败`)
    }
  } catch {
    ElMessage.error('连接测试失败')
  }
}
async function toggleDisable(s: Site): Promise<void> {
  s.isDisabled = !s.isDisabled
  await saveDisableState(s, !!s.isDisabled)
  ElMessage.success(s.isDisabled ? '站点已禁用' : '站点已开启')
}
async function toggleUpdateDisable(s: Site): Promise<void> {
  s.isUpdateDisabled = !s.isUpdateDisabled
  await saveUpdateDisableState(s, !!s.isUpdateDisabled)
  ElMessage.success(s.isUpdateDisabled ? '已禁用一键更新' : '已启用一键更新')
}
async function clearCookie(s: Site): Promise<void> {
  try {
    await confirmDelete(`确定删除浏览器中「${s.name || s.domain}」的 Cookie 吗？`, {
      title: '确认删除',
      confirmButtonText: '确定删除',
    })
  } catch {
    return
  }
  const n = await clearSiteBrowserCookie(s)
  await refresh()
  ElMessage.success(`已删除 ${n} 个 Cookie`)
}

// 对话框
function openCreate(): void {
  editing.value = null
  Object.assign(form, emptyForm())
  siteType.value = 'cookie'
  isLimit.value = false
  dialogVisible.value = true
}
function fillCurrentUserAgent(): void {
  form.ua = navigator.userAgent || ''
  if (form.ua) ElMessage.success('已填充当前浏览器 User-Agent')
  else ElMessage.warning('无法读取当前浏览器 User-Agent')
}

/** 按表单中的站点地址，读取浏览器 Cookie 并填充 */
async function fillSiteCookieFromBrowser(): Promise<void> {
  const url = (form.url || '').trim()
  if (!url) {
    ElMessage.warning('请先填写站点地址')
    return
  }
  const host = hostnameOf(url)
  if (!host) {
    ElMessage.warning('站点地址无效，无法解析域名')
    return
  }
  fetchingCookie.value = true
  try {
    const cookie = await getDomainCookies(url)
    form.cookie = cookie
    if (cookie) ElMessage.success(`已获取 ${host} 的浏览器 Cookie`)
    else ElMessage.warning(`未找到 ${host} 的浏览器 Cookie`)
  } catch (e) {
    ElMessage.error(`获取 Cookie 失败: ${String(e)}`)
  } finally {
    fetchingCookie.value = false
  }
}

function openEdit(s: Site): void {
  editing.value = s
  const anySite = s as Site & { proxy?: number | boolean; render?: number | boolean }
  Object.assign(form, emptyForm(), {
    url: s.url ?? '',
    rss: s.rss ?? '',
    cookie: s.cookie ?? '',
    ua: s.ua ?? '',
    apikey: s.apikey ?? '',
    token: s.token ?? '',
    pri: s.pri ?? 0,
    timeout: s.timeout != null ? String(s.timeout) : '',
    downloader: s.downloader ?? '',
    is_active: s.is_active ?? true,
    proxy:
      s.is_proxy !== undefined
        ? !!s.is_proxy
        : Number(anySite.proxy) === 1 || anySite.proxy === true,
    render:
      s.is_browser_simulated !== undefined
        ? !!s.is_browser_simulated
        : Number(anySite.render) === 1 || anySite.render === true,
    limit_interval: s.limit_interval ?? 0,
    limit_count: s.limit_count ?? 0,
    limit_seconds: s.limit_seconds ?? 0,
  })
  siteType.value = s.apikey || s.token ? 'api' : 'cookie'
  isLimit.value = !!(s.limit_interval || s.limit_count || s.limit_seconds)
  dialogVisible.value = true
}
function openAddForSite(s: Site): void {
  editing.value = null
  Object.assign(form, emptyForm(), {
    url: s.url ?? '',
    rss: s.rss ?? '',
    cookie: s.browserCookies ?? '',
    ua: navigator.userAgent,
    is_active: true,
    pri: 0,
  })
  siteType.value = 'cookie'
  isLimit.value = false
  dialogVisible.value = true
}
function resetForm(): void {
  editing.value = null
  Object.assign(form, emptyForm())
  siteType.value = 'cookie'
  isLimit.value = false
}

async function onSave(): Promise<void> {
  const url = form.url.trim()
  if (!url) {
    ElMessage.warning('请输入站点地址')
    return
  }
  if (!/^https?:\/\/.+/.test(url)) {
    ElMessage.warning('请输入有效的 URL 地址')
    return
  }

  const domain = hostnameOf(url) || (editing.value?.domain ?? '')
  const name = editing.value?.name || domain || url
  const timeout = form.timeout ? parseInt(form.timeout, 10) || 15 : 15

  const payload: Record<string, unknown> = {
    url,
    rss: form.rss,
    pri: form.pri,
    timeout,
    downloader: form.downloader || '',
    is_active: form.is_active,
    // 表单字段转换为 MoviePilot 站点接口字段。
    proxy: form.proxy ? 1 : 0,
    render: form.render ? 1 : 0,
    is_proxy: form.proxy,
    is_browser_simulated: form.render,
    is_limited: isLimit.value,
    name,
    domain,
    icon: editing.value?.icon ?? '',
  }

  if (siteType.value === 'cookie') {
    payload.cookie = form.cookie
    payload.ua = form.ua
    payload.apikey = editing.value ? form.apikey : ''
    payload.token = editing.value ? form.token : ''
  } else {
    payload.apikey = form.apikey
    payload.token = form.token
    payload.cookie = editing.value ? form.cookie : ''
    payload.ua = editing.value ? form.ua : ''
  }

  if (isLimit.value) {
    payload.limit_interval = form.limit_interval || 0
    payload.limit_count = form.limit_count || 0
    payload.limit_seconds = form.limit_seconds || 0
  } else {
    payload.limit_interval = 0
    payload.limit_count = 0
    payload.limit_seconds = 0
  }

  saving.value = true
  try {
    let result: { ok: boolean; message?: string }
    if (editing.value && editing.value.id) {
      // 合并原始站点字段，避免漏传导致后端覆盖为空
      const updateData = {
        ...(editing.value as Site),
        ...payload,
        id: editing.value.id,
        name: editing.value.name || name,
        domain: editing.value.domain || domain,
      } as Site
      result = await updateSite(updateData)
    } else {
      result = await createSite(payload as Omit<Site, 'id'>)
    }
    if (result.ok) {
      ElMessage.success(editing.value ? '更新成功' : '添加成功')
      dialogVisible.value = false
      await refresh()
    } else {
      ElMessage.error(result.message || '保存失败')
    }
  } finally {
    saving.value = false
  }
}

async function onDelete(s: Site): Promise<void> {
  try {
    await confirmDelete(`确认删除站点「${s.name || s.domain}」？`)
  } catch {
    return
  }
  const result = await deleteSite(s.id)
  if (result.ok) {
    ElMessage.success('已删除')
    await refresh()
  } else {
    ElMessage.error(result.message || '删除失败')
  }
}

void loadFilters()
</script>

<style scoped src="../styles/views/site-manage.css"></style>
