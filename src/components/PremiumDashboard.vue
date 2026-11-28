<template>
  <div class="prem-page">
    <!-- Top 2-Column Hero Grid (matching premium.png) -->
    <section class="prem-hero-grid">
      <!-- Left: Global Overview -->
      <div class="prem-panel">
        <div class="prem-panel-head">
          <div class="prem-panel-title">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><circle cx="6" cy="6.5" r="1"/><circle cx="6" cy="17.5" r="1"/></svg>
            <span>{{ isEn ? 'Global Node Overview' : '全球节点概览' }}</span>
          </div>
          <span class="prem-panel-meta tabular">{{ totalCores }} vCPU · {{ formatMB(totalRamTotal) }}</span>
        </div>

        <!-- 4 Framed KPI Tiles -->
        <div class="prem-stat-row">
          <div class="prem-stat-tile">
            <div class="prem-stat-num gold tabular">{{ stats.total }}</div>
            <div class="prem-stat-label">{{ isEn ? 'Servers' : '台服务器' }}</div>
          </div>
          <div class="prem-stat-tile">
            <div class="prem-stat-num green tabular">{{ stats.online }}</div>
            <div class="prem-stat-label">{{ isEn ? 'Online' : '在线' }}</div>
          </div>
          <div class="prem-stat-tile">
            <div class="prem-stat-num red tabular">{{ stats.offline }}</div>
            <div class="prem-stat-label">{{ isEn ? 'Offline' : '离线' }}</div>
          </div>
          <div class="prem-stat-tile">
            <div class="prem-stat-num gold tabular">{{ regionList.length }}</div>
            <div class="prem-stat-label">{{ isEn ? 'Regions' : '个地区' }}</div>
          </div>
        </div>

        <!-- Dual Large Live Speed Cards -->
        <div class="prem-speed-grid">
          <div class="prem-speed-box">
            <div class="prem-speed-head">
              <span class="prem-muted">{{ isEn ? 'Total Download' : '总下行网速' }}</span>
              <strong class="prem-speed-num tabular">{{ formatSpeed(stats.globalSpeedIn, speedUnit) }}</strong>
            </div>
            <div class="prem-spark-box">
              <SparklineChart
                mode="area"
                :values="speedHistoryIn"
                color="#e5c367"
                :fill-opacity="0.22"
                :vb-width="240"
                :vb-height="46"
                label="total download"
              />
            </div>
            <div class="prem-box-foot">
              <span>{{ isEn ? 'WebSocket live stream' : '实时推送 · 秒级更新' }}</span>
              <span class="tabular">{{ isEn ? 'Peak' : '峰值' }} {{ formatSpeed(peakIn, speedUnit) }}</span>
            </div>
          </div>

          <div class="prem-speed-box">
            <div class="prem-speed-head">
              <span class="prem-muted">{{ isEn ? 'Total Upload' : '总上行网速' }}</span>
              <strong class="prem-speed-num tabular">{{ formatSpeed(stats.globalSpeedOut, speedUnit) }}</strong>
            </div>
            <div class="prem-spark-box">
              <SparklineChart
                mode="area"
                :values="speedHistoryOut"
                color="#d8b46a"
                :fill-opacity="0.2"
                :vb-width="240"
                :vb-height="46"
                label="total upload"
              />
            </div>
            <div class="prem-box-foot">
              <span>{{ isEn ? 'WebSocket live stream' : '实时推送 · 秒级更新' }}</span>
              <span class="tabular">{{ isEn ? 'Peak' : '峰值' }} {{ formatSpeed(peakOut, speedUnit) }}</span>
            </div>
          </div>
        </div>

        <!-- Bottom Split: Monthly Traffic & Live Hotspots TOP 5 -->
        <div class="prem-bottom-split">
          <div class="prem-sub-box">
            <div class="prem-sub-head">
              <span class="prem-muted">{{ isEn ? 'Monthly Traffic' : '本月累计流量' }}</span>
              <strong class="gold tabular">{{ formatBytes(totalMonthlyTraffic) }}</strong>
            </div>
            <div class="prem-spark-box sm">
              <SparklineChart
                mode="bars"
                :values="nodeTrafficBars"
                color="#9a7228"
                highlight-color="#f2d28b"
                :vb-width="220"
                :vb-height="46"
                label="monthly traffic"
              />
            </div>
            <div class="prem-box-foot tabular">
              <span>↓ {{ formatBytes(totalMonthlyRx, 1) }}</span>
              <span>↑ {{ formatBytes(totalMonthlyTx, 1) }}</span>
            </div>
          </div>

          <div class="prem-sub-box">
            <div class="prem-sub-head">
              <span class="prem-muted">{{ isEn ? 'Live Bandwidth Hotspots' : '实时流量热点' }}</span>
              <strong class="gold tabular">{{ formatSpeed(stats.globalSpeedIn + stats.globalSpeedOut, speedUnit) }}</strong>
            </div>
            <div class="prem-hotspot-list">
              <div v-for="item in topHotspots" :key="item.id" class="prem-hotspot-row">
                <span class="prem-hs-name truncate">{{ item.name }}</span>
                <div class="prem-hs-bar-track">
                  <div class="prem-hs-bar-fill" :style="{ width: `${Math.max(4, item.pct)}%` }"></div>
                </div>
                <span class="prem-hs-pct tabular">{{ item.pct }}%</span>
              </div>
              <div v-if="topHotspots.length === 0" class="prem-muted sm">
                {{ isEn ? 'Waiting for live traffic...' : '等待节点上报...' }}
              </div>
            </div>
            <div class="prem-box-foot">
              <span>{{ isEn ? 'Share of live bandwidth' : '当前上下行带宽贡献' }}</span>
              <span>TOP 5</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Region Distribution (Black-Gold Globe + Sidebar List) -->
      <div class="prem-panel prem-globe-panel">
        <div class="prem-panel-head">
          <div class="prem-panel-title">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            <span>{{ isEn ? 'Region Distribution' : '地区分布' }}</span>
          </div>
          <span class="prem-panel-meta tabular">{{ regionList.length }} {{ isEn ? 'regions' : '个地区' }}</span>
        </div>

        <div class="prem-region-layout">
          <div class="prem-globe-stage">
            <RegionGlobe
              :regions="regionList"
              theme="premium"
              :selected-region="selectedRegion"
              :is-en="isEn"
              :show-hint="true"
              @select-region="$emit('update:selectedRegion', $event)"
            />
          </div>

          <aside class="prem-region-sidebar">
            <div class="prem-sidebar-title">{{ isEn ? 'Region Status' : '地区状态' }}</div>
            <div class="prem-region-list">
              <button
                v-for="r in regionList"
                :key="r.code"
                type="button"
                class="prem-region-item"
                :class="{ active: selectedRegion === r.code }"
                @click="$emit('update:selectedRegion', selectedRegion === r.code ? '' : r.code)"
              >
                <span class="prem-reg-left">
                  <img :src="getFlagUrl(r.code)" :alt="r.code" class="flag-sm" @error="hideImg" />
                  <span class="truncate">{{ getRegionLabel(r.code, isEn) }}</span>
                </span>
                <span class="prem-reg-right tabular">
                  <i class="status-dot" :class="r.online > 0 ? 'ok' : 'off'"></i>
                  <strong>{{ r.count }}</strong>
                </span>
              </button>
            </div>
          </aside>
        </div>
      </div>
    </section>

    <!-- Server Summary Filter Bar -->
    <section class="prem-summary-bar">
      <div class="prem-bar-left">
        <div class="prem-bar-title">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
          <strong>{{ isEn ? 'Server Summary' : '服务器摘要' }}</strong>
          <span class="prem-muted">{{ isEn ? 'Real-time resources & latency' : '实时资源与网络状态' }}</span>
        </div>

        <div class="prem-filter-pills">
          <button
            type="button"
            class="prem-pill"
            :class="{ active: statusFilter === 'all' }"
            @click="$emit('update:statusFilter', 'all')"
          >
            {{ isEn ? 'All' : '全部' }} {{ stats.total }}
          </button>
          <button
            type="button"
            class="prem-pill"
            :class="{ active: statusFilter === 'online' }"
            @click="$emit('update:statusFilter', 'online')"
          >
            {{ isEn ? 'Online' : '在线' }} {{ stats.online }}
          </button>
          <button
            type="button"
            class="prem-pill"
            :class="{ active: statusFilter === 'offline' }"
            @click="$emit('update:statusFilter', 'offline')"
          >
            {{ isEn ? 'Offline' : '离线' }} {{ stats.offline }}
          </button>
        </div>
      </div>

      <div class="prem-bar-right">
        <input
          type="text"
          class="prem-input"
          :value="searchQuery"
          :placeholder="isEn ? 'Search nodes...' : '搜索节点...'"
          @input="$emit('update:searchQuery', $event.target.value)"
        />
        <select
          class="prem-select"
          :value="selectedRegion"
          :aria-label="isEn ? 'Region' : '地区'"
          @change="$emit('update:selectedRegion', $event.target.value)"
        >
          <option value="">{{ isEn ? 'All Regions' : '全部地区' }}</option>
          <option v-for="r in regionList" :key="r.code" :value="r.code">
            {{ getRegionLabel(r.code, isEn) }} ({{ r.count }})
          </option>
        </select>
        <select
          v-if="groups.length > 1"
          class="prem-select"
          :value="selectedGroup"
          :aria-label="isEn ? 'Group' : '分组'"
          @change="$emit('update:selectedGroup', $event.target.value)"
        >
          <option value="">{{ isEn ? 'All Groups' : '全部分组' }}</option>
          <option v-for="g in groups" :key="g" :value="g">{{ g }}</option>
        </select>
        <select
          class="prem-select"
          :value="sortBy"
          :aria-label="isEn ? 'Sort' : '排序'"
          @change="$emit('update:sortBy', $event.target.value)"
        >
          <option value="default">{{ isEn ? 'Default' : '默认排序' }}</option>
          <option value="cpu">CPU</option>
          <option value="ram">{{ isEn ? 'RAM' : '内存' }}</option>
          <option value="speed">{{ isEn ? 'Speed' : '网速' }}</option>
          <option value="traffic">{{ isEn ? 'Traffic' : '流量' }}</option>
          <option value="ping">{{ isEn ? 'Latency' : '延迟' }}</option>
        </select>
      </div>
    </section>

    <!-- Empty state -->
    <div v-if="filteredServers.length === 0" class="empty-state">
      {{ isEn ? 'No matching servers found.' : '没有匹配的服务器节点。' }}
    </div>

    <!-- TABLE VIEW -->
    <div v-else-if="viewMode === 'table'" class="prem-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>{{ isEn ? 'Node' : '节点' }}</th>
            <th>{{ isEn ? 'Status' : '状态' }}</th>
            <th>CPU</th>
            <th>{{ isEn ? 'RAM' : '内存' }}</th>
            <th>{{ isEn ? 'Disk' : '硬盘' }}</th>
            <th>{{ isEn ? 'Bandwidth' : '上下行网速' }}</th>
            <th>TCP / UDP</th>
            <th>{{ isEn ? 'Monthly' : '月流量' }}</th>
            <th>{{ isEn ? 'Latency' : '延迟' }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="s in filteredServers"
            :key="s._uid"
            class="table-row-clickable"
            @click="$emit('open-server', s)"
          >
            <td>
              <div class="tbl-name-cell">
                <img v-if="s.region" :src="getFlagUrl(s.region)" :alt="s.region" class="flag-sm" @error="hideImg" />
                <strong>{{ s.name }}</strong>
                <span v-if="s.server_group" class="tbl-group">{{ s.server_group }}</span>
              </div>
            </td>
            <td>
              <span class="status-chip" :class="s._online ? 'ok' : 'off'">
                {{ s._online ? (isEn ? 'Online' : '在线') : (isEn ? 'Offline' : '离线') }}
              </span>
            </td>
            <td class="tabular">{{ formatPct(s.cpu) }}</td>
            <td class="tabular">{{ formatPct(getUsagePercent(s.ram_used, s.ram_total)) }}</td>
            <td class="tabular">{{ formatPct(getUsagePercent(s.disk_used, s.disk_total)) }}</td>
            <td class="tabular">
              <span class="gold">↑ {{ formatSpeed(s.net_out_speed, speedUnit) }}</span>
              <span class="tbl-sep"> · </span>
              <span>↓ {{ formatSpeed(s.net_in_speed, speedUnit) }}</span>
            </td>
            <td class="tabular">{{ s.tcp_conn ?? '—' }} / {{ s.udp_conn ?? '—' }}</td>
            <td class="tabular">{{ formatBytes(getMonthlyTrafficUsed(s)) }}</td>
            <td class="tabular gold">{{ formatAvgPing(s) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- COMPACT VIEW -->
    <div v-else-if="viewMode === 'compact'" class="prem-compact-list">
      <article
        v-for="s in filteredServers"
        :key="s._uid"
        class="prem-compact-card"
        :class="{ offline: !s._online }"
        @click="$emit('open-server', s)"
      >
        <div class="compact-left">
          <span class="status-dot" :class="s._online ? 'ok' : 'off'"></span>
          <img v-if="s.region" :src="getFlagUrl(s.region)" :alt="s.region" class="flag-sm" @error="hideImg" />
          <strong class="compact-name">{{ s.name }}</strong>
          <span v-if="s.server_group" class="prem-tag-chip">{{ s.server_group }}</span>
        </div>
        <div class="compact-metrics tabular">
          <span>CPU <b class="gold">{{ formatPct(s.cpu) }}</b></span>
          <span>{{ isEn ? 'RAM' : '内存' }} <b class="gold">{{ formatPct(getUsagePercent(s.ram_used, s.ram_total)) }}</b></span>
          <span>{{ isEn ? 'Disk' : '硬盘' }} <b class="gold">{{ formatPct(getUsagePercent(s.disk_used, s.disk_total)) }}</b></span>
          <span class="gold">↑ {{ formatSpeed(s.net_out_speed, speedUnit) }}</span>
          <span>↓ {{ formatSpeed(s.net_in_speed, speedUnit) }}</span>
          <span class="gold">{{ formatAvgPing(s) }}</span>
        </div>
      </article>
    </div>

    <!-- PREMIUM BLACK-GOLD SERVER CARDS (3-col grid matching premium.png) -->
    <div v-else class="prem-card-grid">
      <article
        v-for="s in filteredServers"
        :key="s._uid"
        class="prem-server-card"
        :class="{ offline: !s._online }"
        @click="$emit('open-server', s)"
      >
        <!-- Header -->
        <header class="prem-card-head">
          <div class="prem-card-title-wrap">
            <img v-if="s.region" :src="getFlagUrl(s.region)" :alt="s.region" class="flag-md" @error="hideImg" />
            <h2 class="prem-card-title">{{ s.name }}</h2>
          </div>
          <div class="prem-card-status">
            <span class="prem-grade-pill" :class="s._online ? healthGrade(s).cls : 'off'">
              {{ s._online ? healthGrade(s).label : (isEn ? 'Offline' : '离线') }}
            </span>
            <img :src="getOsIconUrl(s.os)" :alt="getOsShortName(s.os)" :title="s.os || ''" class="os-icon" @error="hideImg" />
            <span class="prem-live-flag" :class="s._online ? 'ok' : 'off'">
              • {{ s._online ? (isEn ? 'Online' : '在线') : (isEn ? 'Off' : '离线') }} ›
            </span>
          </div>
        </header>

        <!-- 3-Column Inline Resource Bars (CPU / RAM / Disk) -->
        <div class="prem-meter-row">
          <div class="prem-meter">
            <div class="prem-meter-top">
              <span>CPU</span>
              <strong class="tabular">{{ formatIntPct(s.cpu) }}</strong>
            </div>
            <div class="prem-bar-track">
              <div class="prem-bar-fill" :class="barLevel(s.cpu)" :style="{ width: `${clampPct(s.cpu)}%` }"></div>
            </div>
          </div>

          <div class="prem-meter">
            <div class="prem-meter-top">
              <span>{{ isEn ? 'RAM' : '内存' }}</span>
              <strong class="tabular">{{ formatIntPct(getUsagePercent(s.ram_used, s.ram_total)) }}</strong>
            </div>
            <div class="prem-bar-track">
              <div
                class="prem-bar-fill"
                :class="barLevel(getUsagePercent(s.ram_used, s.ram_total))"
                :style="{ width: `${getUsagePercent(s.ram_used, s.ram_total)}%` }"
              ></div>
            </div>
          </div>

          <div class="prem-meter">
            <div class="prem-meter-top">
              <span>{{ isEn ? 'Disk' : '硬盘' }}</span>
              <strong class="tabular">{{ formatIntPct(getUsagePercent(s.disk_used, s.disk_total)) }}</strong>
            </div>
            <div class="prem-bar-track">
              <div
                class="prem-bar-fill"
                :class="barLevel(getUsagePercent(s.disk_used, s.disk_total))"
                :style="{ width: `${getUsagePercent(s.disk_used, s.disk_total)}%` }"
              ></div>
            </div>
          </div>
        </div>

        <!-- Telemetry Strip: Upload / Download / TCP / UDP -->
        <div class="prem-telem-strip tabular">
          <span><b class="gold">↑</b> {{ formatSpeed(s.net_out_speed, speedUnit) }}</span>
          <span><b class="gold">↓</b> {{ formatSpeed(s.net_in_speed, speedUnit) }}</span>
          <span>TCP <b>{{ s.tcp_conn ?? '—' }}</b></span>
          <span>UDP <b>{{ s.udp_conn ?? '—' }}</b></span>
        </div>

        <!-- Live Activity Sparkline (from live WS session ticks, zero extra REST) -->
        <div class="prem-activity-box">
          <div class="prem-act-head">
            <span class="prem-act-legend">
              <i class="dot-gold"></i> CPU / {{ isEn ? 'Activity' : '实时脉冲' }}
            </span>
            <span class="prem-muted tabular">{{ s.cpu_cores ? `${s.cpu_cores}C` : '' }} · {{ formatUptime(s.boot_time, isEn) }}</span>
          </div>
          <SparklineChart
            mode="area"
            :values="nodeLiveTrail(s)"
            color="#e5c367"
            :fill-opacity="0.18"
            :vb-width="280"
            :vb-height="36"
            label="node activity"
          />
        </div>

        <!-- Bottom Split: Monthly Traffic & Current Latency -->
        <div class="prem-card-bottom">
          <div class="prem-bot-col">
            <div class="prem-muted xs">{{ isEn ? 'Cycle Traffic' : '周期流量' }}</div>
            <div class="prem-bot-val tabular">
              {{ formatBytes(getMonthlyTrafficUsed(s), 1) }}
              <span v-if="parseTrafficLimitBytes(s.traffic_limit) > 0" class="prem-muted"> / {{ s.traffic_limit }}</span>
            </div>
            <div class="prem-muted xs tabular">
              ↓ {{ formatBytes(s.net_rx_monthly, 1) }} · ↑ {{ formatBytes(s.net_tx_monthly, 1) }}
            </div>
          </div>

          <div class="prem-bot-bars">
            <SparklineChart
              mode="bars"
              :values="nodeCarrierBars(s)"
              color="#9a7228"
              highlight-color="#f2d28b"
              :vb-width="76"
              :vb-height="34"
              label="carrier bars"
            />
          </div>

          <div class="prem-bot-col right">
            <div class="prem-muted xs">{{ isEn ? 'Latency' : '当前延迟' }}</div>
            <div class="prem-bot-val gold tabular">{{ formatAvgPing(s) }}</div>
            <div class="prem-muted xs tabular">
              <template v-if="getAverageLoss(s) !== false">
                {{ isEn ? 'Loss' : '丢包' }} {{ Number(getAverageLoss(s)).toFixed(1) }}%
              </template>
              <template v-else>{{ s.server_group || '—' }}</template>
            </div>
          </div>
        </div>

        <!-- Optional Latency Window Strip (only when show_three_net_details === true & ping window non-empty) -->
        <div
          v-if="showThreeNetDetails && getPingWindowSeries(s).length > 1"
          class="prem-ping-spark"
        >
          <SparklineChart
            mode="line"
            :values="getPingWindowSeries(s)"
            color="#f2d28b"
            :stroke-width="1.6"
            :vb-width="280"
            :vb-height="24"
            label="latency window"
          />
        </div>

        <!-- Optional Billing / Expiry strip -->
        <footer v-if="hasBillingFooter(s)" class="prem-card-foot tabular">
          <span v-if="sysConfig.show_expire !== false && getExpireInfo(s.expire_date)">
            {{ formatExpireText(getExpireInfo(s.expire_date)) }}
          </span>
          <span v-else>{{ s.server_group || '' }}</span>
          <span v-if="sysConfig.show_price !== false && formatPrice(s, isEn)" class="gold">
            {{ formatPrice(s, isEn) }}
          </span>
        </footer>
      </article>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import RegionGlobe from './RegionGlobe.vue'
import SparklineChart from './SparklineChart.vue'
import { getFlagUrl } from '../utils/config'
import { getOsIconUrl, getOsShortName } from '../utils/osIcon'
import { getRegionLabel } from '../utils/geo'
import {
  formatBytes,
  formatMB,
  formatSpeed,
  formatUptime,
  formatPrice,
  formatPingVal,
  getExpireInfo,
  getMonthlyTrafficUsed,
  parseTrafficLimitBytes,
  getUsagePercent,
  getAveragePing,
  getAverageLoss,
  getProbeChannels
} from '../utils/format'

const props = defineProps({
  servers: { type: Array, default: () => [] },
  filteredServers: { type: Array, default: () => [] },
  stats: { type: Object, required: true },
  sysConfig: { type: Object, default: () => ({}) },
  siteConfig: { type: Object, default: () => ({}) },
  regionList: { type: Array, default: () => [] },
  groups: { type: Array, default: () => [] },
  viewMode: { type: String, default: 'card' },
  speedUnit: { type: String, default: 'bytes' },
  isEn: { type: Boolean, default: false },
  searchQuery: { type: String, default: '' },
  statusFilter: { type: String, default: 'all' },
  selectedRegion: { type: String, default: '' },
  selectedGroup: { type: String, default: '' },
  sortBy: { type: String, default: 'default' },
  speedHistoryIn: { type: Array, default: () => [] },
  speedHistoryOut: { type: Array, default: () => [] },
  peakIn: { type: Number, default: 0 },
  peakOut: { type: Number, default: 0 },
  serverTrails: { type: Object, default: () => ({}) }
})

defineEmits([
  'update:searchQuery',
  'update:statusFilter',
  'update:selectedRegion',
  'update:selectedGroup',
  'update:sortBy',
  'open-server'
])

const showThreeNetDetails = computed(() => props.sysConfig?.show_three_net_details === true)

const totalCores = computed(() => props.servers.reduce((a, s) => a + (Number(s.cpu_cores) || 0), 0))
const totalRamTotal = computed(() => props.servers.reduce((a, s) => a + (Number(s.ram_total) || 0), 0))
const totalMonthlyRx = computed(() => props.servers.reduce((a, s) => a + (Number(s.net_rx_monthly) || 0), 0))
const totalMonthlyTx = computed(() => props.servers.reduce((a, s) => a + (Number(s.net_tx_monthly) || 0), 0))
const totalMonthlyTraffic = computed(() => props.servers.reduce((a, s) => a + getMonthlyTrafficUsed(s), 0))

const nodeTrafficBars = computed(() => {
  const vals = props.servers.map((s) => getMonthlyTrafficUsed(s))
  while (vals.length < 7) vals.unshift(0)
  return vals.slice(-10)
})

const topHotspots = computed(() => {
  const online = props.servers.filter((s) => s._online)
  const list = online.map((s) => ({
    id: s._uid,
    name: s.name,
    bw: (Number(s.net_in_speed) || 0) + (Number(s.net_out_speed) || 0)
  }))
  const totalBw = list.reduce((a, b) => a + b.bw, 0)
  return list
    .sort((a, b) => b.bw - a.bw)
    .slice(0, 5)
    .map((item) => ({
      ...item,
      pct: totalBw > 0 ? Math.round((item.bw / totalBw) * 100) : Math.round(100 / Math.max(1, list.length))
    }))
})

function clampPct(v) {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0
}

function formatPct(v) {
  const n = Number(v)
  return Number.isFinite(n) ? `${n.toFixed(1)}%` : '—'
}

function formatIntPct(v) {
  const n = Number(v)
  return Number.isFinite(n) ? `${Math.round(n)}%` : '—'
}

function barLevel(pct) {
  const n = Number(pct)
  if (!Number.isFinite(n)) return ''
  if (n >= 90) return 'crit'
  if (n >= 75) return 'warn'
  return ''
}

function healthGrade(s) {
  const cpu = Number(s.cpu) || 0
  const ram = getUsagePercent(s.ram_used, s.ram_total)
  const loss = getAverageLoss(s)
  const score = Math.max(0, Math.round(100 - Math.max(0, cpu - 70) * 0.8 - Math.max(0, ram - 75) * 0.8 - (typeof loss === 'number' ? loss * 3 : 0)))
  if (score >= 90) return { label: props.isEn ? `${score} · Prime` : `${score} · 卓越`, cls: 'ok' }
  if (score >= 70) return { label: props.isEn ? `${score} · Good` : `${score} · 良好`, cls: 'warn' }
  return { label: props.isEn ? `${score} · Busy` : `${score} · 高载`, cls: 'crit' }
}

function formatAvgPing(s) {
  const avg = getAveragePing(s)
  if (avg === false) return '—'
  return formatPingVal(avg, props.isEn)
}

function nodeLiveTrail(s) {
  const arr = props.serverTrails?.[s._uid]
  if (Array.isArray(arr) && arr.length >= 2) return arr
  const base = Number(s.cpu) || 5
  return [base, base]
}

function nodeCarrierBars(s) {
  const channels = getProbeChannels(s, props.siteConfig)
  const vals = channels.map((c) => (typeof c.ping === 'number' ? c.ping : 0))
  if (vals.length >= 3) return vals.slice(0, 6)
  return [
    clampPct(s.cpu),
    getUsagePercent(s.ram_used, s.ram_total),
    getUsagePercent(s.disk_used, s.disk_total),
    Math.min(100, ((Number(s.net_in_speed) || 0) / (1024 * 1024)) * 20),
    Math.min(100, ((Number(s.net_out_speed) || 0) / (1024 * 1024)) * 20)
  ]
}

function getPingWindowSeries(s) {
  if (!Array.isArray(s.ping) || s.ping.length === 0) return []
  return s.ping.map((pt) => {
    const nums = ['ct', 'cu', 'cm', 'bd']
      .map((k) => pt?.[k])
      .filter((v) => typeof v === 'number' && Number.isFinite(v))
    return nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : null
  })
}

function hasBillingFooter(s) {
  return (props.sysConfig?.show_expire !== false && Boolean(getExpireInfo(s.expire_date))) ||
    (props.sysConfig?.show_price !== false && Boolean(formatPrice(s, props.isEn)))
}

function formatExpireText(info) {
  if (!info) return ''
  if (info.expired) return props.isEn ? `Expired ${Math.abs(info.days)}d ago` : `已过期 ${Math.abs(info.days)} 天`
  return props.isEn ? `${info.days}d remaining` : `剩余 ${info.days} 天`
}

function hideImg(e) {
  e.target.style.display = 'none'
}
</script>
