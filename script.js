// ページの読み込みが完了したら実行する
document.addEventListener('DOMContentLoaded', () => {

    // HTMLの要素を取得
    const diaryInput = document.getElementById('diary-input');
    const saveButton = document.getElementById('save-button');
    const logArea = document.getElementById('log-area');
    const messageArea = document.getElementById('message-area');

    // LocalStorageからデータを読み込むキー
    const STORAGE_KEY = 'diaryLogs';

    /**
     * LocalStorageからログを取得する関数
     */
    function getLogs() {
        const logsJson = localStorage.getItem(STORAGE_KEY);
        // データがなければ空の配列、あればJSONをパースして返す
        return logsJson ? JSON.parse(logsJson) : [];
    }

    /**
     * LocalStorageにログを保存する関数
     * @param {Array} logs - 保存するログの配列
     */
    function saveLogs(logs) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    }

    /**
     * YYYY-MM-DD形式の今日の日付を取得する関数
     */
    function getTodayDate() {
        const now = new Date();
        const year = now.getFullYear();
        // 月は0から始まるため+1する。padStartで "1" -> "01" のように2桁にする
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    /**
     * ログを画面に表示する関数 (天気表示対応)
     */
    function displayLogs() {
        // ログエリアを一旦空にする
        logArea.innerHTML = '';
        
        const logs = getLogs();

        // ログを新しい順（降順）に並び替えて表示
        logs.sort((a, b) => new Date(b.date) - new Date(a.date));

        if (logs.length === 0) {
            logArea.innerHTML = '<p>まだログはありません。</p>';
            return;
        }

        // 各ログをHTML要素として構築
        logs.forEach(log => {
            const entryDiv = document.createElement('div');
            entryDiv.className = 'log-entry'; // CSSクラスを適用

            const dateP = document.createElement('p');
            dateP.className = 'log-date';
            dateP.textContent = log.date;

            const textP = document.createElement('p');
            textP.className = 'log-text';
            textP.textContent = log.text; // テキストとして挿入

            entryDiv.appendChild(dateP); // 日付を追加
            
            // --- 天気表示処理 ---
            if (log.weather) { // 天気データがある場合のみ
                const weatherP = document.createElement('p');
                weatherP.className = 'log-weather';
                weatherP.textContent = `[ ${log.weather} ]`;
                entryDiv.appendChild(weatherP); // 日付の次に天気を追加
            }
            // --- ここまで ---
            
            entryDiv.appendChild(textP); // 一言テキストを追加
            logArea.appendChild(entryDiv);
        });
    }

    /**
     * 今日すでに投稿したかチェックする関数
     */
    function hasPostedToday() {
        const today = getTodayDate();
        const logs = getLogs();
        // ログの中に今日の日付(date)を持つものが存在するか(some)チェック
        return logs.some(log => log.date === today);
    }
    
    /**
     * 投稿済みかどうかに応じて入力欄の状態を更新する関数
     */
    function updateInputArea() {
        if (hasPostedToday()) {
            diaryInput.value = '今日は投稿済みです。';
            diaryInput.disabled = true; // 入力欄を無効化
            saveButton.disabled = true; // ボタンを無効化
            saveButton.textContent = '投稿済み';
            messageArea.textContent = ''; // メッセージをクリア
        } else {
            // 投稿済みでない場合の初期状態（ページ読み込み時用）
            diaryInput.disabled = false;
            saveButton.disabled = false;
            saveButton.textContent = 'ログを保存';
        }
    }


    /**
     * 保存ボタンがクリックされたときの処理 (天気取得対応)
     */
    saveButton.addEventListener('click', async () => { // 'async' を追加
        
        const text = diaryInput.value.trim(); // 入力内容
        const today = getTodayDate();

        // 入力チェック
        if (text === '') {
            messageArea.textContent = '何か入力してください。';
            return;
        }

        // 1日1回チェック (これは念のため残す)
        if (hasPostedToday()) {
            messageArea.textContent = '今日のログはすでに保存されています。';
            return;
        }
        
        // --- 天気の処理 ---
        messageArea.textContent = '保存中... (位置情報を許可してください)';
        saveButton.disabled = true; // 処理中にボタンを無効化
        let weather = "天気不明"; // デフォルト値

        try {
            // 天気取得を試みる (これが非同期処理)
            weather = await getWeatherData(); 
            
        } catch (error) {
            // 失敗してもログは残す
            console.error(error);
            messageArea.textContent = '天気取得に失敗しましたが、ログは保存します。';
        }
        // --- 天気処理ここまで ---

        // 保存処理 (天気を追加)
        const logs = getLogs();
        const newLog = { 
            date: today, 
            text: text, 
            weather: weather // 天気データをオブジェクトに追加
        };
        logs.push(newLog); // 新しいログを追加
        saveLogs(logs); // LocalStorageに保存

        // 画面を更新
        messageArea.textContent = `ログを保存しました！ (天気: ${weather})`;
        displayLogs(); // ログ一覧を再描画
        updateInputArea(); // 入力欄を「投稿済み」状態にする
        
        // 2秒後に成功メッセージを消す
        setTimeout(() => {
            messageArea.textContent = '';
        }, 2000);
    });

    
    // --- 天気取得のためのヘルパー関数群 ---

    /**
     * 1. ユーザーの現在地（緯度経度）を取得する
     */
    function getGeoLocation() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Geolocationはサポートされていません。'));
            }
            
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    resolve({
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                    });
                },
                () => {
                    reject(new Error('位置情報の取得に失敗しました。ブラウザの許可を確認してください。'));
                }
            );
        });
    }

    /**
     * 2. Open-Meteo APIを叩いて天気を取得する
     */
    async function getWeatherData() {
        try {
            // 1. 位置情報を取得 (ここでユーザーに許可ポップアップが出る)
            const coords = await getGeoLocation();
            
            const lat = coords.latitude;
            const lon = coords.longitude;
            
            // 2. Open-Meteo APIにリクエストを送信
            const apiUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;

            const response = await fetch(apiUrl);
            if (!response.ok) {
                throw new Error('天気APIのレスポンスが異常です。');
            }
            
            const data = await response.json();
            
            // 3. WMO Weather code を日本語に変換する
            const weatherCode = data.current_weather.weathercode;
            return translateWeatherCode(weatherCode);

        } catch (error) {
            // エラーを呼び出し元に投げる
            throw error; 
        }
    }

    /**
     * 3. WMOコードを「晴れ、雨、曇り、雪」に変換する関数 (シンプル版)
     */
    function translateWeatherCode(code) {
        // 晴れ系 (0, 1)
        if (code === 0 || code === 1) {
            return "晴れ";
        }

        // 曇り系 (2, 3, 45, 48) ... 霧(Fog)も曇りに含めます
        if (code === 2 || code === 3 || code === 45 || code === 48) {
            return "曇り";
        }

        // 雨系 (51-67, 80-82, 95-99) ... 霧雨、にわか雨、雷雨も雨に含めます
        if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) {
            return "雨";
        }

        // 雪系 (71-77, 85-86) ... 霧雪、にわか雪も雪に含めます
        if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
            return "雪";
        }

        // どれにも当てはまらない場合
        return "天気不明";
    }

    // --- メインの実行処理 ---
    
    // ページ読み込み時にログを表示
    displayLogs();
    
    // ページ読み込み時に「今日投稿済みか」をチェックし、入力欄の状態を更新
    updateInputArea();

});