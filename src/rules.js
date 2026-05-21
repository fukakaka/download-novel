// src/rules.js
// 根据域名匹配规则
export function getRulesByUrl(url) {
  const hostname = new URL(url).hostname;
  // 示例网站1：笔趣阁（以 17k.com 为例，请替换为实际网站）
  if (hostname.includes("8xsk.net")) {
    return {
      name: "8x",
      directory: {
        titleSelector: "h3.title",
        authorSelector: '.info-chitiet a',
        introSelector: ".desc-text",
        chapterListSelector: "#list-chapter ul.list-chapter a",
      },
      content: {
        waitSelector: "#chapter-content", // 等待这个选择器出现后再提取内容
        contentSelector: "#chapter-content", // 正文所在的选择器
        ignoreSelectors: [], // 要移除的广告/干扰元素
        replacements: [
          // 文本替换规则
          { pattern: "本站发布页:https://8xsk.top", flags: "g", replacement: "" },
        ],
      },
    };
  }
  // 示例网站2：起点中文网（qidian.com）
  if (hostname.includes("qidian.com")) {
    return {
      name: "起点中文网",
      directory: {
        titleSelector: ".book-info h1",
        authorSelector: ".book-info .author",
        introSelector: ".intro",
        chapterListSelector: ".volume-list li a",
      },
      content: {
        waitSelector: ".read-content",
        contentSelector: ".read-content",
        ignoreSelectors: [".ad", ".report"],
        replacements: [],
      },
    };
  }
  // 默认规则（适用于大多数静态网站）
  return {
    name: "通用规则",
    directory: {
      titleSelector: "h1",
      authorSelector: ".author",
      introSelector: ".intro",
      chapterListSelector: "a.chapter",
    },
    content: {
      waitSelector: ".content",
      contentSelector: ".content",
      ignoreSelectors: [],
      replacements: [],
    },
  };
}
