import { describe, expect, it } from 'vitest'

import type { DailyLog, FoodReference, MealEntry, UserProfile } from '../../types/nutrition'
import {
  buildTrendData,
  calculateBmr,
  calculateCaloriesFromMacros,
  calculateMacroPresetTargets,
  calculateNutritionFromFood,
  calculateTdee,
  createEmptyEntriesByMeal,
  getMealTotals,
  getSummaryRows,
  hasDailyLogRecord,
  normalizeCustomFood,
  sumNutritionValues,
} from '../nutrition'

const sampleMaleProfile: UserProfile = {
  sex: 'male',
  age: 30,
  heightCm: 170,
  weightKg: 70,
  activityLevel: 'light',
}

describe('nutrition utils', () => {
  it('calculates BMR and TDEE for male, female, and incomplete profiles', () => {
    expect(calculateBmr(sampleMaleProfile)).toBe(1618)
    expect(calculateTdee(sampleMaleProfile)).toBe(2225)

    const femaleProfile: UserProfile = {
      ...sampleMaleProfile,
      sex: 'female',
    }
    expect(calculateBmr(femaleProfile)).toBe(1452)
    expect(calculateTdee(femaleProfile)).toBe(1997)

    expect(calculateBmr({ ...sampleMaleProfile, age: 0 })).toBeNull()
    expect(calculateTdee({ ...sampleMaleProfile, weightKg: 0 })).toBeNull()
  })

  it('calculates calories from macros', () => {
    expect(calculateCaloriesFromMacros({ protein: 20, carb: 30, fat: 10 })).toBe(290)
  })

  it('calculates nutrition from food per 100g', () => {
    const food: FoodReference = {
      id: 'db-1',
      source: 'database',
      name: '雞胸肉',
      category: '肉類',
      alias: null,
      description: null,
      per100g: {
        calories: 120,
        protein: 24,
        carb: 0,
        fat: 2.5,
      },
    }

    expect(calculateNutritionFromFood(food, 150)).toEqual({
      calories: 180,
      protein: 36,
      carb: 0,
      fat: 3.8,
    })
  })

  it('normalizes custom foods with explicit or auto-calculated calories and units', () => {
    const autoCalorieFood = normalizeCustomFood({
      id: 'custom-1',
      name: '自製沙拉',
      category: '沙拉',
      alias: null,
      description: null,
      referenceGrams: 200,
      referenceUnit: 'g',
      protein: 20,
      carb: 10,
      fat: 10,
      calories: null,
    })

    expect(autoCalorieFood.per100Unit).toBe('g')
    expect(autoCalorieFood.referenceUnit).toBe('g')
    expect(autoCalorieFood.per100g).toEqual({
      calories: 105,
      protein: 10,
      carb: 5,
      fat: 5,
    })

    const explicitCalorieDrink = normalizeCustomFood({
      id: 'custom-2',
      name: '無糖豆漿',
      category: '飲品',
      alias: '豆漿',
      description: null,
      referenceGrams: 250,
      referenceUnit: 'ml',
      protein: 8.5,
      carb: 4,
      fat: 4.5,
      calories: 90,
    })

    expect(explicitCalorieDrink.per100Unit).toBe('ml')
    expect(explicitCalorieDrink.referenceUnit).toBe('ml')
    expect(explicitCalorieDrink.per100g).toEqual({
      calories: 36,
      protein: 3.4,
      carb: 1.6,
      fat: 1.8,
    })
    expect(explicitCalorieDrink.searchText).toContain('無糖豆漿')
    expect(explicitCalorieDrink.searchText).toContain('豆漿')
  })

  it('sums nutrition values, computes meal totals, and builds summary rows', () => {
    const entryA: MealEntry = {
      id: 'e1',
      meal: 'breakfast',
      foodId: 'f1',
      foodNameSnapshot: '雞蛋',
      grams: 100,
      nutrition: { calories: 140, protein: 12.6, carb: 1.2, fat: 9.5 },
      source: 'database',
    }
    const entryB: MealEntry = {
      id: 'e2',
      meal: 'breakfast',
      foodId: 'f2',
      foodNameSnapshot: '燕麥',
      grams: 50,
      nutrition: { calories: 190, protein: 6.5, carb: 33.4, fat: 3.2 },
      source: 'database',
    }

    const entriesByMeal = createEmptyEntriesByMeal()
    entriesByMeal.breakfast = [entryA, entryB]

    const mealTotals = getMealTotals(entriesByMeal)
    expect(mealTotals.breakfast).toEqual({
      count: 2,
      calories: 330,
      protein: 19.1,
      carb: 34.6,
      fat: 12.7,
    })
    expect(mealTotals.lunch.count).toBe(0)

    const total = sumNutritionValues([entryA.nutrition, entryB.nutrition])
    const rows = getSummaryRows(
      {
        calorieMode: 'custom',
        customCalories: 2000,
        proteinGrams: 120,
        carbGrams: 220,
        fatGrams: 60,
      },
      total,
      2000,
    )

    expect(rows.map((row) => [row.key, row.actual, row.difference])).toEqual([
      ['calories', 330, -1670],
      ['protein', 19.1, -100.9],
      ['carb', 34.6, -185.4],
      ['fat', 12.7, -47.3],
    ])
  })

  it('calculates macro preset targets for cut, maintain, and bulk', () => {
    expect(calculateMacroPresetTargets('cut', 2200, 70)).toEqual({
      calorieMode: 'custom',
      customCalories: 1900,
      proteinGrams: 140,
      carbGrams: 209,
      fatGrams: 56,
    })
    expect(calculateMacroPresetTargets('maintain', 2200, 70)).toEqual({
      calorieMode: 'tdee',
      customCalories: 2200,
      proteinGrams: 112,
      carbGrams: 296,
      fatGrams: 63,
    })
    expect(calculateMacroPresetTargets('bulk', 2200, 70)).toEqual({
      calorieMode: 'custom',
      customCalories: 2450,
      proteinGrams: 126,
      carbGrams: 345,
      fatGrams: 63,
    })
  })

  it('detects daily log records and builds trend summaries ignoring unrecorded days', () => {
    const emptyLog: DailyLog = {
      date: '2026-06-13',
      targets: { calorieMode: 'custom', customCalories: 2000, proteinGrams: 120, carbGrams: 220, fatGrams: 60 },
      entriesByMeal: createEmptyEntriesByMeal(),
      weightKg: null,
    }
    const day1: DailyLog = {
      date: '2026-06-14',
      targets: { calorieMode: 'custom', customCalories: 2000, proteinGrams: 120, carbGrams: 220, fatGrams: 60 },
      entriesByMeal: {
        ...createEmptyEntriesByMeal(),
        lunch: [
          {
            id: 'e1',
            meal: 'lunch',
            foodId: 'f1',
            foodNameSnapshot: '便當',
            grams: 0,
            nutrition: { calories: 1950, protein: 120, carb: 210, fat: 65 },
            source: 'quick',
          },
        ],
      },
      weightKg: 70.5,
    }
    const day2: DailyLog = {
      date: '2026-06-15',
      targets: { calorieMode: 'custom', customCalories: 2000, proteinGrams: 120, carbGrams: 220, fatGrams: 60 },
      entriesByMeal: {
        ...createEmptyEntriesByMeal(),
        dinner: [
          {
            id: 'e2',
            meal: 'dinner',
            foodId: 'f2',
            foodNameSnapshot: '大餐',
            grams: 0,
            nutrition: { calories: 2500, protein: 110, carb: 260, fat: 95 },
            source: 'quick',
          },
        ],
      },
      weightKg: 70.0,
    }

    expect(hasDailyLogRecord(emptyLog)).toBe(false)
    expect(hasDailyLogRecord({ ...emptyLog, weightKg: 70.2 })).toBe(true)
    expect(hasDailyLogRecord(day1)).toBe(true)

    const { points, summary } = buildTrendData(
      ['2026-06-13', '2026-06-14', '2026-06-15'],
      { '2026-06-13': emptyLog, '2026-06-14': day1, '2026-06-15': day2 },
      2100,
    )

    expect(points).toHaveLength(3)
    expect(summary).toEqual({
      totalDays: 3,
      recordedDays: 2,
      mealDays: 2,
      averageCalories: 2225,
      calorieGoalHitDays: 1,
      latestWeightKg: 70.0,
      weightChangeKg: -0.5,
    })
  })
})
