// 1. Firebase 設定
const firebaseConfig = {
    apiKey: "AIzaSyB89Xh2-OR9HDVgf80mIZqtxiP_b9KzEn4",
    authDomain: "textmastery-340f2.firebaseapp.com",
    databaseURL: "https://textmastery-340f2-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "textmastery-340f2",
    storageBucket: "textmastery-340f2.firebasestorage.app",
    messagingSenderId: "936698874990",
    appId: "1:936698874990:web:8fcc703822a5fc0293ea7f"
};

// 2. 教師管理頁（teacher.html）登入密碼，可自行修改
window.TEACHER_PASSCODE = "taigi";

// 3. 初始化 Firebase（以下不需修改）
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
window.MasteryDB = firebase.database();
