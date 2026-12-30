import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore'

import { db, firebaseConfigError } from './firebase'
import type { DailyLog, DailyTargets, FoodReference, UserProfile } from '../types/nutrition'

export interface UserSettings {
  profile?: UserProfile
  globalTargets?: DailyTargets
}

export interface LoadedDailyLog {
  log: DailyLog
  hasCreatedAt: boolean
}

function requireDb(): Firestore {
  if (!db) {
    throw new Error(firebaseConfigError || 'Firebase 尚未完成設定')
  }

  return db
}

function getUserDocument(uid: string) {
  return doc(requireDb(), 'users', uid)
}

function getDailyLogDocument(uid: string, date: string) {
  return doc(requireDb(), 'users', uid, 'dailyLogs', date)
}

function getCustomFoodsCollection(uid: string) {
  return collection(requireDb(), 'users', uid, 'customFoods')
}

function getCustomFoodDocument(uid: string, foodId: string) {
  return doc(requireDb(), 'users', uid, 'customFoods', foodId)
}

export async function loadUserSettings(uid: string): Promise<UserSettings | null> {
  const snapshot = await getDoc(getUserDocument(uid))

  if (!snapshot.exists()) {
    return null
  }

  const data = snapshot.data()

  return {
    profile: data.profile,
    globalTargets: data.globalTargets,
  }
}

export async function saveUserSettings(uid: string, settings: Required<UserSettings>) {
  await setDoc(
    getUserDocument(uid),
    {
      ...settings,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function loadDailyLog(uid: string, date: string): Promise<LoadedDailyLog | null> {
  const snapshot = await getDoc(getDailyLogDocument(uid, date))

  if (!snapshot.exists()) {
    return null
  }

  const data = snapshot.data()

  return {
    log: data as DailyLog,
    hasCreatedAt: Boolean(data.createdAt),
  }
}

export async function saveDailyLog(uid: string, log: DailyLog, options?: { isNew?: boolean }) {
  await setDoc(
    getDailyLogDocument(uid, log.date),
    {
      ...log,
      ...(options?.isNew ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function loadDailyLogsInRange(uid: string, startDate: string, endDate: string): Promise<DailyLog[]> {
  const logsQuery = query(
    collection(requireDb(), 'users', uid, 'dailyLogs'),
    where(documentId(), '>=', startDate),
    where(documentId(), '<=', endDate),
  )
  const snapshot = await getDocs(logsQuery)

  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data() as DailyLog
    return {
      ...data,
      date: data.date || docSnap.id,
    }
  })
}

export async function loadCustomFoods(uid: string): Promise<FoodReference[]> {
  const snapshot = await getDocs(getCustomFoodsCollection(uid))

  return snapshot.docs.map((documentSnapshot) => documentSnapshot.data() as FoodReference)
}

export async function saveCustomFood(uid: string, food: FoodReference) {
  await setDoc(
    getCustomFoodDocument(uid, food.id),
    {
      ...food,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function deleteCustomFood(uid: string, foodId: string) {
  await deleteDoc(getCustomFoodDocument(uid, foodId))
}
