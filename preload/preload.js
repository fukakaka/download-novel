const { contextBridge, ipcRenderer } = require('electron');

// 暴露给渲染进程的方法
contextBridge.exposeInMainWorld('electronAPI', {
  // 解析小说目录（传入规则和URL）
  parseDirectory: (url, rules) => ipcRenderer.invoke('parse-directory', url, rules),
  // 下载章节内容（传入章节URL和规则）
  downloadChapter: (chapterUrl, rules) => ipcRenderer.invoke('download-chapter', chapterUrl, rules),
  // 存储历史
  saveNovel: (novelData) => ipcRenderer.invoke('save-novel', novelData),
  // 获取历史列表
  getHistory: () => ipcRenderer.invoke('get-history'),
  // 删除历史
  deleteHistory: (novelId) => ipcRenderer.invoke('delete-history', novelId),
  // 清除缓存
  clearCache: () => ipcRenderer.invoke('clear-cache'),
// 打开对应文件夹
  openFolder: (filePath) => ipcRenderer.invoke('open-folder', filePath),
});