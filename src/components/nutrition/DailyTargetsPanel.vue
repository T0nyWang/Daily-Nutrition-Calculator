<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { ElMessage } from 'element-plus'

import { useNutritionStore } from '../../stores'
import type { NutritionGoalPreset } from '../../types/nutrition'
import { getMonthDateRange, todayDateKey } from '../../utils/date'
import { calculateCaloriesFromMacros, formatNumber, roundNumber } from '../../utils/nutrition'

const MACRO_PRESETS: Array<{ label: string; value: NutritionGoalPreset }> = [
  { label: '減脂 -300', value: 'cut' },
  { label: '維持 TDEE', value: 'maintain' },
  { label: '增肌 +250', value: 'bulk' },
]

const nutritionStore = useNutritionStore()
const {
  currentTargets,
  currentWeightKg,
  effectiveCalorieTarget,
  profile,
  recordedDateSet,
  selectedDate,
  summaryRows,
  tdee,
} = storeToRefs(nutritionStore)

const isToday = computed(() => selectedDate.value === todayDateKey())

const dailyWeightModel = computed<number | undefined>({
  get: () => currentWeightKg.value ?? undefined,
  set: (value) => {
    nutritionStore.setDailyWeight(typeof value === 'number' && Number.isFinite(value) ? value : null)
  },
})

const canApplyPreset = computed(() => tdee.value !== null && profile.value.weightKg > 0)

const macroTargetCalories = computed(() =>
  roundNumber(
    calculateCaloriesFromMacros({
      protein: currentTargets.value.proteinGrams,
      carb: currentTargets.value.carbGrams,
      fat: currentTargets.value.fatGrams,
    }),
    0,
  ),
)

const macroCalorieDiff = computed(() => {
  if (effectiveCalorieTarget.value === null) {
    return null
  }

  return roundNumber(macroTargetCalories.value - effectiveCalorieTarget.value, 0)
})

const macroCheckTone = computed(() => {
  if (macroCalorieDiff.value === null) {
    return 'info'
  }

  return Math.abs(macroCalorieDiff.value) > 50 ? 'warning' : 'success'
})

const calorieDifferenceTone = computed(() => {
  const caloriesRow = summaryRows.value.find((row) => row.key === 'calories')

  if (!caloriesRow || caloriesRow.difference === null) {
    return 'info'
  }

  if (caloriesRow.difference > 0) {
    return 'error'
  }

  if (caloriesRow.difference < 0) {
    return 'success'
  }

  return 'info'
})

function isRecordedCell(cell: { dayjs?: { format: (template: string) => string } }) {
  return cell?.dayjs ? recordedDateSet.value.has(cell.dayjs.format('YYYY-MM-DD')) : false
}

function handlePanelChange(value: Date | [Date, Date]) {
  const targetDate = Array.isArray(value) ? value[0] : value
  if (!targetDate) {
    return
  }

  const { startDate, endDate } = getMonthDateRange(targetDate)
  void nutritionStore.loadHistoryRange(startDate, endDate)
}

function handleApplyPreset(goal: NutritionGoalPreset, label: string) {
  if (!nutritionStore.applyMacroPreset(goal)) {
    ElMessage.warning('請先完成基本資料中的年齡、身高與體重')
    return
  }

  ElMessage.success(`已套用「${label}」目標`)
}
</script>

<template>
  <article class="app-panel">
    <div class="panel-heading">
      <div>
        <p class="panel-kicker">Day</p>
        <h2>日期與每日目標</h2>
      </div>
    </div>

    <div class="date-toolbar">
      <el-button @click="nutritionStore.shiftSelectedDate(-1)">前一天</el-button>
      <el-date-picker
        v-model="selectedDate"
        type="date"
        value-format="YYYY-MM-DD"
        format="YYYY/MM/DD"
        :clearable="false"
        class="date-picker"
        @panel-change="handlePanelChange"
      >
        <template #default="cell">
          <div class="el-date-table-cell" :class="{ 'has-record-cell': isRecordedCell(cell) }">
            <span class="el-date-table-cell__text">{{ cell.text }}</span>
            <span v-if="isRecordedCell(cell)" class="date-record-dot" />
          </div>
        </template>
      </el-date-picker>
      <el-button @click="nutritionStore.goToToday()">今天</el-button>
      <el-button @click="nutritionStore.shiftSelectedDate(1)">後一天</el-button>
    </div>

    <el-form label-position="top" class="stack-form">
      <div class="day-meta-row">
        <el-form-item label="當日體重 (kg)" class="weight-form-item">
          <el-input-number
            v-model="dailyWeightModel"
            :min="20"
            :max="300"
            :step="0.1"
            :precision="1"
            controls-position="right"
            placeholder="選填"
          />
          <small class="field-hint">
            {{ isToday ? '更新今日體重會同步基本資料與 BMR / TDEE' : '補記歷史體重不會更動基本資料' }}
          </small>
        </el-form-item>

        <el-form-item label="目標快捷試算" class="preset-form-item">
          <div class="preset-actions">
            <el-button
              v-for="preset in MACRO_PRESETS"
              :key="preset.value"
              plain
              size="small"
              :disabled="!canApplyPreset"
              @click="handleApplyPreset(preset.value, preset.label)"
            >
              {{ preset.label }}
            </el-button>
          </div>
        </el-form-item>
      </div>

      <el-form-item label="熱量目標模式">
        <el-radio-group v-model="currentTargets.calorieMode">
          <el-radio-button value="tdee">使用 TDEE</el-radio-button>
          <el-radio-button value="custom">自訂熱量</el-radio-button>
        </el-radio-group>
      </el-form-item>

      <div class="form-grid form-grid-4">
        <el-form-item label="熱量目標 (kcal)">
          <el-input-number
            v-model="currentTargets.customCalories"
            :min="0"
            :step="50"
            controls-position="right"
            :disabled="currentTargets.calorieMode === 'tdee'"
          />
        </el-form-item>

        <el-form-item label="蛋白質目標 (g)">
          <el-input-number v-model="currentTargets.proteinGrams" :min="0" :step="5" controls-position="right" />
        </el-form-item>

        <el-form-item label="碳水目標 (g)">
          <el-input-number v-model="currentTargets.carbGrams" :min="0" :step="5" controls-position="right" />
        </el-form-item>

        <el-form-item label="脂肪目標 (g)">
          <el-input-number v-model="currentTargets.fatGrams" :min="0" :step="1" controls-position="right" />
        </el-form-item>
      </div>
    </el-form>

    <div class="target-alerts">
      <el-alert
        :title="
          currentTargets.calorieMode === 'tdee'
            ? `今日熱量目標將使用 TDEE：${tdee === null ? '請先完成基本資料' : `${formatNumber(tdee, 0)} kcal`}`
            : `今日使用自訂熱量目標：${formatNumber(currentTargets.customCalories ?? 0, 0)} kcal`
        "
        :type="calorieDifferenceTone"
        :closable="false"
        show-icon
      />

      <el-alert
        :title="
          macroCalorieDiff === null
            ? `三大營養素換算熱量：${formatNumber(macroTargetCalories, 0)} kcal`
            : `三大營養素換算熱量：${formatNumber(macroTargetCalories, 0)} kcal（與目標相差 ${macroCalorieDiff > 0 ? '+' : ''}${formatNumber(macroCalorieDiff, 0)} kcal）`
        "
        :type="macroCheckTone"
        :closable="false"
        show-icon
      />
    </div>
  </article>
</template>

<style scoped>
.date-toolbar {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
  margin-top: 18px;
}

.date-toolbar > .el-button,
.date-toolbar > .date-picker {
  margin: 0;
}

.date-picker {
  min-width: 220px;
}

.day-meta-row {
  display: grid;
  grid-template-columns: minmax(180px, 0.9fr) minmax(0, 1.1fr);
  gap: 14px 16px;
  align-items: start;
}

.field-hint {
  display: block;
  margin-top: 6px;
  color: var(--ink-subtle);
  font-size: 0.74rem;
  line-height: 1.3;
}

.preset-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;
}

.preset-actions > .el-button {
  margin: 0;
  flex: 1 1 auto;
}

.target-alerts {
  display: grid;
  gap: 10px;
}

@media (max-width: 1120px) {
  .date-toolbar {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    align-items: stretch;
  }

  .date-toolbar > .date-picker,
  .date-toolbar :deep(.el-date-editor) {
    grid-column: 1 / -1;
    width: 100%;
    min-width: 0;
  }

  .date-toolbar > .el-button {
    width: 100%;
  }
}

@media (max-width: 720px) {
  .day-meta-row {
    grid-template-columns: 1fr;
  }

  .date-toolbar {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    align-items: stretch;
    width: 100%;
  }

  .date-picker {
    display: block;
    width: 100%;
  }

  .date-toolbar > .el-button,
  .date-toolbar > .date-picker,
  .date-toolbar :deep(.el-date-editor) {
    width: 100%;
    min-width: 0;
  }
}
</style>
