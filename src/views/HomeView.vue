<script setup lang="ts">
import { defineAsyncComponent, ref } from 'vue'
import { storeToRefs } from 'pinia'

import AuthPanel from '../components/auth/AuthPanel.vue'
import CustomFoodDialog from '../components/nutrition/CustomFoodDialog.vue'
import CustomFoodsPanel from '../components/nutrition/CustomFoodsPanel.vue'
import DailyTargetsPanel from '../components/nutrition/DailyTargetsPanel.vue'
import DeleteConfirmDialog from '../components/nutrition/DeleteConfirmDialog.vue'
import EntryDialog from '../components/nutrition/EntryDialog.vue'
import HeroPanel from '../components/nutrition/HeroPanel.vue'
import MealsPanel from '../components/nutrition/MealsPanel.vue'
import ProfilePanel from '../components/nutrition/ProfilePanel.vue'
import SummaryPanel from '../components/nutrition/SummaryPanel.vue'

const TrendPanel = defineAsyncComponent(() => import('../components/nutrition/TrendPanel.vue'))
import { useAuthStore, useNutritionStore } from '../stores'
import type { FoodReference, FoodSource, MealEntry, MealKey } from '../types/nutrition'

interface EntryDialogExpose {
  openCreate(meal: MealKey, source: FoodSource): void
  openEdit(entry: MealEntry): void
}

interface CustomFoodDialogExpose {
  open(food?: FoodReference): void
}

interface DeleteConfirmDialogExpose {
  openEntry(entry: MealEntry): void
  openCustomFood(food: FoodReference): void
}

const authStore = useAuthStore()
const nutritionStore = useNutritionStore()
const { authLoading, isAuthenticated } = storeToRefs(authStore)
const { customFoodsError, customFoodsLoading, dailyLogError, dailyLogLoading, userSettingsError, userSettingsLoading } =
  storeToRefs(nutritionStore)
const entryDialogRef = ref<EntryDialogExpose>()
const customFoodDialogRef = ref<CustomFoodDialogExpose>()
const deleteConfirmDialogRef = ref<DeleteConfirmDialogExpose>()

nutritionStore.loadDatabase()
nutritionStore.initializeUserDataSync()

function handleCreateEntry(payload: { meal: MealKey; source: FoodSource }) {
  entryDialogRef.value?.openCreate(payload.meal, payload.source)
}

function handleEditEntry(entry: MealEntry) {
  entryDialogRef.value?.openEdit(entry)
}

function handleDeleteEntry(entry: MealEntry) {
  deleteConfirmDialogRef.value?.openEntry(entry)
}

function handleCreateCustomFood() {
  customFoodDialogRef.value?.open()
}

function handleEditCustomFood(food: FoodReference) {
  customFoodDialogRef.value?.open(food)
}

function handleDeleteCustomFood(food: FoodReference) {
  deleteConfirmDialogRef.value?.openCustomFood(food)
}
</script>

<template>
  <main v-if="authLoading" class="nutrition-app auth-gate">
    <HeroPanel />
    <article class="app-panel auth-panel">
      <el-skeleton :rows="4" animated />
    </article>
  </main>

  <main v-else-if="!isAuthenticated" class="nutrition-app auth-gate">
    <HeroPanel />
    <AuthPanel />
  </main>

  <main v-else class="nutrition-app">
    <HeroPanel />

    <AuthPanel compact />

    <el-alert
      v-if="userSettingsLoading || customFoodsLoading || dailyLogLoading"
      :title="userSettingsLoading ? '正在同步帳號設定' : customFoodsLoading ? '正在同步自訂食物' : '正在同步每日紀錄'"
      type="info"
      :closable="false"
      show-icon
      class="section-alert"
    />

    <el-alert
      v-else-if="userSettingsError || customFoodsError || dailyLogError"
      :title="userSettingsError || customFoodsError || dailyLogError"
      type="error"
      :closable="false"
      show-icon
      class="section-alert"
    />

    <section class="panel-grid top-grid">
      <ProfilePanel />
      <DailyTargetsPanel />
    </section>

    <MealsPanel @create-entry="handleCreateEntry" @edit-entry="handleEditEntry" @delete-entry="handleDeleteEntry" />

    <section class="panel-grid bottom-grid">
      <SummaryPanel />
      <TrendPanel />
      <CustomFoodsPanel
        @create-custom-food="handleCreateCustomFood"
        @edit-custom-food="handleEditCustomFood"
        @delete-custom-food="handleDeleteCustomFood"
      />
    </section>

    <EntryDialog ref="entryDialogRef" />
    <CustomFoodDialog ref="customFoodDialogRef" />
    <DeleteConfirmDialog ref="deleteConfirmDialogRef" />
  </main>
</template>

<style scoped>
.nutrition-app {
  width: min(1360px, calc(100vw - 32px));
  margin: 0 auto;
  padding: 28px 0 40px;
}

.panel-grid {
  display: grid;
  gap: 20px;
  margin-top: 20px;
}

.panel-grid > * {
  min-width: 0;
}

.top-grid {
  grid-template-columns: 1.3fr 1fr;
}

.bottom-grid {
  grid-template-columns: 1fr;
}

.auth-gate {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.auth-gate :deep(.hero-panel) {
  grid-template-columns: 1fr;
}

.auth-gate :deep(.hero-stats) {
  display: none;
}

@media (max-width: 1120px) {
  .top-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .nutrition-app {
    width: min(calc(100vw - 20px), 1360px);
    padding-top: 20px;
  }
}
</style>
