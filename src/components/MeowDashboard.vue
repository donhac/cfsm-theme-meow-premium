<template>
  <div class="meow-page">
    <!-- Top Bento Overview Row -->
    <section class="meow-overview-row">
      <div class="meow-kpi-card">
        <div class="meow-kpi-grid">
          <!-- 1. Servers -->
          <div class="meow-kpi-cell">
            <div class="meow-kpi-label">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><circle cx="6" cy="6.5" r="1"/><circle cx="6" cy="17.5" r="1"/></svg>
              <span>{{ isEn ? 'Servers' : '服务器' }}</span>
            </div>
            <div class="meow-kpi-big tabular">
              <span class="c-green">{{ stats.online }}</span>
              <span class="meow-kpi-slash"> / {{ stats.total }} {{ isEn ? 'online' : '在线' }}</span>
            </div>
            <div class="meow-kpi-sub tabular">
              {{ isEn ? 'Offline' : '离线' }} <b class="c-red">{{ stats.offline }}</b>
              · {{ regionList.length }} {{ isEn ? 'regions' : '个地区' }}
            </div>
          </div>

          <!-- 2. Live Speed -->
          <div class="meow-kpi-cell meow-kpi-with-chart">
            <div>
              <div class="meow-kpi-label">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                <span>{{ isEn ? 'Live Bandwidth' : '实时网速' }}</span>
              </div>
              <div class="meow-speed-pair tabular">
                <span class="c-green">↓ {{ formatSpeed(stats.globalSpeedIn, speedUnit) }}</span>
                <span class="c-orange">↑ {{ formatSpeed(stats.globalSpeedOut, speedUnit) }}</span>
              </div>
              <div class="meow-kpi-sub tabular">
                {{ isEn ? 'Peak' : '峰值' }} ↓ {{ formatSpeed(peakIn, speedUnit) }} · ↑ {{ formatSpeed(peakOut, speedUnit) }}
              </div>
            </div>
            <div class="meow-mini-chart">
              <SparklineChart
                mode="dual"
                :values="speedHistoryIn"
                :secondary-values="speedHistoryOut"
                color="#16a34a"
                secondary-color="#ea580c"
                :vb-width="110"
                :vb-height="42"
                label="live speed"
              />
            </div>
          </div>

          <!-- 3. Connections -->
          <div class="meow-kpi-cell meow-kpi-with-chart">
            <div>
              <div class="meow-kpi-label">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                <span>{{ isEn ? 'Connections' : '连接数' }}</span>
              </div>
              <div class="meow-kpi-big tabular">{{ totalConnections.toLocaleString() }}</div>
              <div class="meow-kpi-sub tabular">
                TCP {{ totalTcp.toLocaleString() }} · UDP {{ totalUdp.toLocaleString() }}
              </div>
            </div>
            <div class="meow-mini-chart">
              <SparklineChart
                mode="area"
                :values="connHistory"
                color="#3b82f6"
                :fill-opacity="0.18"
                :vb-width="110"
                :vb-height="42"
                label="connections"
              />
            </div>
          </div>

          <!-- 4. Monthly Traffic -->
          <div class="meow-kpi-cell meow-kpi-with-chart">
            <div>
              <div class="meow-kpi-label">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
                <span>{{ isEn ? 'Monthly Traffic' : '本月累计流量' }}</span>
              </div>
              <div class="meow-kpi-big tabular">{{ formatBytes(totalMonthlyTraffic) }}</div>
              <div class="meow-kpi-sub tabular">
                ↓ {{ formatBytes(totalMonthlyRx) }} · ↑ {{ formatBytes(totalMonthlyTx) }}
              </div>
            </div>
            <div class="meow-mini-chart">
              <SparklineChart
                mode="bars"
                :values="nodeTrafficBars"
                color="#e598b5"
                highlight-color="#b02e63"
                :vb-width="110"
                :vb-height="42"
                label="monthly traffic"
              />
            </div>
          </div>

          <!-- 5. Quota & Network Quality -->
          <div class="meow-kpi-cell">
            <div class="meow-kpi-label">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <span>{{ isEn ? 'Quota · Network Quality' : '流量额度 · 网络质量' }}</span>
            </div>
            <div class="meow-kpi-big tabular">
              <span v-if="totalLimitBytes > 0">{{ quotaPct.toFixed(0) }}%</span>
              <span v-else>{{ avgClusterCpu.toFixed(1) }}%</span>
              <span class="meow-kpi-metric-sep">
                {{ avgClusterPing !== null ? `${Math.round(avgClusterPing)} ms` : '—' }}
              </span>
            </div>
            <div class="meow-quota-bar-row">
              <div class="meow-bar-track">
                <div class="meow-bar-fill" :style="{ width: `${Math.min(100, totalLimitBytes > 0 ? quotaPct : avgClusterCpu)}%` }"></div>
              </div>
              <span class="meow-kpi-sub tabular">
                <template v-if="totalLimitBytes > 0">{{ formatBytes(totalMonthlyTraffic) }} / {{ formatBytes(totalLimitBytes) }}</template>
                <template v-else>{{ isEn ? 'Avg CPU' : '平均负载' }}</template>
                <template v-if="avgClusterLoss !== null"> · {{ isEn ? 'Loss' : '丢包' }} {{ avgClusterLoss.toFixed(1) }}%</template>
              </span>
            </div>
          </div>

          <!-- 6. Renewals or Cluster Capacity -->
          <div class="meow-kpi-cell">
            <template v-if="showExpireOrPrice && upcomingRenewals.length > 0">
              <div class="meow-kpi-label">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                <span>{{ isEn ? 'Renewals' : '续费提醒' }}</span>
              </div>
              <div class="meow-renew-split">
                <div>
                  <div class="meow-kpi-big tabular">
                    <span class="c-orange">{{ expiringCount }}</span>
                    <span class="meow-kpi-slash"> {{ isEn ? 'due ≤30d' : '台 30天内到期' }}</span>
                  </div>
                  <div class="meow-kpi-sub">{{ isEn ? 'Active subscriptions' : '已登记到期节点' }}</div>
                </div>
                <div class="meow-renew-list">
                  <div v-for="r in upcomingRenewals.slice(0, 3)" :key="r.id" class="meow-renew-item">
                    <span class="truncate">{{ r.name }}</span>
                    <span class="tabular">{{ r.days >= 0 ? (isEn ? `${r.days}d` : `${r.days} 天`) : (isEn ? 'Expired' : '已到期') }}</span>
                  </div>
                </div>
              </div>
            </template>
            <template v-else>
              <div class="meow-kpi-label">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/></svg>
                <span>{{ isEn ? 'Cluster Capacity' : '集群算力总览' }}</span>
              </div>
              <div class="meow-kpi-big tabular">
                {{ totalCores }} <span class="meow-kpi-slash">{{ isEn ? 'vCPU' : '核' }}</span>
              </div>
              <div class="meow-kpi-sub tabular">
                {{ isEn ? 'RAM' : '内存' }} {{ formatMB(totalRamUsed) }} / {{ formatMB(totalRamTotal) }}
                · {{ isEn ? 'Disk' : '磁盘' }} {{ formatMB(totalDiskTotal) }}
              </div>
            </template>
          </div>
        </div>
      </div>

      <!-- Right: Soft Pink 3D Globe -->
      <div class="meow-globe-card">
        <RegionGlobe
          :regions="regionList"
          theme="meow"
          :selected-region="selectedRegion"
          :is-en="isEn"
          :compact="true"
          @select-region="$emit('update:selectedRegion', $event)"
        />
      </div>
    </section>

    <!-- Toolbar -->
    <section class="meow-toolbar">
      <div class="meow-search-box">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input
          type="text"
          :value="searchQuery"
          :placeholder="isEn ? 'Search server name, group, tag...' : '搜索服务器名称、分组、标签...'"
          @input="$emit('update:searchQuery', $event.target.value)"
        />
      </div>

      <div class="meow-filter-pills">
        <button
          type="button"
          class="meow-pill"
          :class="{ active: statusFilter === 'all' }"
          @click="$emit('update:statusFilter', 'all')"
        >
          {{ isEn ? 'All' : '全部' }} <span class="tabular">{{ stats.total }}</span>
        </button>
        <button
          type="button"
          class="meow-pill"
          :class="{ active: statusFilter === 'online' }"
          @click="$emit('update:statusFilter', 'online')"
        >
          {{ isEn ? 'Online' : '在线' }} <span class="c-green tabular">{{ stats.online }}</span>
        </button>
        <button
          type="button"
          class="meow-pill"
          :class="{ active: statusFilter === 'offline' }"
          @click="$emit('update:statusFilter', 'offline')"
        >
          {{ isEn ? 'Offline' : '离线' }} <span class="c-red tabular">{{ stats.offline }}</span>
        </button>
        <button
          v-if="expiringCount > 0"
          type="button"
          class="meow-pill"
          :class="{ active: statusFilter === 'expiring' }"
          @click="$emit('update:statusFilter', 'expiring')"
        >
          {{ isEn ? 'Due Soon' : '即将到期' }} <span class="c-orange tabular">{{ expiringCount }}</span>
        </button>
      </div>

      <div class="meow-selects">
        <select
          class="meow-select"
          :value="selectedRegion"
          :aria-label="isEn ? 'Filter by region' : '按地区筛选'"
          @change="$emit('update:selectedRegion', $event.target.value)"
        >
          <option value="">{{ isEn ? 'All Regions' : '全部地区' }}</option>
          <option v-for="r in regionList" :key="r.code" :value="r.code">
            {{ getRegionLabel(r.code, isEn) }} ({{ r.count }})
          </option>
        </select>

        <select
          v-if="groups.length > 1"
          class="meow-select"
          :value="selectedGroup"
          :aria-label="isEn ? 'Filter by group' : '按分组筛选'"
          @change="$emit('update:selectedGroup', $event.target.value)"
        >
          <option value="">{{ isEn ? 'All Groups' : '全部分组' }}</option>
          <option v-for="g in groups" :key="g" :value="g">{{ g }}</option>
        </select>

        <select
          class="meow-select"
          :value="sortBy"
          :aria-label="isEn ? 'Sort by' : '排序方式'"
          @change="$emit('update:sortBy', $event.target.value)"
        >
          <option value="default">{{ isEn ? 'Sort: Default' : '排序：默认顺序' }}</option>
          <option value="cpu">{{ isEn ? 'Sort: CPU' : '排序：CPU 占用' }}</option>
          <option value="ram">{{ isEn ? 'Sort: RAM' : '排序：内存占用' }}</option>
          <option value="speed">{{ isEn ? 'Sort: Bandwidth' : '排序：实时网速' }}</option>
          <option value="traffic">{{ isEn ? 'Sort: Traffic' : '排序：月流量' }}</option>
          <option value="ping">{{ isEn ? 'Sort: Latency' : '排序：最低延迟' }}</option>
        </select>
      </div>
    </section>

    <!-- Empty state -->
    <div v-if="filteredServers.length === 0" class="empty-state">
      {{ isEn ? 'No matching servers found.' : '没有匹配的服务器节点。' }}
    </div>

    <!-- TABLE VIEW -->
    <div v-else-if="viewMode === 'table'" class="meow-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>{{ isEn ? 'Server' : '服务器' }}</th>
            <th>{{ isEn ? 'Status' : '状态' }}</th>
            <th>CPU</th>
            <th>{{ isEn ? 'RAM' : '内存' }}</th>
            <th>{{ isEn ? 'Disk' : '硬盘' }}</th>
            <th>{{ isEn ? 'Speed' : '实时网速' }}</th>
            <th>{{ isEn ? 'Monthly' : '月流量' }}</th>
            <th>{{ isEn ? 'Latency' : '延迟' }}</th>
            <th>{{ isEn ? 'Uptime' : '运行时间' }}</th>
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
              <span class="c-green">↓ {{ formatSpeed(s.net_in_speed, speedUnit) }}</span>
              <span class="tbl-sep"> / </span>
              <span class="c-orange">↑ {{ formatSpeed(s.net_out_speed, speedUnit) }}</span>
            </td>
            <td class="tabular">{{ formatBytes(getMonthlyTrafficUsed(s)) }}</td>
            <td class="tabular">{{ formatAvgPing(s) }}</td>
            <td class="tabular">{{ formatUptime(s.boot_time, isEn) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- COMPACT VIEW -->
    <div v-else-if="viewMode === 'compact'" class="meow-compact-list">
      <article
        v-for="s in filteredServers"
        :key="s._uid"
        class="meow-compact-card"
        :class="{ offline: !s._online }"
        @click="$emit('open-server', s)"
      >
        <div class="compact-left">
          <span class="status-dot" :class="s._online ? 'ok' : 'off'"></span>
          <img v-if="s.region" :src="getFlagUrl(s.region)" :alt="s.region" class="flag-sm" @error="hideImg" />
          <strong class="compact-name">{{ s.name }}</strong>
          <span v-if="s.server_group" class="meow-tag-soft">{{ s.server_group }}</span>
        </div>
        <div class="compact-metrics tabular">
          <span>CPU <b>{{ formatPct(s.cpu) }}</b></span>
          <span>{{ isEn ? 'RAM' : '内存' }} <b>{{ formatPct(getUsagePercent(s.ram_used, s.ram_total)) }}</b></span>
          <span>{{ isEn ? 'Disk' : '硬盘' }} <b>{{ formatPct(getUsagePercent(s.disk_used, s.disk_total)) }}</b></span>
          <span class="c-green">↓ {{ formatSpeed(s.net_in_speed, speedUnit) }}</span>
          <span class="c-orange">↑ {{ formatSpeed(s.net_out_speed, speedUnit) }}</span>
          <span>{{ formatAvgPing(s) }}</span>
        </div>
      </article>
    </div>

    <!-- STANDARD MEOW CARDS (3-col grid matching meow-light.png) -->
    <div v-else class="meow-card-grid">
      <article
        v-for="s in filteredServers"
        :key="s._uid"
        class="meow-server-card"
        :class="{ offline: !s._online }"
        @click="$emit('open-server', s)"
      >
        <!-- Card Header -->
        <header class="meow-card-head">
          <div class="meow-card-title-wrap">
            <span class="status-dot" :class="s._online ? 'ok' : 'off'"></span>
            <img v-if="s.region" :src="getFlagUrl(s.region)" :alt="s.region" class="flag-md" @error="hideImg" />
            <h2 class="meow-card-title">{{ s.name }}</h2>
            <span class="meow-health-badge" :class="s._online ? 'ok' : 'off'">
              • {{ s._online ? (isEn ? 'Healthy' : '健康') : (isEn ? 'Offline' : '离线') }}
            </span>
          </div>
          <div class="meow-card-icons">
            <span v-if="s.ip_v4 === '1'" class="ip-badge">v4</span>
            <span v-if="s.ip_v6 === '1'" class="ip-badge">v6</span>
            <img :src="getOsIconUrl(s.os)" :alt="getOsShortName(s.os)" :title="s.os || ''" class="os-icon" @error="hideImg" />
          </div>
        </header>

        <!-- 2x2 Resource Bars -->
        <div class="meow-res-grid">
          <!-- CPU -->
          <div class="meow-res-item">
            <div class="meow-res-top">
              <span class="meow-res-label">CPU</span>
              <span class="meow-res-val tabular">{{ formatPct(s.cpu) }}</span>
            </div>
            <div class="meow-bar-track">
              <div class="meow-bar-fill" :class="barLevel(s.cpu)" :style="{ width: `${clampPct(s.cpu)}%` }"></div>
            </div>
            <div class="meow-res-foot tabular">
              <span>{{ s.cpu_cores ? `${s.cpu_cores} ${isEn ? 'Cores' : '核'}` : (s.arch || '—') }}</span>
              <span v-if="s.load_avg">{{ String(s.load_avg).split(' ')[0] }}</span>
            </div>
          </div>

          <!-- RAM -->
          <div class="meow-res-item">
            <div class="meow-res-top">
              <span class="meow-res-label">{{ isEn ? 'RAM' : '内存' }}</span>
              <span class="meow-res-val tabular">{{ formatPct(getUsagePercent(s.ram_used, s.ram_total)) }}</span>
            </div>
            <div class="meow-bar-track">
              <div
                class="meow-bar-fill"
                :class="barLevel(getUsagePercent(s.ram_used, s.ram_total))"
                :style="{ width: `${getUsagePercent(s.ram_used, s.ram_total)}%` }"
              ></div>
            </div>
            <div class="meow-res-foot tabular">
              <span>{{ formatMB(s.ram_used) }} / {{ formatMB(s.ram_total) }}</span>
            </div>
          </div>

          <!-- Disk -->
          <div class="meow-res-item">
            <div class="meow-res-top">
              <span class="meow-res-label">{{ isEn ? 'Disk' : '硬盘' }}</span>
              <span class="meow-res-val tabular">{{ formatPct(getUsagePercent(s.disk_used, s.disk_total)) }}</span>
            </div>
            <div class="meow-bar-track">
              <div
                class="meow-bar-fill"
                :class="barLevel(getUsagePercent(s.disk_used, s.disk_total))"
                :style="{ width: `${getUsagePercent(s.disk_used, s.disk_total)}%` }"
              ></div>
            </div>
            <div class="meow-res-foot tabular">
              <span>{{ formatMB(s.disk_used) }} / {{ formatMB(s.disk_total) }}</span>
            </div>
          </div>

          <!-- Monthly Traffic -->
          <div class="meow-res-item">
            <div class="meow-res-top">
              <span class="meow-res-label">{{ isEn ? 'Traffic' : '流量' }}</span>
              <span class="meow-res-val tabular">
                <template v-if="parseTrafficLimitBytes(s.traffic_limit) > 0">
                  {{ formatBytes(getMonthlyTrafficUsed(s), 1) }} / {{ s.traffic_limit }}
                </template>
                <template v-else>{{ formatBytes(getMonthlyTrafficUsed(s), 1) }}</template>
              </span>
            </div>
            <div class="meow-bar-track">
              <div
                class="meow-bar-fill"
                :class="barLevel(trafficQuotaPct(s))"
                :style="{ width: `${trafficQuotaPct(s)}%` }"
              ></div>
            </div>
            <div class="meow-res-foot tabular">
              <span>{{ parseTrafficLimitBytes(s.traffic_limit) > 0 ? `${Math.round(trafficQuotaPct(s))}%` : (isEn ? 'Monthly' : '本月累计') }}</span>
              <span v-if="s.reset_day">{{ isEn ? `Reset ${s.reset_day}th` : `${s.reset_day}日重置` }}</span>
            </div>
          </div>
        </div>

        <!-- 3 Almond Inset Stat Boxes -->
        <div class="meow-inset-row">
          <div class="meow-inset-box">
            <div class="meow-inset-title">{{ isEn ? 'Speed' : '网速' }}</div>
            <div class="meow-inset-val c-green tabular">↓ {{ formatSpeed(s.net_in_speed, speedUnit) }}</div>
            <div class="meow-inset-val c-orange tabular">↑ {{ formatSpeed(s.net_out_speed, speedUnit) }}</div>
          </div>
          <div class="meow-inset-box">
            <div class="meow-inset-title">{{ isEn ? 'Connections' : '系统连接数' }}</div>
            <div class="meow-inset-val tabular">TCP {{ s.tcp_conn ?? '—' }}</div>
            <div class="meow-inset-val tabular">UDP {{ s.udp_conn ?? '—' }}</div>
          </div>
          <div class="meow-inset-box">
            <div class="meow-inset-title">{{ isEn ? 'Since Boot' : '开机以来' }}</div>
            <div class="meow-inset-val tabular">↓ {{ formatBytes(s.net_rx, 1) }}</div>
            <div class="meow-inset-val tabular">↑ {{ formatBytes(s.net_tx, 1) }}</div>
          </div>
        </div>

        <!-- Three-Net Segmented Latency / Loss Heat Strips (strictly from /api/servers ping/loss window) -->
        <div
          v-if="showThreeNetDetails && getCardChannels(s).length > 0"
          class="meow-ping-strips"
        >
          <div
            v-for="ch in getCardChannels(s)"
            :key="ch.key"
            class="meow-ping-row"
          >
            <div class="meow-ping-meta">
              <span class="meow-ping-pill">{{ ch.label }}</span>
              <div class="meow-ping-nums tabular">
                <strong>{{ formatPingVal(ch.ping, isEn) }}</strong>
                <span v-if="ch.loss !== undefined" class="meow-loss-pill" :class="{ bad: ch.loss === null || ch.loss >= 5 }">
                  {{ isEn ? 'Loss' : '丢包' }} {{ formatLossVal(ch.loss) }}
                </span>
              </div>
            </div>
            <div v-if="ch.segments.length > 0" class="meow-heat-blocks" :title="`${ch.label}`">
              <i
                v-for="(seg, idx) in ch.segments"
                :key="idx"
                class="heat-seg"
                :class="seg.cls"
                :title="seg.tip"
              ></i>
            </div>
          </div>
        </div>

        <!-- Card Footer -->
        <footer class="meow-card-foot">
          <span class="tabular">
            <template v-if="sysConfig.show_expire !== false && getExpireInfo(s.expire_date)">
              {{ formatExpireText(getExpireInfo(s.expire_date)) }}
            </template>
            <template v-else>
              {{ isEn ? 'Uptime' : '运行' }} {{ formatUptime(s.boot_time, isEn) }}
            </template>
          </span>
          <span v-if="sysConfig.show_price !== false && formatPrice(s, isEn)" class="meow-price-text tabular">
            {{ formatPrice(s, isEn) }}
          </span>
          <span v-else-if="s.server_group" class="meow-group-foot">{{ s.server_group }}</span>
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
  formatLossVal,
  getExpireInfo,
  getMonthlyTrafficUsed,
  parseTrafficLimitBytes,
  getUsagePercent,
  getProbeChannels,
  getAveragePing,
  getAverageLoss,
  getPingSeverity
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
  connHistory: { type: Array, default: () => [] },
  peakIn: { type: Number, default: 0 },
  peakOut: { type: Number, default: 0 }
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
const showExpireOrPrice = computed(() => props.sysConfig?.show_expire !== false || props.sysConfig?.show_price !== false)

const totalTcp = computed(() => props.servers.reduce((acc, s) => acc + (s._online ? (Number(s.tcp_conn) || 0) : 0), 0))
const totalUdp = computed(() => props.servers.reduce((acc, s) => acc + (s._online ? (Number(s.udp_conn) || 0) : 0), 0))
const totalConnections = computed(() => totalTcp.value + totalUdp.value)

const totalMonthlyRx = computed(() => props.servers.reduce((acc, s) => acc + (Number(s.net_rx_monthly) || 0), 0))
const totalMonthlyTx = computed(() => props.servers.reduce((acc, s) => acc + (Number(s.net_tx_monthly) || 0), 0))
const totalMonthlyTraffic = computed(() => props.servers.reduce((acc, s) => acc + getMonthlyTrafficUsed(s), 0))
const totalLimitBytes = computed(() => props.servers.reduce((acc, s) => acc + parseTrafficLimitBytes(s.traffic_limit), 0))
const quotaPct = computed(() => (totalLimitBytes.value > 0 ? Math.min(100, (totalMonthlyTraffic.value / totalLimitBytes.value) * 100) : 0))

const nodeTrafficBars = computed(() => {
  const vals = props.servers.map((s) => getMonthlyTrafficUsed(s))
  while (vals.length < 8) vals.unshift(0)
  return vals.slice(-12)
})

const avgClusterCpu = computed(() => {
  const online = props.servers.filter((s) => s._online && Number.isFinite(Number(s.cpu)))
  if (!online.length) return 0
  return online.reduce((a, s) => a + Number(s.cpu), 0) / online.length
})

const avgClusterPing = computed(() => {
  const vals = props.servers
    .filter((s) => s._online)
    .map((s) => getAveragePing(s))
    .filter((v) => typeof v === 'number' && Number.isFinite(v))
  if (!vals.length) return null
  return vals.reduce((a, b) => a + b, 0) / vals.length
})

const avgClusterLoss = computed(() => {
  const vals = props.servers
    .filter((s) => s._online)
    .map((s) => getAverageLoss(s))
    .filter((v) => typeof v === 'number' && Number.isFinite(v))
  if (!vals.length) return null
  return vals.reduce((a, b) => a + b, 0) / vals.length
})

const totalCores = computed(() => props.servers.reduce((a, s) => a + (Number(s.cpu_cores) || 0), 0))
const totalRamUsed = computed(() => props.servers.reduce((a, s) => a + (s._online ? (Number(s.ram_used) || 0) : 0), 0))
const totalRamTotal = computed(() => props.servers.reduce((a, s) => a + (Number(s.ram_total) || 0), 0))
const totalDiskTotal = computed(() => props.servers.reduce((a, s) => a + (Number(s.disk_total) || 0), 0))

const upcomingRenewals = computed(() =>
  props.servers
    .map((s) => {
      const info = getExpireInfo(s.expire_date)
      return info ? { id: s._uid, name: s.name, days: info.days, expiringSoon: info.expiringSoon, expired: info.expired } : null
    })
    .filter(Boolean)
    .sort((a, b) => a.days - b.days)
)

const expiringCount = computed(() => upcomingRenewals.value.filter((r) => r.expiringSoon || r.expired).length)

function clampPct(v) {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0
}

function formatPct(v) {
  const n = Number(v)
  return Number.isFinite(n) ? `${n.toFixed(1)}%` : '—'
}

function barLevel(pct) {
  const n = Number(pct)
  if (!Number.isFinite(n)) return ''
  if (n >= 90) return 'crit'
  if (n >= 72) return 'warn'
  return ''
}

function trafficQuotaPct(s) {
  const limit = parseTrafficLimitBytes(s.traffic_limit)
  if (limit <= 0) {
    const used = getMonthlyTrafficUsed(s)
    return used > 0 ? 18 : 0
  }
  return Math.min(100, (getMonthlyTrafficUsed(s) / limit) * 100)
}

function formatAvgPing(s) {
  const avg = getAveragePing(s)
  if (avg === false) return '—'
  return formatPingVal(avg, props.isEn)
}

function formatExpireText(info) {
  if (!info) return ''
  if (info.expired) return props.isEn ? `Expired ${Math.abs(info.days)}d ago` : `已过期 ${Math.abs(info.days)} 天`
  return props.isEn ? `${info.days}d left` : `剩余 ${info.days} 天`
}

function getCardChannels(server) {
  const channels = getProbeChannels(server, props.siteConfig).slice(0, 4)
  const windowPing = Array.isArray(server.ping) ? server.ping : []
  const windowLoss = Array.isArray(server.loss) ? server.loss : []
  const windowKeys = new Set(['ct', 'cu', 'cm', 'bd'])

  return channels.map((ch) => {
    let segments = []
    if (windowKeys.has(ch.key) && windowPing.length > 0) {
      segments = windowPing.slice(-20).map((pt, i) => {
        const val = pt?.[ch.key]
        const lossVal = windowLoss[i]?.[ch.key]
        const cls = val === false || val === undefined ? 'idle' : getPingSeverity(val)
        const timeStr = pt?.ts ? new Date(pt.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
        const valStr = val === null ? (props.isEn ? 'Timeout' : '超时') : (typeof val === 'number' ? `${Math.round(val)} ms` : '—')
        const lossStr = typeof lossVal === 'number' ? ` · ${lossVal.toFixed(1)}%` : ''
        return { cls, tip: `${timeStr} ${valStr}${lossStr}` }
      })
    }
    return { ...ch, segments }
  })
}

function hideImg(e) {
  e.target.style.display = 'none'
}
</script>
