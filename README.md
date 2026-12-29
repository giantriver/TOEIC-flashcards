# TOEIC Flashcards

將 Markdown 單字筆記轉為可翻面的 TOEIC 複習卡。資料儲存在使用者自己的 Firebase Firestore 路徑中，使用 Google 帳號登入。

## 開始使用

1. 安裝套件：`npm install`
2. 將 `.env.example` 複製為 `.env`，填入 Firebase 網頁應用程式設定。
3. 執行：`npm run dev`

## Firebase 設定

在 Firebase Console 建立專案並新增 Web App，將設定值填入 `.env`：

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

接著在 Authentication 啟用 Google 登入，並建立 Firestore Database。筆記會存放在：

```
users/{uid}/notes/{noteId}
```

待加強單字的個人狀態會存放在：

```
users/{uid}/notes/{noteId}/progress/{cardId}
```

本機測試與 GitHub Pages 網域都必須加入 Firebase Authentication 的 Authorized domains。Firestore Rules 也需要允許擁有者存取 `progress` 子集合。

## 單字卡格式

只有符合下列格式的 Markdown 項目會被轉為單字卡：

```md
- **allocate** `v.` 分配、撥出
  > The manager allocated more time to the project.
- **agenda** `n.` 議程
  > Please review the meeting agenda before Friday.
```

卡片正面是單字與詞性；背面是中文意思與緊接在項目後方的引用例句。一般 Markdown 內容仍會保留在筆記預覽中，但不會被猜測成卡片。

## 待加強單字

複習卡片右上角的星星可將答不出來的單字標示為待加強。切換到「待加強」模式即可只複習已標記的卡片；再次點選星星會移除標記。星號狀態會儲存在 Firestore，並在不同裝置間同步。

卡片右上角的播放按鈕會在新分頁開啟 YouGlish，直接搜尋目前單字或片語的英文發音與真實影片例句。

## 建置與部署

```bash
npm run build
```

專案已設定 GitHub Pages workflow。推送到 `main` 後，請在 repository 的 Settings > Pages 選擇 GitHub Actions，並於 Actions secrets 新增所有 `VITE_FIREBASE_*` 環境變數。Vite base 已設定為 `/TOEIC-flashcards/`，路由採用 Hash History 以支援靜態部署。

## 標籤與搜尋

在「我的筆記」點選卡片的標籤或「加入標籤」，可一次選取多個標籤。點「完成」直接更新該篇筆記的分類。編輯頁則需儲存筆記才會套用所選標籤。標籤可與標題、內文及標籤名稱搜尋搭配使用。

每位使用者的標籤名稱、顏色和固定 ID 儲存在 `users/{uid}/notes/_tagCatalog` 的 `tags` 陣列。這是保留文件，不加 `updatedAt`，因此不會出現在依更新時間排序的筆記查詢中。Firestore 規則需允許擁有者讀寫此文件及筆記的 `tagIds` 欄位。舊筆記無須遷移。刪除標籤只會從目錄移除該項，筆記內失效的 ID 會被忽略，重新分類時清除。重新建立同名標籤會產生新的 ID。

使用 Node.js 24 執行 `node --test tests/*.test.mjs` 檢查標籤與出題邏輯。

## 英文朗讀

複習字卡的正反面及測驗題目都可以按喇叭朗讀英文。旁邊的滑桿按鈕可試聽裝置提供的英文語音、調整語速，並分別開啟複習和測驗自動朗讀。預設優先美式英文、0.9 倍速，兩種自動朗讀均關閉。自動選擇會參考口音與語音名稱，實際音質依裝置而異。部分瀏覽器需先手動點擊才能自動播放。

使用 Web Speech API，無需 API 金鑰。偏好儲存在瀏覽器的 localStorage，試聽文字不會保存。使用線上語音時，瀏覽器或作業系統可能會將朗讀文字送至語音服務商。需要離線使用時，可在語音清單中優先挑選標示「本機」的聲音。

## 標籤分類與日期列表

首頁可切換兩種檢視，偏好依登入帳號保存在本機。從標籤內新增筆記會預先選取該標籤。標題留空時用學習日期顯示，日期列表同一天只顯示一次日期。新欄位 `studyDate` 是本地日期字串（YYYY-MM-DD）。既有筆記保留標題，未設定日期時依建立時間、最後更新時間依序取用，不會從標題猜測日期。

分類卡上的單字數依英文去重，待加強數依實際字卡計算。為顯示待加強數量，分類檢視會讀取每篇有字卡的筆記的進度，同一篇有多個標籤也只需查詢一次。綜合複習仍將星號寫回原筆記，翻面後可查看同一英文在本次牌組中的其他釋義或例句。

選擇題會合併英文、詞性與釋義都相同的題目，並排除相同英文的其他已知釋義。選擇待加強範圍時會先依各篇筆記的星號篩選，再合併重複題目。
