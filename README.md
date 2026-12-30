# Daily Nutrition Calculator

結合**台灣食品營養成分資料庫（2025 版）**與 **Firebase 雲端同步**的每日熱量與三大營養素追蹤 Web App。

## 功能特色

- **帳號驗證與雲端同步**：使用 Firebase Authentication（Email / 密碼登入、忘記密碼重設）與 Cloud Firestore 保存個人設定、每日飲食紀錄與自訂食物庫。
- **代謝率與每日目標估算**：依據性別、年齡、身高、體重與活動量，使用 Mifflin-St Jeor 公式即時計算 BMR 與 TDEE，並支援自訂熱量及三大營養素克數目標。
- **五餐紀錄與即時統計**：分成早餐、午餐、晚餐、點心、宵夜，可從內建 2,213 筆食品資料庫或自訂食物以 `g` / `ml` 份量加入，並以進度環卡片與差值表即時呈現達成率。
- **自訂食物庫**：支援輸入任意參考基準重量／體積與營養數值（熱量留空時自動依蛋白質 × 4 + 碳水 × 4 + 脂肪 × 9 估算），並統一正規化為每 100 `g` / `ml` 儲存。
- **歷史快照保護**：餐點紀錄會保存名稱與當下營養數值快照，日後修改或刪除自訂食物時不會影響歷史紀錄；編輯已刪除自訂食物的歷史餐點時仍可直接調整份量。

## 技術棧

- Vue 3.5（`<script setup>`）+ TypeScript 6（`strict`）
- Vite 8 + Vue Router 4（Hash History）
- Pinia 3
- Element Plus 2.12（按需引入 + 繁體中文語系）
- Firebase 12（Auth + Firestore）
- Vitest（單元測試）
- ESLint + Prettier（程式碼檢查與格式化）

## 本地開發設定

1. **安裝套件**：

   ```bash
   npm install
   ```

2. **建立環境變數檔**：

   複製 [`.env.example`](./.env.example) 為 `.env.local`：

   ```bash
   cp .env.example .env.local
   ```

   前往 [Firebase Console](https://console.firebase.google.com/) → 專案設定 → 您的應用程式（Web App），將對應的 `firebaseConfig` 欄位填入 `.env.local`：

   ```dotenv
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

   > 若未建立 `.env.local` 或缺少任一欄位，畫面會顯示明確的設定缺漏提示，不會直接拋出未攔截的 `auth/invalid-api-key` 錯誤。

3. **啟動開發伺服器**：

   ```bash
   npm run dev
   ```

## 常用指令

| 指令                   | 說明                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `npm run dev`          | 執行 `prepare:data` 後啟動 Vite 開發伺服器                                                       |
| `npm run build`        | 執行 `prepare:data`、TypeScript 型別檢查與正式版建置                                             |
| `npm run preview`      | 預覽正式版建置結果                                                                               |
| `npm test`             | 執行 Vitest 單元測試                                                                             |
| `npm run lint`         | 使用 ESLint 檢查程式碼品質                                                                       |
| `npm run lint:fix`     | 使用 ESLint 自動修正可修復問題                                                                   |
| `npm run format`       | 使用 Prettier 格式化專案檔案                                                                     |
| `npm run format:check` | 檢查檔案格式是否符合 Prettier 規則                                                               |
| `npm run prepare:data` | 將 `src/assets/食品營養成分資料庫2025版.xlsx` 轉換為精簡版 `public/data/nutrition-database.json` |

## Firestore 資料結構與建議安全性規則

### 集合結構

- `users/{uid}`：保存 `profile`、`globalTargets`、`updatedAt`
- `users/{uid}/dailyLogs/{YYYY-MM-DD}`：保存 `date`、`targets`、`entriesByMeal`、`createdAt`、`updatedAt`
- `users/{uid}/customFoods/{foodId}`：保存正規化後的自訂食物資料與 `updatedAt`

### 建議 Firestore Security Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;

      match /dailyLogs/{date} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }

      match /customFoods/{foodId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
}
```

## GitHub Pages 部署

專案透過 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) 在推送至 `main` 分支時自動建置並部署至 GitHub Pages。請在 GitHub Repository 的 **Settings → Secrets and variables → Actions** 中設定以下 6 個 Secrets：

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
