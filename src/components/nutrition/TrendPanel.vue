<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import * as echarts from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

import { useAuthStore, useNutritionStore } from '../../stores'
import { buildDateRangeKeys } from '../../utils/date'
import { buildTrendData, formatNumber } from '../../utils/nutrition'

echarts.use([BarChart, LineChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

type ChartMode = 'caloriesWeight' | 'macros'

const RANGE_OPTIONS = [
  { label: '近 7 天', value: 7 },
  { label: '近 30 天', value: 30 },
]

const MODE_OPTIONS = [
  { label: '熱量與體重', value: 'caloriesWeight' },
  { label: '三大營養素', value: 'macros' },
]

const authStore = useAuthStore()
const nutritionStore = useNutritionStore()
const { currentUser } = storeToRefs(authStore)
const { historyError, historyLoading, mergedLogsByDate, selectedDate, tdee } = storeToRefs(nutritionStore)

const rangeDays = ref(7)
const chartMode = ref<ChartMode>('caloriesWeight')
const chartContainerRef = ref<HTMLDivElement | null>(null)
let chartInstance: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null

const dateKeys = computed(() => buildDateRangeKeys(selectedDate.value, rangeDays.value))
const trendData = computed(() => buildTrendData(dateKeys.value, mergedLogsByDate.value, tdee.value))
const summary = computed(() => trendData.value.summary)

const weightChangeLabel = computed(() => {
  const change = summary.value.weightChangeKg
  if (change === null) {
    return '尚無變化對照'
  }

  const sign = change > 0 ? '+' : ''
  return `區間 ${sign}${formatNumber(change, 1)} kg`
})

watch(
  [selectedDate, rangeDays, currentUser],
  ([dateKey, days, user]) => {
    if (!user) {
      return
    }

    const keys = buildDateRangeKeys(dateKey, days)
    if (keys.length) {
      void nutritionStore.loadHistoryRange(keys[0], keys[keys.length - 1])
    }
  },
  { immediate: true },
)

function buildChartOption(): echarts.EChartsCoreOption {
  const points = trendData.value.points
  const labels = points.map((point) => point.label)

  if (chartMode.value === 'macros') {
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter(params: unknown) {
          const items = Array.isArray(params) ? params : []
          const dataIndex = (items[0] as { dataIndex?: number } | undefined)?.dataIndex
          if (typeof dataIndex !== 'number') {
            return ''
          }
          const point = points[dataIndex]
          if (!point) {
            return ''
          }
          return [
            `<strong>${point.date}</strong>`,
            `蛋白質：${formatNumber(point.protein)} g`,
            `碳水：${formatNumber(point.carb)} g`,
            `脂肪：${formatNumber(point.fat)} g`,
            `總熱量：${formatNumber(point.calories, 0)} kcal`,
          ].join('<br/>')
        },
      },
      legend: {
        bottom: 0,
        textStyle: { color: '#475569' },
      },
      grid: {
        left: 48,
        right: 20,
        top: 24,
        bottom: 42,
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: { color: '#475569' },
      },
      yAxis: {
        type: 'value',
        name: 'g',
        nameTextStyle: { color: '#64748b' },
        axisLabel: { color: '#475569' },
        splitLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.25)' } },
      },
      series: [
        {
          name: '蛋白質 (g)',
          type: 'bar',
          stack: 'macros',
          barMaxWidth: 32,
          itemStyle: { color: '#0f766e' },
          data: points.map((point) => (point.hasMeals ? point.protein : null)),
        },
        {
          name: '碳水 (g)',
          type: 'bar',
          stack: 'macros',
          barMaxWidth: 32,
          itemStyle: { color: '#f59e0b' },
          data: points.map((point) => (point.hasMeals ? point.carb : null)),
        },
        {
          name: '脂肪 (g)',
          type: 'bar',
          stack: 'macros',
          barMaxWidth: 32,
          itemStyle: { color: '#e11d48', borderRadius: [6, 6, 0, 0] },
          data: points.map((point) => (point.hasMeals ? point.fat : null)),
        },
      ],
    }
  }

  return {
    tooltip: {
      trigger: 'axis',
      formatter(params: unknown) {
        const items = Array.isArray(params) ? params : []
        const dataIndex = (items[0] as { dataIndex?: number } | undefined)?.dataIndex
        if (typeof dataIndex !== 'number') {
          return ''
        }
        const point = points[dataIndex]
        if (!point) {
          return ''
        }
        const lines = [
          `<strong>${point.date}</strong>`,
          `實際熱量：${point.hasMeals ? `${formatNumber(point.calories, 0)} kcal` : '未記錄'}`,
          `熱量目標：${point.calorieTarget === null ? '—' : `${formatNumber(point.calorieTarget, 0)} kcal`}`,
        ]
        if (point.hasMeals) {
          lines.push(
            `P ${formatNumber(point.protein)} g · C ${formatNumber(point.carb)} g · F ${formatNumber(point.fat)} g`,
          )
        }
        lines.push(`當日體重：${point.weightKg === null ? '未記錄' : `${formatNumber(point.weightKg, 1)} kg`}`)
        return lines.join('<br/>')
      },
    },
    legend: {
      bottom: 0,
      textStyle: { color: '#475569' },
    },
    grid: {
      left: 52,
      right: 52,
      top: 28,
      bottom: 42,
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: '#cbd5e1' } },
      axisLabel: { color: '#475569' },
    },
    yAxis: [
      {
        type: 'value',
        name: 'kcal',
        nameTextStyle: { color: '#64748b' },
        axisLabel: { color: '#475569' },
        splitLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.25)' } },
      },
      {
        type: 'value',
        name: 'kg',
        scale: true,
        nameTextStyle: { color: '#64748b' },
        axisLabel: { color: '#2563eb' },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: '實際熱量',
        type: 'bar',
        yAxisIndex: 0,
        barMaxWidth: 30,
        itemStyle: { color: '#0f766e', borderRadius: [6, 6, 0, 0] },
        data: points.map((point) => (point.hasMeals ? point.calories : null)),
      },
      {
        name: '熱量目標',
        type: 'line',
        yAxisIndex: 0,
        symbol: 'none',
        lineStyle: { color: '#d97706', type: 'dashed', width: 2 },
        itemStyle: { color: '#d97706' },
        data: points.map((point) => point.calorieTarget),
      },
      {
        name: '體重 (kg)',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        connectNulls: true,
        symbolSize: 7,
        lineStyle: { color: '#2563eb', width: 2.5 },
        itemStyle: { color: '#2563eb' },
        data: points.map((point) => point.weightKg),
      },
    ],
  }
}

function renderChart() {
  if (!chartContainerRef.value) {
    return
  }

  if (!chartInstance) {
    chartInstance = echarts.init(chartContainerRef.value)
  }

  chartInstance.setOption(buildChartOption(), true)
}

watch(
  [trendData, chartMode],
  () => {
    void nextTick(() => {
      if (summary.value.recordedDays > 0) {
        renderChart()
        chartInstance?.resize()
      }
    })
  },
  { deep: true },
)

onMounted(() => {
  if (chartContainerRef.value) {
    resizeObserver = new ResizeObserver(() => {
      chartInstance?.resize()
    })
    resizeObserver.observe(chartContainerRef.value)
  }

  if (summary.value.recordedDays > 0) {
    renderChart()
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  chartInstance?.dispose()
  chartInstance = null
})
</script>

<template>
  <article class="app-panel">
    <div class="panel-heading">
      <div>
        <p class="panel-kicker">Trends</p>
        <h2>週／月趨勢與體重對照</h2>
      </div>

      <div class="trend-controls">
        <el-segmented v-model="rangeDays" :options="RANGE_OPTIONS" />
        <el-segmented v-model="chartMode" :options="MODE_OPTIONS" />
      </div>
    </div>

    <el-alert
      v-if="historyError"
      :title="historyError"
      type="error"
      :closable="false"
      show-icon
      class="section-alert"
    />

    <div class="trend-stats">
      <div class="trend-stat-card">
        <span>已記錄天數</span>
        <strong>{{ summary.recordedDays }} / {{ summary.totalDays }} 天</strong>
        <small>{{ historyLoading ? '讀取歷史紀錄中' : `至 ${selectedDate}` }}</small>
      </div>

      <div class="trend-stat-card">
        <span>平均熱量</span>
        <strong>{{
          summary.averageCalories === null ? '--' : `${formatNumber(summary.averageCalories, 0)} kcal`
        }}</strong>
        <small>僅計算有記餐日期</small>
      </div>

      <div class="trend-stat-card">
        <span>熱量達標</span>
        <strong>{{ summary.mealDays === 0 ? '--' : `${summary.calorieGoalHitDays} / ${summary.mealDays} 天` }}</strong>
        <small>目標 ±10% 內</small>
      </div>

      <div class="trend-stat-card">
        <span>最新體重</span>
        <strong>{{ summary.latestWeightKg === null ? '--' : `${formatNumber(summary.latestWeightKg, 1)} kg` }}</strong>
        <small>{{ weightChangeLabel }}</small>
      </div>
    </div>

    <div v-if="summary.recordedDays === 0 && !historyLoading" class="trend-empty">
      此區間尚無餐點或體重紀錄，新增餐點或記錄體重後即可查看趨勢圖。
    </div>

    <div v-show="summary.recordedDays > 0" ref="chartContainerRef" class="trend-chart" />
  </article>
</template>

<style scoped>
.trend-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.trend-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 18px;
}

.trend-stat-card {
  min-width: 0;
  padding: 14px 16px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(31, 41, 55, 0.06);
  box-shadow: var(--shadow-md);
}

.trend-stat-card span {
  display: block;
  color: var(--ink-subtle);
  font-size: 0.79rem;
}

.trend-stat-card strong {
  display: block;
  margin-top: 4px;
  font-size: 1.25rem;
  line-height: 1.2;
}

.trend-stat-card small {
  display: block;
  margin-top: 6px;
  color: var(--ink-subtle);
  font-size: 0.75rem;
}

.trend-chart {
  width: 100%;
  height: 320px;
  margin-top: 18px;
}

.trend-empty {
  margin-top: 18px;
  padding: 40px 20px;
  border-radius: 20px;
  text-align: center;
  color: var(--ink-subtle);
  background: rgba(248, 250, 252, 0.72);
  border: 1px dashed rgba(31, 41, 55, 0.14);
}

@media (max-width: 1120px) {
  .trend-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .trend-controls {
    width: 100%;
  }

  .trend-controls :deep(.el-segmented) {
    width: 100%;
  }

  .trend-stats {
    grid-template-columns: 1fr;
  }

  .trend-chart {
    height: 280px;
  }
}
</style>
