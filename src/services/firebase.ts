import { initializeApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'

const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const

type FirebaseEnvKey = (typeof REQUIRED_FIREBASE_ENV_KEYS)[number]

function readEnvValue(key: FirebaseEnvKey) {
  const value = import.meta.env[key]
  return typeof value === 'string' ? value.trim() : ''
}

const firebaseConfig = {
  apiKey: readEnvValue('VITE_FIREBASE_API_KEY'),
  authDomain: readEnvValue('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: readEnvValue('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: readEnvValue('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: readEnvValue('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: readEnvValue('VITE_FIREBASE_APP_ID'),
}

export const missingFirebaseEnvKeys: string[] = REQUIRED_FIREBASE_ENV_KEYS.filter((key) => !readEnvValue(key))

export const isFirebaseConfigured = missingFirebaseEnvKeys.length === 0

export const firebaseConfigError = isFirebaseConfigured
  ? ''
  : `Firebase 設定未完成，請建立 .env.local 並填入以下環境變數：${missingFirebaseEnvKeys.join('、')}`

const firebaseApp = isFirebaseConfigured ? initializeApp(firebaseConfig) : null

export const auth: Auth | null = firebaseApp ? getAuth(firebaseApp) : null
export const db: Firestore | null = firebaseApp ? getFirestore(firebaseApp) : null
