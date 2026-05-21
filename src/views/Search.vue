<!-- src/views/Search.vue -->
<template>
  <div style="padding: 20px">
    <!-- 网址输入 -->
    <div>
      <input v-model="directoryUrl" placeholder="输入小说目录页网址" size="60" />
      <button @click="searchDirectory" :disabled="searching">搜索</button>
      <button v-if="novelInfo" @click="startDownload" :disabled="downloading">下载</button>
    </div>

    <!-- 小说信息 -->
    <div v-if="novelInfo">
      <h3>{{ novelInfo.title }}</h3>
      <p>作者：{{ novelInfo.author }}</p>
      <p>简介：{{ novelInfo.intro }}</p>
    </div>

    <!-- 章节列表 -->
    <div v-if="chapters.length">
      <h4>章节目录（共 {{ chapters.length }} 章）</h4>
      <div style="height: 400px; overflow-y: auto; border: 1px solid #ccc">
        <div v-for="ch in chapters" :key="ch.index" style="padding: 4px">
          <span>{{ ch.index }}. {{ ch.title }}</span>
          <span :style="{ color: statusColor(ch.status) }"> [{{ ch.status }}] </span>
        </div>
      </div>
    </div>

    <!-- 隐藏的 webview，用于动态加载章节正文 -->
    <div style="display: none">
      <webview
        v-for="i in concurrency"
        :key="i"
        :ref="
          (el) => {
            if (el) webviewRefs[i - 1] = el;
          }
        "
        src="about:blank"
      ></webview>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from "vue";
import { getRulesByUrl } from "../rules.js";

const directoryUrl = ref("https://8xsk.net/novel5969/");
const novelInfo = ref(null);
// 每个元素：{ index, title, url, status, content? }
const chapters = ref([]); 
const searching = ref(false);
const downloading = ref(false);
// 待下载章节列表
let downloadQueue = []; 
// 当前活跃的 webview 任务数
let activeDownloads = 0; 
// 存储 webview 实例（从模板 ref 填充）
let webviewList = []; 
// 并发数
const concurrency = 3; 
// 剩余未处理的章节数（包括成功和失败）
let remainingCount = 0; 

// 用于存储动态 ref 的数组（Vue 3 推荐写法）
const webviewRefs = ref([]);

// ==================== 生命周期 ====================
onMounted(() => {
  initWebviewPool();
});
onBeforeUnmount(() => {
  destroyWebviewPool();
});

// ==================== 获取并初始化 webview 池 ====================
function initWebviewPool() {
  // 从 refs 数组中获取真实的 webview DOM 元素
  webviewList = webviewRefs.value.filter((wv) => wv !== null);
  // 为每个 webview 添加 dom-ready 监听
  webviewList.forEach((webview, idx) => {
    webview.ready = false;
    webview.addEventListener("dom-ready", () => {
      webview.ready = true;
      // 如果下载进行中且有等待任务，则分配任务
      if (downloading.value && downloadQueue.length > 0 && activeDownloads < concurrency) {
        assignTaskToWebview(webview);
      }
    });
  });
}

function destroyWebviewPool() {
  webviewList.forEach((wv) => {
    wv.stop();
    wv.removeEventListener("dom-ready", () => {});
  });
  webviewList = [];
}

// 搜索小说目录
async function searchDirectory() {
  if (!directoryUrl.value) return;
  searching.value = true;
  try {
    // 根据域名获取规则
    const rules = getRulesByUrl(directoryUrl.value);
    // 调用主进程解析目录（使用 axios+cheerio，这里仅获取目录，不涉及动态内容）
    const result = await window.electronAPI.parseDirectory(directoryUrl.value, rules.directory);
    if (result.error) {
      alert(result.error);
      return;
    }
    novelInfo.value = {
      title: result.title,
      author: result.author,
      intro: result.intro,
      rules: rules, // 保存规则，供下载时使用
    };
    chapters.value = result.chapters.map((ch, idx) => ({
      index: idx + 1,
      title: ch.title,
      url: ch.url,
      status: "pending",
      content: null,
    }));
  } catch (err) {
    alert("解析失败：" + err.message);
  } finally {
    searching.value = false;
  }
}

// ==================== 开始下载 ====================
async function startDownload() {
  if (downloading.value) return;
  downloading.value = true;

  downloadQueue = chapters.value.filter((ch) => ch.status !== "success").slice(38);
  activeDownloads = 0;
  remainingCount = downloadQueue.length; // 初始化剩余数量

  for (const webview of webviewList) {
    if (downloadQueue.length === 0) break;
    if (webview.ready) {
      assignTaskToWebview(webview);
    } else {
      webview.addEventListener("dom-ready", () => assignTaskToWebview(webview), { once: true });
    }
  }
}

// ==================== 任务分配与调度 ====================
async function assignTaskToWebview(webview) {
  if (!downloading.value) return;
  if (downloadQueue.length === 0) return;

  const chapter = downloadQueue.shift();
  if (chapter.status === "success") {
    assignTaskToWebview(webview);
    return;
  }

  activeDownloads++;
  chapter.status = "downloading";
  try {
    const content = await downloadChapterWithWebview(webview, chapter.url, novelInfo.value.rules.content);
    chapter.content = content;
    chapter.status = "success";
  } catch (err) {
    chapter.status = "failed";
    console.error(`章节 ${chapter.title} 下载失败`, err);
  } finally {
    activeDownloads--;
    remainingCount--; // 无论成功或失败，剩余数减一
    if (remainingCount === 0) {
      // 所有章节处理完毕
      downloading.value = false;
      mergeAndSave();
    } else if (downloadQueue.length > 0) {
      // 继续处理下一个任务
      assignTaskToWebview(webview);
    }
  }
}

// ==================== 章节下载（单个 webview） ====================
async function downloadChapterWithWebview(webview, chapterUrl, contentRules) {
  if (!webview.ready) {
    await new Promise((resolve) => {
      const check = setInterval(() => {
        if (webview.ready) {
          clearInterval(check);
          resolve();
        }
      }, 50);
    });
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("加载超时")), 30000);
    const onFail = (e) => {
      cleanup();
      reject(new Error(`加载失败: ${e.errorDescription}`));
    };
    const onLoad = async () => {
      cleanup();
      try {
        await webview.executeJavaScript(`
          new Promise((resolve) => {
            const selector = '${contentRules.waitSelector || "body"}';
            const checkExist = setInterval(() => {
              const elem = document.querySelector(selector);
              if (elem && elem.innerText.trim().length > 100) {
                clearInterval(checkExist);
                resolve();
              }
            }, 200);
            setTimeout(() => {
              clearInterval(checkExist);
              reject(new Error('等待正文超时或内容无效'));
            }, 10000);
          });
        `);
        const result = await webview.executeJavaScript(`
          (() => {
            try {
              const elem = document.querySelector('${contentRules.contentSelector || "body"}');
              if (!elem) return { success: false, error: '未找到正文元素' };
              const ignores = ${JSON.stringify(contentRules.ignoreSelectors || [])};
              ignores.forEach(sel => {
                elem.querySelectorAll(sel).forEach(el => el.remove());
              });
              let text = elem.innerText.trim();
              const replacements = ${JSON.stringify(contentRules.replacements || [])};
              if (Array.isArray(replacements)) {
                replacements.forEach(rule => {
                  if (rule && typeof rule.pattern === 'string') {
                    try {
                      const regex = new RegExp(rule.pattern, rule.flags || '');
                      text = text.replace(regex, rule.replacement || '');
                    } catch(e) {}
                  }
                });
              }
              return { success: true, text };
            } catch (err) {
              return { success: false, error: err.message };
            }
          })();
        `);
        clearTimeout(timeout);
        if (result.success) resolve(result.text);
        else reject(new Error(result.error));
      } catch (err) {
        clearTimeout(timeout);
        reject(err);
      }
    };

    function cleanup() {
      webview.removeEventListener("did-fail-load", onFail);
      webview.removeEventListener("did-finish-load", onLoad);
    }

    webview.addEventListener("did-fail-load", onFail);
    webview.addEventListener("did-finish-load", onLoad);
    webview.loadURL(chapterUrl);
  });
}

// 合并成功章节并保存到本地
async function mergeAndSave() {
  const successChapters = chapters.value.filter((ch) => ch.status === "success");
  if (successChapters.length === 0) {
    alert("没有成功下载任何章节");
    return;
  }
  successChapters.sort((a, b) => a.index - b.index);
  const fullText = successChapters.map((ch) => `第${ch.index}章 ${ch.title}\n\n${ch.content}\n\n`).join("");
  // 调用主进程保存文件
  const result = await window.electronAPI.saveNovel({
    title: novelInfo.value.title,
    author: novelInfo.value.author,
    content: fullText,
    directoryUrl: directoryUrl.value,
  });
  if (result.success) {
    // 询问是否打开文件夹
    const userConfirmed = confirm(`小说已保存到：${result.filePath}\n\n是否打开所在文件夹？`);
    if (userConfirmed) {
      await window.electronAPI.openFolder(result.filePath);
    }
  } else {
    alert("保存失败");
  }
}

function statusColor(status) {
  if (status === "success") return "green";
  if (status === "failed") return "red";
  if (status === "downloading") return "orange";
  return "gray";
}
</script>
