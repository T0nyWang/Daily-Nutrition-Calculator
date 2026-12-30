<script setup lang="ts">
import { computed, reactive } from 'vue'
import { storeToRefs } from 'pinia'
import { ElMessage } from 'element-plus'

import { MEAL_DEFINITIONS } from '../../constants/nutrition'
import { useNutritionStore } from '../../stores'
import type { FoodReference, FoodSource, MealEntry, MealKey, MeasurementUnit } from '../../types/nutrition'
import {
  calculateCaloriesFromMacros,
  calculateNutritionFromFood,
  formatNumber,
  getFoodMeasurementUnit,
  normalizeFoodSearch,
  roundNumber,
} from '../../utils/nutrition'

type EntryDialogMode = 'create' | 'edit'

const MEASUREMENT_UNIT_OPTIONS = [
  { label: '克 (g)', value: 'g' },
  { label: '毫升 (ml)', value: 'ml' },
]

const nutritionStore = useNutritionStore()
const { customFoods, databaseFoods } = storeToRefs(nutritionStore)

const entryDialog = reactive({
  visible: false,
  mode: 'create' as EntryDialogMode,
  meal: 'breakfast' as MealKey,
  source: 'database' as FoodSource,
  query: '',
  selectedFoodId: '',
  fallbackFood: null as FoodReference | null,
  grams: 100,
  editingEntryId: '',
  quickName: '',
  quickProtein: 0,
  quickCarb: 0,
  quickFat: 0,
  quickCalories: null as number | null,
  quickGrams: null as number | null,
  quickUnit: 'g' as MeasurementUnit,
})

const isQuickMode = computed(() => entryDialog.source === 'quick')

const entrySourceFoods = computed(() => {
  return entryDialog.source === 'database' ? databaseFoods.value : customFoods.value
})

const filteredEntryFoods = computed(() => {
  const query = normalizeFoodSearch(entryDialog.query)
  const foods = entrySourceFoods.value

  if (!query) {
    return foods.slice(0, 40)
  }

  return foods.filter((food) => normalizeFoodSearch(food.searchText ?? '').includes(query)).slice(0, 60)
})

const selectedEntryFood = computed(() => {
  return (
    entrySourceFoods.value.find((food) => food.id === entryDialog.selectedFoodId) ??
    (entryDialog.mode === 'edit' && entryDialog.fallbackFood?.id === entryDialog.selectedFoodId
      ? entryDialog.fallbackFood
      : null)
  )
})

const selectedEntryUnit = computed(() => {
  return selectedEntryFood.value ? getFoodMeasurementUnit(selectedEntryFood.value) : 'g'
})

const entryNutritionPreview = computed(() => {
  if (!selectedEntryFood.value || !entryDialog.grams || entryDialog.grams <= 0) {
    return null
  }

  return calculateNutritionFromFood(selectedEntryFood.value, entryDialog.grams)
})

const quickNutritionPreview = computed(() => {
  const calories =
    entryDialog.quickCalories !== null
      ? roundNumber(entryDialog.quickCalories, 0)
      : roundNumber(
          calculateCaloriesFromMacros({
            protein: entryDialog.quickProtein,
            carb: entryDialog.quickCarb,
            fat: entryDialog.quickFat,
          }),
          0,
        )

  return {
    calories,
    protein: roundNumber(entryDialog.quickProtein, 1),
    carb: roundNumber(entryDialog.quickCarb, 1),
    fat: roundNumber(entryDialog.quickFat, 1),
  }
})

function resetQuickFields() {
  entryDialog.quickName = ''
  entryDialog.quickProtein = 0
  entryDialog.quickCarb = 0
  entryDialog.quickFat = 0
  entryDialog.quickCalories = null
  entryDialog.quickGrams = null
  entryDialog.quickUnit = 'g'
}

function openCreate(meal: MealKey, source: FoodSource) {
  entryDialog.visible = true
  entryDialog.mode = 'create'
  entryDialog.meal = meal
  entryDialog.source = source
  entryDialog.query = ''
  entryDialog.selectedFoodId = ''
  entryDialog.fallbackFood = null
  entryDialog.grams = 100
  entryDialog.editingEntryId = ''
  resetQuickFields()
}

function openEdit(entry: MealEntry) {
  entryDialog.visible = true
  entryDialog.mode = 'edit'
  entryDialog.meal = entry.meal
  entryDialog.source = entry.source
  entryDialog.editingEntryId = entry.id

  if (entry.source === 'quick') {
    entryDialog.query = ''
    entryDialog.selectedFoodId = ''
    entryDialog.fallbackFood = null
    entryDialog.grams = 100
    entryDialog.quickName = entry.foodNameSnapshot
    entryDialog.quickProtein = entry.nutrition.protein
    entryDialog.quickCarb = entry.nutrition.carb
    entryDialog.quickFat = entry.nutrition.fat
    entryDialog.quickCalories = entry.nutrition.calories
    entryDialog.quickGrams = entry.grams > 0 ? entry.grams : null
    entryDialog.quickUnit = entry.unit ?? 'g'
    return
  }

  resetQuickFields()
  const sourceFoods = entry.source === 'database' ? databaseFoods.value : customFoods.value
  const existingFood = sourceFoods.find((food) => food.id === entry.foodId)
  const unit = entry.unit ?? 'g'

  entryDialog.query = entry.foodNameSnapshot
  entryDialog.selectedFoodId = entry.foodId
  entryDialog.fallbackFood =
    !existingFood && entry.grams > 0
      ? {
          id: entry.foodId,
          source: entry.source,
          name: entry.foodNameSnapshot,
          category: entry.source === 'custom' ? '已刪除的自訂食物' : null,
          alias: null,
          description: null,
          per100Unit: unit,
          referenceUnit: unit,
          per100g: {
            calories: roundNumber((entry.nutrition.calories * 100) / entry.grams, 1),
            protein: roundNumber((entry.nutrition.protein * 100) / entry.grams, 1),
            carb: roundNumber((entry.nutrition.carb * 100) / entry.grams, 1),
            fat: roundNumber((entry.nutrition.fat * 100) / entry.grams, 1),
          },
        }
      : null
  entryDialog.grams = entry.grams
}

function handleSourceChange() {
  entryDialog.selectedFoodId = ''
  entryDialog.fallbackFood = null
}

function selectEntryFood(food: FoodReference) {
  entryDialog.selectedFoodId = food.id
}

function submitEntryDialog() {
  if (isQuickMode.value) {
    if (!entryDialog.quickName.trim()) {
      ElMessage.warning('請輸入臨時餐點名稱')
      return
    }

    nutritionStore.saveQuickMealEntry({
      entryId: entryDialog.mode === 'edit' ? entryDialog.editingEntryId : undefined,
      meal: entryDialog.meal,
      name: entryDialog.quickName.trim(),
      grams: entryDialog.quickGrams,
      unit: entryDialog.quickUnit,
      protein: entryDialog.quickProtein,
      carb: entryDialog.quickCarb,
      fat: entryDialog.quickFat,
      calories: entryDialog.quickCalories,
    })

    ElMessage.success(entryDialog.mode === 'edit' ? '已更新餐點項目' : '已新增臨時餐點')
    entryDialog.visible = false
    return
  }

  const food = selectedEntryFood.value

  if (!food) {
    ElMessage.warning('請先選擇一個食品')
    return
  }

  if (!entryDialog.grams || entryDialog.grams <= 0) {
    ElMessage.warning(`請輸入有效的食用${selectedEntryUnit.value === 'ml' ? '毫升' : '克數'}`)
    return
  }

  nutritionStore.saveMealEntry({
    entryId: entryDialog.mode === 'edit' ? entryDialog.editingEntryId : undefined,
    meal: entryDialog.meal,
    food,
    grams: entryDialog.grams,
  })

  ElMessage.success(entryDialog.mode === 'edit' ? '已更新餐點項目' : '已新增餐點項目')
  entryDialog.visible = false
}

defineExpose({
  openCreate,
  openEdit,
})
</script>

<template>
  <el-dialog
    v-model="entryDialog.visible"
    :title="
      entryDialog.mode === 'edit'
        ? '編輯餐點項目'
        : `新增${MEAL_DEFINITIONS.find((item) => item.key === entryDialog.meal)?.label ?? ''}餐點`
    "
    width="min(960px, 92vw)"
    class="app-dialog entry-dialog"
    align-center
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    destroy-on-close
  >
    <div class="dialog-layout">
      <div class="dialog-main dialog-panel">
        <el-form label-position="top">
          <el-form-item label="資料來源">
            <el-radio-group v-model="entryDialog.source" @change="handleSourceChange">
              <el-radio-button value="database">食品資料庫</el-radio-button>
              <el-radio-button value="custom">自訂食物庫</el-radio-button>
              <el-radio-button value="quick">臨時餐點</el-radio-button>
            </el-radio-group>
          </el-form-item>

          <template v-if="isQuickMode">
            <el-form-item label="品項名稱">
              <el-input v-model="entryDialog.quickName" placeholder="例如：路邊攤麻醬麵、公司便當" clearable />
            </el-form-item>

            <div class="form-grid form-grid-2 quick-fields-grid">
              <el-form-item label="蛋白質 (g)">
                <el-input-number v-model="entryDialog.quickProtein" :min="0" :step="0.5" controls-position="right" />
              </el-form-item>

              <el-form-item label="碳水 (g)">
                <el-input-number v-model="entryDialog.quickCarb" :min="0" :step="0.5" controls-position="right" />
              </el-form-item>

              <el-form-item label="脂肪 (g)">
                <el-input-number v-model="entryDialog.quickFat" :min="0" :step="0.5" controls-position="right" />
              </el-form-item>

              <el-form-item label="熱量 (kcal，可留空)">
                <el-input-number v-model="entryDialog.quickCalories" :min="0" :step="10" controls-position="right" />
              </el-form-item>

              <el-form-item :label="`份量 (${entryDialog.quickUnit}，選填)`">
                <el-input-number
                  v-model="entryDialog.quickGrams"
                  :min="0"
                  :step="10"
                  controls-position="right"
                  placeholder="選填"
                />
              </el-form-item>

              <el-form-item label="份量單位">
                <el-segmented v-model="entryDialog.quickUnit" :options="MEASUREMENT_UNIT_OPTIONS" block />
              </el-form-item>
            </div>
          </template>

          <template v-else>
            <el-form-item label="搜尋食品">
              <el-input
                v-model="entryDialog.query"
                :placeholder="entryDialog.source === 'database' ? '輸入品名、俗名、描述或分類' : '輸入自訂食物名稱'"
                clearable
              />
            </el-form-item>

            <div class="dialog-section">
              <div class="dialog-section-head">
                <strong>搜尋結果</strong>
                <span>{{ filteredEntryFoods.length }} 筆</span>
              </div>

              <el-table
                :data="filteredEntryFoods"
                row-key="id"
                highlight-current-row
                :current-row-key="entryDialog.selectedFoodId"
                :empty-text="
                  entryDialog.source === 'custom' ? '目前沒有符合條件的自訂食物' : '找不到符合條件的食品資料'
                "
                :max-height="320"
                class="search-results-table"
                @row-click="selectEntryFood"
              >
                <el-table-column label="名稱" min-width="200">
                  <template #default="{ row }">
                    <div class="table-name-cell">
                      <strong>{{ row.name }}</strong>
                      <span>{{ row.category || '未分類' }}</span>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="說明" min-width="220">
                  <template #default="{ row }">
                    {{ row.alias || row.description || '—' }}
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </template>
        </el-form>
      </div>

      <aside class="dialog-sidebar">
        <div v-if="isQuickMode" class="selection-card">
          <div class="dialog-section-head">
            <strong>臨時餐點預覽</strong>
            <span>{{ entryDialog.quickCalories === null ? '熱量自動估算' : '手動熱量' }}</span>
          </div>

          <div class="selection-hero">
            <h3>{{ entryDialog.quickName.trim() || '尚未輸入名稱' }}</h3>
            <p class="selection-meta">
              {{
                entryDialog.quickGrams && entryDialog.quickGrams > 0
                  ? `${formatNumber(entryDialog.quickGrams, 0)} ${entryDialog.quickUnit}`
                  : '未填寫份量'
              }}
            </p>
          </div>

          <el-descriptions :column="1" border class="preview-descriptions selection-descriptions">
            <el-descriptions-item label="熱量">
              {{ formatNumber(quickNutritionPreview.calories, 0) }} kcal
            </el-descriptions-item>
            <el-descriptions-item label="蛋白質">
              {{ formatNumber(quickNutritionPreview.protein) }} g
            </el-descriptions-item>
            <el-descriptions-item label="碳水"> {{ formatNumber(quickNutritionPreview.carb) }} g </el-descriptions-item>
            <el-descriptions-item label="脂肪"> {{ formatNumber(quickNutritionPreview.fat) }} g </el-descriptions-item>
          </el-descriptions>

          <el-alert
            title="此項目僅儲存在本次餐點紀錄，不會加入自訂食物庫。"
            type="info"
            :closable="false"
            show-icon
            class="quick-note"
          />
        </div>

        <div v-else class="selection-card">
          <div class="dialog-section-head">
            <strong>已選食品</strong>
            <span>{{ selectedEntryFood ? '可加入餐點' : '尚未選取' }}</span>
          </div>

          <div class="selection-hero">
            <h3>{{ selectedEntryFood?.name ?? '尚未選擇食品' }}</h3>
            <p class="selection-meta">
              {{ selectedEntryFood?.category || '請從左側列表選一個項目' }}
              {{ selectedEntryFood ? ` · 每 100${selectedEntryUnit}` : '' }}
            </p>
          </div>

          <template v-if="selectedEntryFood">
            <el-descriptions :column="1" border class="preview-descriptions selection-descriptions">
              <el-descriptions-item label="熱量">
                {{ formatNumber(selectedEntryFood.per100g.calories, 0) }} kcal
              </el-descriptions-item>
              <el-descriptions-item label="蛋白質">
                {{ formatNumber(selectedEntryFood.per100g.protein) }} g
              </el-descriptions-item>
              <el-descriptions-item label="碳水">
                {{ formatNumber(selectedEntryFood.per100g.carb) }} g
              </el-descriptions-item>
              <el-descriptions-item label="脂肪">
                {{ formatNumber(selectedEntryFood.per100g.fat) }} g
              </el-descriptions-item>
            </el-descriptions>
          </template>

          <el-form label-position="top" class="dialog-form">
            <el-form-item :label="`食用份量 (${selectedEntryUnit})`">
              <el-input-number v-model="entryDialog.grams" :min="1" :step="5" controls-position="right" />
            </el-form-item>
          </el-form>

          <template v-if="entryNutritionPreview">
            <div class="dialog-section">
              <div class="dialog-section-head">
                <strong>本次加入預覽</strong>
                <span>{{ `${formatNumber(entryDialog.grams, 0)} ${selectedEntryUnit}` }}</span>
              </div>

              <el-descriptions :column="1" border class="preview-descriptions">
                <el-descriptions-item label="熱量">
                  {{ formatNumber(entryNutritionPreview.calories, 0) }} kcal
                </el-descriptions-item>
                <el-descriptions-item label="蛋白質">
                  {{ formatNumber(entryNutritionPreview.protein) }} g
                </el-descriptions-item>
                <el-descriptions-item label="碳水">
                  {{ formatNumber(entryNutritionPreview.carb) }} g
                </el-descriptions-item>
                <el-descriptions-item label="脂肪">
                  {{ formatNumber(entryNutritionPreview.fat) }} g
                </el-descriptions-item>
              </el-descriptions>
            </div>
          </template>
        </div>
      </aside>
    </div>

    <template #footer>
      <el-button type="primary" @click="submitEntryDialog">
        {{ entryDialog.mode === 'edit' ? '儲存變更' : '新增餐點' }}
      </el-button>
      <el-button @click="entryDialog.visible = false">取消</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.dialog-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(280px, 0.9fr);
  align-items: flex-start;
  gap: 16px;
}

.dialog-main {
  min-width: 0;
}

.dialog-sidebar {
  min-width: 0;
  width: 100%;
}

.search-results-table {
  margin-top: 0;
}

.search-results-table :deep(.el-table__body-wrapper) {
  overflow-y: auto;
}

.search-results-table :deep(.el-table__row) {
  cursor: pointer;
}

.search-results-table :deep(.el-table__row.current-row > .el-table__cell) {
  background: rgba(15, 118, 110, 0.1);
}

.selection-card {
  width: 100%;
  padding: 18px;
  border-radius: 20px;
  background: rgba(248, 250, 252, 0.72);
  border: 1px solid rgba(31, 41, 55, 0.06);
  box-shadow: var(--shadow-md);
}

.selection-hero h3 {
  margin: 0;
  font-size: 1.2rem;
  line-height: 1.2;
}

.selection-meta {
  margin: 12px 0 0;
  color: var(--ink-subtle);
  font-size: 0.94rem;
}

.selection-hero .selection-meta {
  margin-top: 8px;
}

.selection-descriptions {
  margin-top: 16px;
}

.quick-note {
  margin-top: 16px;
}

.dialog-form {
  margin-top: 8px;
}

.dialog-layout :deep(.el-form-item) {
  margin-bottom: 14px;
}

.dialog-layout .quick-fields-grid {
  gap: 12px 16px;
}

.dialog-layout .quick-fields-grid :deep(.el-form-item) {
  margin-bottom: 0;
}

.dialog-layout :deep(.el-input-number),
.dialog-layout :deep(.el-segmented) {
  width: 100%;
}

.dialog-layout :deep(.preview-descriptions) {
  margin-top: 0;
}

.dialog-layout :deep(.preview-descriptions .el-descriptions__label) {
  width: 96px;
}

@media (max-width: 1120px) {
  .dialog-layout {
    grid-template-columns: 1fr;
  }

  .dialog-sidebar,
  .selection-card {
    width: 100%;
  }
}

@media (max-width: 720px) {
  .dialog-layout {
    gap: 12px;
  }

  .selection-card {
    padding: 14px;
    border-radius: 16px;
  }

  .dialog-layout :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  .dialog-layout .quick-fields-grid :deep(.el-form-item) {
    margin-bottom: 0;
  }
}
</style>
