import { effectScope, nextTick, ref, type EffectScope } from 'vue'
import { createPinia, defineStore, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { DailyLog, DailyTargets, FoodReference } from '../../types/nutrition'
import type { LoadedDailyLog, UserSettings } from '../../services/nutritionRepository'

const mockCurrentUser = ref<{ uid: string } | null>(null)

const mockLoadUserSettings = vi.fn<(uid: string) => Promise<UserSettings | null>>()
const mockSaveUserSettings = vi.fn<(uid: string, settings: Required<UserSettings>) => Promise<void>>()
const mockLoadDailyLog = vi.fn<(uid: string, date: string) => Promise<LoadedDailyLog | null>>()
const mockLoadDailyLogsInRange = vi.fn<(uid: string, startDate: string, endDate: string) => Promise<DailyLog[]>>()
const mockSaveDailyLog = vi.fn<(uid: string, log: DailyLog, options?: { isNew?: boolean }) => Promise<void>>()
const mockLoadCustomFoods = vi.fn<(uid: string) => Promise<FoodReference[]>>()
const mockSaveCustomFood = vi.fn<(uid: string, food: FoodReference) => Promise<void>>()
const mockDeleteCustomFood = vi.fn<(uid: string, foodId: string) => Promise<void>>()

vi.mock('../auth', () => ({
  useAuthStore: defineStore('auth', () => ({
    currentUser: mockCurrentUser,
  })),
}))

vi.mock('../../services/nutritionRepository', () => ({
  loadUserSettings: (...args: [string]) => mockLoadUserSettings(...args),
  saveUserSettings: (...args: [string, Required<UserSettings>]) => mockSaveUserSettings(...args),
  loadDailyLog: (...args: [string, string]) => mockLoadDailyLog(...args),
  loadDailyLogsInRange: (...args: [string, string, string]) => mockLoadDailyLogsInRange(...args),
  saveDailyLog: (...args: [string, DailyLog, { isNew?: boolean }?]) => mockSaveDailyLog(...args),
  loadCustomFoods: (...args: [string]) => mockLoadCustomFoods(...args),
  saveCustomFood: (...args: [string, FoodReference]) => mockSaveCustomFood(...args),
  deleteCustomFood: (...args: [string, string]) => mockDeleteCustomFood(...args),
}))

import { useNutritionStore } from '../nutrition'

const globalTargetsFixture: DailyTargets = {
  calorieMode: 'custom',
  customCalories: 2100,
  proteinGrams: 130,
  carbGrams: 230,
  fatGrams: 65,
}

const sampleFood: FoodReference = {
  id: 'db-chicken',
  source: 'database',
  name: '雞胸肉',
  category: '肉類',
  alias: null,
  description: null,
  per100g: { calories: 120, protein: 24, carb: 0, fat: 2.5 },
}

async function flushAsync() {
  for (let i = 0; i < 6; i += 1) {
    await Promise.resolve()
    await nextTick()
  }
}

describe('nutrition store sync behavior', () => {
  let activeStore: ReturnType<typeof useNutritionStore> | null = null
  let activeScope: EffectScope | null = null

  function createSyncedStore() {
    const store = useNutritionStore()
    activeScope = effectScope()
    activeScope.run(() => {
      store.initializeUserDataSync()
    })
    activeStore = store
    return store
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T12:00:00'))
    setActivePinia(createPinia())
    mockCurrentUser.value = null
    vi.clearAllMocks()

    mockLoadUserSettings.mockResolvedValue({
      profile: {
        sex: 'male',
        age: 30,
        heightCm: 175,
        weightKg: 70,
        activityLevel: 'moderate',
      },
      globalTargets: { ...globalTargetsFixture },
    })
    mockLoadCustomFoods.mockResolvedValue([])
    mockLoadDailyLog.mockResolvedValue(null)
    mockLoadDailyLogsInRange.mockResolvedValue([])
    mockSaveDailyLog.mockResolvedValue(undefined)
    mockSaveUserSettings.mockResolvedValue(undefined)
  })

  afterEach(() => {
    activeScope?.stop()
    activeScope = null
    activeStore?.$dispose()
    activeStore = null
    vi.useRealTimers()
  })

  it('does not call saveDailyLog when loading an empty date', async () => {
    createSyncedStore()
    mockCurrentUser.value = { uid: 'user-1' }

    await flushAsync()
    await vi.advanceTimersByTimeAsync(1000)

    expect(mockLoadDailyLog).toHaveBeenCalledWith('user-1', '2026-06-15')
    expect(mockSaveDailyLog).not.toHaveBeenCalled()
  })

  it('does not overwrite globalTargets or call saveUserSettings when browsing a historical date', async () => {
    const historicalTargets: DailyTargets = {
      calorieMode: 'custom',
      customCalories: 1600,
      proteinGrams: 100,
      carbGrams: 150,
      fatGrams: 50,
    }

    mockLoadDailyLog.mockImplementation(async (_uid, date) => {
      if (date === '2026-06-14') {
        return {
          log: {
            date,
            targets: historicalTargets,
            entriesByMeal: { breakfast: [], lunch: [], dinner: [], snack: [], lateNight: [] },
          },
          hasCreatedAt: true,
        }
      }

      return null
    })

    const store = createSyncedStore()
    mockCurrentUser.value = { uid: 'user-1' }
    await flushAsync()

    store.shiftSelectedDate(-1)
    await flushAsync()
    await vi.advanceTimersByTimeAsync(1000)

    expect(store.currentTargets).toEqual(historicalTargets)
    expect(mockSaveUserSettings).not.toHaveBeenCalled()
    expect(mockSaveDailyLog).not.toHaveBeenCalled()

    // Moving to a brand new empty date should still inherit the original globalTargets
    store.shiftSelectedDate(-1)
    await flushAsync()
    expect(store.currentTargets).toEqual(globalTargetsFixture)
  })

  it('tracks isNew for saveDailyLog and syncs globalTargets when user edits currentTargets', async () => {
    const store = createSyncedStore()
    mockCurrentUser.value = { uid: 'user-1' }
    await flushAsync()

    store.currentTargets.proteinGrams = 150
    await flushAsync()
    await vi.advanceTimersByTimeAsync(650)

    expect(mockSaveDailyLog).toHaveBeenCalledTimes(1)
    expect(mockSaveDailyLog).toHaveBeenNthCalledWith(
      1,
      'user-1',
      expect.objectContaining({
        date: '2026-06-15',
        targets: expect.objectContaining({ proteinGrams: 150 }),
      }),
      { isNew: true },
    )
    expect(mockSaveUserSettings).toHaveBeenCalledTimes(1)
    expect(mockSaveUserSettings).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        globalTargets: expect.objectContaining({ proteinGrams: 150 }),
      }),
    )

    store.saveMealEntry({ meal: 'lunch', food: sampleFood, grams: 100 })
    await flushAsync()
    await vi.advanceTimersByTimeAsync(650)

    expect(mockSaveDailyLog).toHaveBeenCalledTimes(2)
    expect(mockSaveDailyLog).toHaveBeenNthCalledWith(2, 'user-1', expect.objectContaining({ date: '2026-06-15' }), {
      isNew: false,
    })
  })

  it('flushes pending daily log save before loading a newly selected date', async () => {
    const callOrder: string[] = []

    mockSaveDailyLog.mockImplementation(async (_uid, log) => {
      callOrder.push(`save:${log.date}`)
    })
    mockLoadDailyLog.mockImplementation(async (_uid, date) => {
      callOrder.push(`load:${date}`)
      return null
    })

    const store = createSyncedStore()
    mockCurrentUser.value = { uid: 'user-1' }
    await flushAsync()

    callOrder.length = 0

    store.saveMealEntry({ meal: 'breakfast', food: sampleFood, grams: 120 })
    await flushAsync()

    // Switch date before the 600ms debounce timer fires
    store.shiftSelectedDate(-1)
    await flushAsync()

    expect(mockSaveDailyLog).toHaveBeenCalledTimes(1)
    expect(mockSaveDailyLog).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        date: '2026-06-15',
        entriesByMeal: expect.objectContaining({
          breakfast: expect.arrayContaining([expect.objectContaining({ foodId: 'db-chicken', grams: 120 })]),
        }),
      }),
      { isNew: true },
    )
    expect(callOrder).toEqual(['save:2026-06-15', 'load:2026-06-14'])
  })

  it('saves quick meal entries without modifying customFoods', async () => {
    const store = createSyncedStore()
    mockCurrentUser.value = { uid: 'user-1' }
    await flushAsync()

    store.saveQuickMealEntry({
      meal: 'lunch',
      name: '街角牛肉麵',
      protein: 30,
      carb: 70,
      fat: 15,
      calories: null,
    })
    store.saveQuickMealEntry({
      meal: 'snack',
      name: '超商拿鐵',
      grams: 350,
      unit: 'ml',
      protein: 6,
      carb: 12,
      fat: 6,
      calories: 130,
    })
    await flushAsync()

    expect(store.customFoods).toHaveLength(0)
    expect(store.entriesByMeal.lunch[0]).toMatchObject({
      source: 'quick',
      foodNameSnapshot: '街角牛肉麵',
      grams: 0,
      nutrition: { calories: 535, protein: 30, carb: 70, fat: 15 },
    })
    expect(store.entriesByMeal.snack[0]).toMatchObject({
      source: 'quick',
      foodNameSnapshot: '超商拿鐵',
      grams: 350,
      unit: 'ml',
      nutrition: { calories: 130, protein: 6, carb: 12, fat: 6 },
    })
  })

  it('copies previous day meal by appending cloned entries without overwriting existing items', async () => {
    mockLoadDailyLog.mockImplementation(async (_uid, date) => {
      if (date === '2026-06-14') {
        return {
          log: {
            date,
            targets: { ...globalTargetsFixture },
            entriesByMeal: {
              breakfast: [
                {
                  id: 'prev-entry-1',
                  meal: 'breakfast',
                  foodId: 'db-chicken',
                  foodNameSnapshot: '昨日早餐雞胸',
                  grams: 100,
                  nutrition: { calories: 120, protein: 24, carb: 0, fat: 2.5 },
                  source: 'database',
                },
              ],
              lunch: [],
              dinner: [],
              snack: [],
              lateNight: [],
            },
          },
          hasCreatedAt: true,
        }
      }
      return null
    })

    const store = createSyncedStore()
    mockCurrentUser.value = { uid: 'user-1' }
    await flushAsync()

    store.saveMealEntry({ meal: 'breakfast', food: sampleFood, grams: 50 })
    const copiedCount = await store.copyPreviousDayMeal('breakfast')
    expect(copiedCount).toBe(1)
    expect(store.entriesByMeal.breakfast).toHaveLength(2)
    expect(store.entriesByMeal.breakfast[0].foodNameSnapshot).toBe('雞胸肉')
    expect(store.entriesByMeal.breakfast[1].foodNameSnapshot).toBe('昨日早餐雞胸')
    expect(store.entriesByMeal.breakfast[1].id).not.toBe('prev-entry-1')

    const emptyCopy = await store.copyPreviousDayMeal('lunch')
    expect(emptyCopy).toBe(0)
  })

  it('syncs profile weight only when updating today and applies macro presets', async () => {
    const store = createSyncedStore()
    mockCurrentUser.value = { uid: 'user-1' }
    await flushAsync()

    store.setDailyWeight(68.4)
    await flushAsync()
    await vi.advanceTimersByTimeAsync(650)

    expect(store.currentWeightKg).toBe(68.4)
    expect(store.profile.weightKg).toBe(68.4)
    expect(mockSaveUserSettings).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        profile: expect.objectContaining({ weightKg: 68.4 }),
      }),
    )

    mockSaveUserSettings.mockClear()
    store.shiftSelectedDate(-1)
    await flushAsync()

    store.setDailyWeight(71.2)
    await flushAsync()
    await vi.advanceTimersByTimeAsync(650)

    expect(store.currentWeightKg).toBe(71.2)
    expect(store.profile.weightKg).toBe(68.4)
    expect(mockSaveUserSettings).not.toHaveBeenCalled()

    expect(store.applyMacroPreset('cut')).toBe(true)
    await flushAsync()
    await vi.advanceTimersByTimeAsync(650)

    expect(store.currentTargets.calorieMode).toBe('custom')
    expect(mockSaveUserSettings).toHaveBeenCalledTimes(1)
  })

  it('loads history range and tracks recordedDateSet', async () => {
    mockLoadDailyLogsInRange.mockResolvedValue([
      {
        date: '2026-06-12',
        targets: { ...globalTargetsFixture },
        entriesByMeal: { breakfast: [], lunch: [], dinner: [], snack: [], lateNight: [] },
        weightKg: 69.5,
      },
      {
        date: '2026-06-13',
        targets: { ...globalTargetsFixture },
        entriesByMeal: { breakfast: [], lunch: [], dinner: [], snack: [], lateNight: [] },
        weightKg: null,
      },
    ])

    const store = createSyncedStore()
    mockCurrentUser.value = { uid: 'user-1' }
    await flushAsync()

    expect(mockLoadDailyLogsInRange).toHaveBeenCalledWith('user-1', '2026-05-17', '2026-06-15')
    expect(store.recordedDateSet.has('2026-06-12')).toBe(true)
    expect(store.recordedDateSet.has('2026-06-13')).toBe(false)
  })

  it('skips duplicate range requests covered by in-flight or loaded ranges', async () => {
    let resolveRange!: (logs: DailyLog[]) => void
    const pendingPromise = new Promise<DailyLog[]>((resolve) => {
      resolveRange = resolve
    })
    mockLoadDailyLogsInRange.mockReturnValue(pendingPromise)

    const store = createSyncedStore()
    mockCurrentUser.value = { uid: 'user-1' }
    await flushAsync()

    // While 30-day range (2026-05-17 ~ 2026-06-15) is still in flight, a 7-day sub-range is skipped
    const subRangeWhilePending = store.loadHistoryRange('2026-06-09', '2026-06-15')
    await flushAsync()
    expect(mockLoadDailyLogsInRange).toHaveBeenCalledTimes(1)

    resolveRange([
      {
        date: '2026-05-20',
        targets: { ...globalTargetsFixture },
        entriesByMeal: { breakfast: [], lunch: [], dinner: [], snack: [], lateNight: [] },
        weightKg: 70.1,
      },
    ])
    await subRangeWhilePending
    await flushAsync()

    expect(store.recordedDateSet.has('2026-05-20')).toBe(true)

    // Once loaded, requesting a covered sub-range again does not trigger a new Firestore query
    await store.loadHistoryRange('2026-06-09', '2026-06-15')
    expect(mockLoadDailyLogsInRange).toHaveBeenCalledTimes(1)
  })
})
