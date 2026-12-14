# 课程扩充标准规范（添加 Day 11 – Day 60）

本网站采用**纯数据驱动架构**，无需任何构建工具或大模型运行时。每新增一课，只需 3 步即可自动接入网站、每日解锁队列、艾宾浩斯复习系统、RSS 订阅以及 GitHub Actions 每日推送！

## 步骤 1：新建课程文件 `data/lessons/day-XX.js`

严格保持内部对象为**合法 JSON**（便于浏览器和 `scripts/daily_push.py` 双向零依赖解析）：

```js
window.__LM_REGISTER_LESSON__({
  "day": 11,
  "phaseId": "phase-2",
  "phaseName": "阶段二：虚拟内存进阶与内存子系统",
  "title": "缺页异常（Page Fault）全景：Minor、Major 与写时复制",
  "subtitle": "一句话钩子，直击该知识点背后的工程真相",
  "difficulty": "深入内核",
  "readMinutes": 20,
  "tags": ["Page Fault", "Demand Paging", "VMA"],
  "keyTakeaways": [
    "核心收获 1（可含 **加粗** 与 `行内代码`）",
    "核心收获 2",
    "核心收获 3"
  ],
  "sections": [
    {
      "id": "intuition",
      "kicker": "01 · 零门槛直觉与心智模型",
      "title": "章节标题",
      "blocks": [
        { "type": "p", "text": "段落正文..." },
        { "type": "callout", "variant": "analogy", "title": "生活类比", "text": "..." },
        { "type": "diagram", "id": "day11-pagefault", "caption": "图 11-1：..." },
        { "type": "list", "ordered": true, "items": ["第一点", "第二点"] },
        { "type": "table", "headers": ["列1", "列2"], "rows": [["值1", "值2"]] },
        { "type": "code", "lang": "c", "title": "内核源码示意", "code": "..." },
        { "type": "simulator", "id": "optional-sim-id" }
      ]
    }
  ],
  "lab": {
    "title": "WSL / Linux 动手验证实验",
    "intro": "实验引导说明",
    "steps": [
      { "title": "1. 步骤标题", "command": "只读安全命令", "explain": "输出解读" }
    ]
  },
  "pitfalls": [
    { "myth": "常见误区", "truth": "底层真相" }
  ],
  "flashcards": [
    { "q": "主动回忆闪卡问题", "a": "精准原理解析" }
  ],
  "quiz": [
    {
      "question": "生产情景题题干",
      "options": ["选项A", "选项B", "选项C", "选项D"],
      "answer": 1,
      "explanation": "原理解析"
    }
  ]
});
```

## 步骤 2：（可选）在 `js/diagrams.js` 与 `js/simulators.js` 中注册自定义 SVG 图与交互模拟器

- 在 `js/diagrams.js` 的 `DIAGRAMS` 对象中新增 `"day11-xxx": () => \`<svg ...>...</svg>\``
- 在 `js/simulators.js` 的 `SIMULATORS` 对象中新增交互实验组件

## 步骤 3：在 `index.html` 引入该课程脚本

在 `index.html` 的 `<script src="data/lessons/day-10.js"></script>` 后面追加一行：

```html
<script src="data/lessons/day-11.js"></script>
```

完成后刷新网页或 `git push`，该课程即刻上线！
