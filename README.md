# 透析人生 | Dialysis Life — 公開開發原型
版本：v0.4.2-public（非正式發行）。單人網頁模擬經營與敘事遊戲，所有人物、設備、場所與數值皆虛構。以玩家日常、排班、資源協調和人際支持為主；醫療專業 NPC 處理所有抽象事件。**不構成醫療建議，也不提供透析機器操作教學。**

## 本機試閱
既有 Python 3：
```sh
cd Web
python3 serve.py
```
以 Safari 或支援瀏覽器開啟終端顯示的本機網址；/characters.html 提供五個獨立靜態 GLB 模型的旋轉、縮放，WebGL2 優先，CPU 相容備援，最終靜態圖。此版本尚無即時全場景 3D、骨架與角色動畫。診所是原創 Blender 渲染畫面配合機位互動。居家場景以明確佔位呈現、人物圖片失敗時以文字代替；未核准參考圖不進入公開版本。

## 本機存檔
頁尾可匯出或匯入 JSON。匯入時先驗證內容並取得確認；原有 v1 存檔可使用。若主存檔損毀且存在上一份有效備份，遊戲會載入備份。

## 開發與離線驗證
```sh
node --test tests/web/*.test.cjs
python3 -m unittest discover -s tests
python3 tests/web/assets_test.py
python3 tests/web/characters_test.py
node tests/web/clinic_baseline.cjs
python3 tools/build_offline_web.py /tmp/dialysis-trial.html
python3 tools/build_character_viewer.py /tmp/dialysis-characters.html
```
現有 Blender 建模腳本位於 Art/Blender；原創 GLB/BLEND 和 PNG 位於 Web/assets。無 CDN、付費 API、帳號服務、GitHub Actions 或公開部署設定。

公開開發快照只含已選入的非臨床程式、原創建模成果及安全界線，完整私有原型、參考圖、內部工作紀錄、未核准企劃不公開；未使用私人 Git 歷史。請勿將原型解讀為已通過醫療顧問、真機或正式美術驗收。人物、場景各自遵循 docs/ART_QUALITY_100.md，未達100分不結案。
未附開源授權；保留權利，公開可見並不等於授權任意商用或再發布。

診所效能測試使用 Linux 或其他本機 Node 執行環境中的模擬 Canvas 記憶體緩衝區，可比較 GLB 繪製單元及 CPU 光柵化時間。Safari 真機仍須另外驗收。
