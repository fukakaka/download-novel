const axios = require('axios');
const cheerio = require('cheerio');

// 通用解析函数
async function parseDirectory(url, rules) {
  try {
    const { data } = await axios.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const $ = cheerio.load(data);

    const title = $(rules.titleSelector).first().text().trim();
    const author = $(rules.authorSelector).first().text().trim();
    const intro = $(rules.introSelector).first().text().trim();

    const chapterElements = $(rules.chapterListSelector);
    const chapters = [];
    chapterElements.each((i, el) => {
      const title = $(el).text().trim();
      let href = $(el).attr('href');
      // 处理相对路径
      const fullUrl = new URL(href, url).href;
      chapters.push({ title, url: fullUrl });
    });
    return { title, author, intro, chapters };
  } catch (err) {
    return { error: err.message };
  }
}

// 下载单个章节正文，应用忽略选择器和替换规则
async function downloadChapter(chapterUrl, rules) {
  const { data } = await axios.get(chapterUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const $ = cheerio.load(data);
  // 提取正文
  let contentElem = $(rules.contentSelector);
  // 移除忽略的元素
  if (rules.ignoreSelectors) {
    const ignores = rules.ignoreSelectors.split(',');
    ignores.forEach(sel => contentElem.find(sel).remove());
  }
  let text = contentElem.text().trim();
  // 应用替换规则
  if (rules.replacements) {
    const replacements = JSON.parse(rules.replacements);
    replacements.forEach(({ pattern, flags, replacement }) => {
      const regex = new RegExp(pattern, flags);
      text = text.replace(regex, replacement);
    });
  }
  return text;
}

module.exports = { parseDirectory, downloadChapter };