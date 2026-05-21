const { app, BrowserWindow, ipcMain, dialog, Menu ,shell} = require("electron");
const path = require("path");
const fs = require("fs");
const Store = require("electron-store").default;
const { parseDirectory, downloadChapter } = require("./crawler"); // 引入爬虫函数

// 关闭不安全 CSP 的警告（仅开发环境）
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = "true";

// 初始化存储
const store = new Store();

// 彻底移除菜单栏
Menu.setApplicationMenu(null);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "../preload/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true, // 允许使用 <webview> 标签
    },
  });

  const isDev = process.env.NODE_ENV !== "production";
  // 开发环境加载 Vite 开发服务器
  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// ========== IPC 处理 ==========

// 解析小说目录
ipcMain.handle("parse-directory", async (event, url, rules) => {
  return await parseDirectory(url, rules);
});

// 下载单个章节（注意：这个在实际动态下载中可能不会被调用，因为我们使用了 webview 方式）
// 但为了兼容静态模式，保留此接口
ipcMain.handle("download-chapter", async (event, chapterUrl, rules) => {
  return await downloadChapter(chapterUrl, rules);
});

// 保存小说文件并记录历史
ipcMain.handle("save-novel", async (event, novelData) => {
  const { title, author, content, directoryUrl } = novelData;
  // 弹出保存对话框
  const result = await dialog.showSaveDialog({
    title: "保存小说",
    defaultPath: `《${title}》${author}.txt`,
    filters: [{ name: "Text Files", extensions: ["txt"] }],
  });
  if (!result.canceled) {
    fs.writeFileSync(result.filePath, content, "utf-8");
    // 生成唯一 ID
    const id = Date.now().toString();
    // const history = store.get("history", []);
    // history.push({
    //   id,
    //   title,
    //   author,
    //   filePath: result.filePath,
    //   directoryUrl,
    //   date: new Date().toISOString(),
    // });
    // store.set("history", history);
    return { success: true, filePath: result.filePath };
  }
  return { success: false };
});

// 获取历史记录列表
ipcMain.handle("get-history", async () => {
  return store.get("history", []);
});

// 删除单条历史记录
ipcMain.handle("delete-history", async (event, id) => {
  let history = store.get("history", []);
  history = history.filter((item) => item.id !== id);
  store.set("history", history);
  // 注意：这里只删除了记录，没有删除本地文件。如果需要删除文件，可以加一行：
  // const item = history.find(i => i.id === id);
  // if (item && fs.existsSync(item.filePath)) fs.unlinkSync(item.filePath);
  return true;
});

// 清除缓存（简单实现，实际可以删除临时文件夹）
ipcMain.handle("clear-cache", async () => {
  // 这里可以写删除 ./cache 目录的逻辑，但为了简化，暂时返回 true
  return true;
});

ipcMain.handle('open-folder', async (event, filePath) => {
  if (!filePath) return false;
  try {
    shell.showItemInFolder(filePath);
    return true;
  } catch (err) {
    console.error('打开目录失败', err);
    return false;
  }
});