/* ==========================================================================
   app.js — SPA Router, Today Dashboard, 60-Day Roadmap, Editorial Reader,
   Mastery Quiz, Ebbinghaus Flashcard Review Center, Notes & Settings Modal
   ========================================================================== */

(function () {
  const LM = window.LinuxMastery;
  const store = LM.store;

  const mainEl = document.getElementById("app-main");
  const progressTrack = document.getElementById("reading-progress-track");
  const progressBar = document.getElementById("reading-progress-bar");
  const streakCountEl = document.getElementById("streak-count");
  const reviewBadgeEl = document.getElementById("nav-review-badge");
  const settingsModal = document.getElementById("settings-modal");
  const settingsBody = document.getElementById("settings-modal-body");

  let activePhaseFilter = "all";
  let currentRoute = { view: "today", day: null };

  // ---------- Utilities ----------
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Safe inline markdown formatter: **bold**, *italic*, `code`, newlines
  function formatInline(text) {
    const escaped = escapeHtml(text);
    return escaped
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/\n/g, "<br>");
  }

  function showToast(message) {
    const host = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function copyText(text, btn) {
    const done = () => {
      if (btn) {
        const orig = btn.textContent;
        btn.textContent = "✓ 已复制";
        setTimeout(() => { btn.textContent = orig; }, 1400);
      }
      showToast("已复制到剪贴板");
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (_) {}
    ta.remove();
    cb();
  }

  function downloadFile(filename, content, mime = "text/plain;charset=utf-8") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Theme & Header Status ----------
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const sun = document.getElementById("theme-icon-sun");
    const moon = document.getElementById("theme-icon-moon");
    if (theme === "dark") {
      sun.classList.remove("hidden");
      moon.classList.add("hidden");
    } else {
      sun.classList.add("hidden");
      moon.classList.remove("hidden");
    }
  }

  function refreshHeaderChrome() {
    const streak = store.getStreakDays();
    streakCountEl.textContent = `${streak} 天`;
    const dueCount = store.getDueReviews().length;
    if (dueCount > 0) {
      reviewBadgeEl.textContent = String(dueCount);
      reviewBadgeEl.classList.remove("hidden");
    } else {
      reviewBadgeEl.classList.add("hidden");
    }

    document.querySelectorAll(".nav-btn").forEach((btn) => {
      const target = btn.dataset.view;
      const isActive =
        currentRoute.view === target ||
        (currentRoute.view === "lesson" && target === "today");
      btn.classList.toggle("active", isActive);
    });
  }

  // ---------- Router ----------
  function parseHash() {
    // Support ?day=N query param (useful for email/webhook deep links)
    const params = new URLSearchParams(window.location.search);
    const qDay = Number(params.get("day"));
    if (!window.location.hash && qDay >= 1) {
      return { view: "lesson", day: qDay };
    }
    const raw = (window.location.hash || "#today").replace(/^#/, "");
    if (raw.startsWith("lesson/")) {
      const d = Number(raw.split("/")[1]);
      if (d >= 1) return { view: "lesson", day: d };
    }
    if (["today", "roadmap", "review", "notes"].includes(raw)) {
      return { view: raw, day: null };
    }
    return { view: "today", day: null };
  }

  function navigate(hash) {
    if (window.location.hash === hash) {
      renderCurrentRoute();
    } else {
      window.location.hash = hash;
    }
  }

  function renderCurrentRoute() {
    currentRoute = parseHash();
    refreshHeaderChrome();
    progressTrack.classList.toggle("visible", currentRoute.view === "lesson");
    progressBar.style.width = "0%";
    window.scrollTo({ top: 0, behavior: "instant" });

    if (currentRoute.view === "today") renderTodayView();
    else if (currentRoute.view === "roadmap") renderRoadmapView();
    else if (currentRoute.view === "review") renderReviewView();
    else if (currentRoute.view === "notes") renderNotesView();
    else if (currentRoute.view === "lesson") renderLessonView(currentRoute.day);
  }

  // ---------- VIEW 1: TODAY DASHBOARD ----------
  function renderTodayView() {
    const st = store.getState();
    const todayDay = store.getTodayAvailableDay();
    const scheduledDay = store.getScheduledTodayDay();
    const todayLesson = LM.lessonsByDay[todayDay];
    const publishedDays = store.getPublishedDays();
    const masteredCount = Object.keys(st.masteredDays).length;
    const dueReviews = store.getDueReviews();
    const heatmap = store.getRecent28DaysHeatmap();
    const pct60 = Math.round((masteredCount / LM.curriculum.totalDays) * 100);
    const pctPub = Math.round((masteredCount / publishedDays.length) * 100);
    const isMasteredToday = store.isDayMastered(todayDay);

    mainEl.innerHTML = `
      <div class="today-grid">
        <section class="hero-lesson-card">
          <div class="eyebrow-row">
            <span class="tag tag-accent">📅 今日推送 · DAY ${String(todayDay).padStart(2, "0")}</span>
            <span class="tag tag-muted">${escapeHtml(todayLesson.phaseName)}</span>
            <span class="tag tag-user">⏱ 约 ${todayLesson.readMinutes} 分钟</span>
            ${isMasteredToday ? `<span class="tag tag-ok">✓ 今日已掌握</span>` : ""}
          </div>
          <h1 class="hero-title">${escapeHtml(todayLesson.title)}</h1>
          <p class="hero-subtitle">${escapeHtml(todayLesson.subtitle)}</p>

          <div class="hero-outcomes">
            <h4>学完本课你将真正掌握</h4>
            <ul>
              ${todayLesson.keyTakeaways.map((k) => `<li>${formatInline(k)}</li>`).join("")}
            </ul>
          </div>

          <div class="hero-actions">
            <button class="btn btn-primary" data-open-day="${todayDay}">
              ${isMasteredToday ? "重温今日文章 →" : "开始今日深度精读 →"}
            </button>
            <button class="btn btn-secondary" id="btn-go-roadmap">查看 60 天专家路线图</button>
            <button class="btn btn-ghost" id="btn-toggle-preview-quick">
              ${st.freePreviewMode ? "🔓 自由预习已开启" : "🔒 严格每日一课模式"}
            </button>
          </div>
        </section>

        <aside class="side-stack">
          <div class="card stat-card">
            <h3>
              <span>专家成长仪表盘</span>
              <span class="tag tag-accent">计划第 ${scheduledDay} 天</span>
            </h3>
            <div class="kpi-grid">
              <div class="kpi-box">
                <div class="kpi-value">${masteredCount}/${publishedDays.length}</div>
                <div class="kpi-label">已掌握 / 已上线</div>
              </div>
              <div class="kpi-box">
                <div class="kpi-value">${store.getStreakDays()}</div>
                <div class="kpi-label">连续打卡天数</div>
              </div>
              <div class="kpi-box">
                <div class="kpi-value">${dueReviews.length}</div>
                <div class="kpi-label">今日待复习</div>
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:var(--text-muted);margin-bottom:6px">
              <span>首批深度课进度（${pctPub}%）</span>
              <span>60天全景（${pct60}%）</span>
            </div>
            <div class="progress-bar-wrap">
              <div class="progress-bar-fill" style="width:${pctPub}%"></div>
            </div>
            ${dueReviews.length > 0 ? `
              <div style="margin-top:14px">
                <button class="btn btn-sm btn-secondary" style="width:100%" id="btn-quick-review">
                  🧠 去完成今日 ${dueReviews.length} 项艾宾浩斯复习 →
                </button>
              </div>` : ""}
          </div>

          <div class="card stat-card">
            <h3>
              <span>近 28 天学习热力图</span>
              <small style="font-size:0.75rem;color:var(--text-muted)">每日精进</small>
            </h3>
            <div class="heatmap-grid">
              ${heatmap.map((c) => `
                <div class="heat-cell level-${c.level} ${c.isToday ? "today" : ""}"
                     title="${c.date}：${c.count > 0 ? `活跃度 ${c.count}` : "暂无记录"}"></div>
              `).join("")}
            </div>
          </div>

          <div class="card stat-card">
            <h3><span>📬 每日自动推送（零大模型）</span></h3>
            <p style="margin:0 0 12px;font-size:0.84rem;color:var(--text-secondary)">
              内置 GitHub Actions 定时推送脚本（邮件 / 飞书 / 钉钉 / 企业微信）及系统日历订阅，每天准时把当天的原理文章送到你面前。
            </p>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-sm btn-secondary" id="btn-download-ics">📅 导出每日日历提醒 (.ics)</button>
              <button class="btn btn-sm btn-ghost" id="btn-open-push-guide">配置推送 →</button>
            </div>
          </div>
        </aside>
      </div>

      <div class="section-header">
        <h2>📚 首批上线深度课程（Day 1 – Day ${publishedDays.length}）</h2>
        <span style="font-size:0.85rem;color:var(--text-muted)">
          ${st.freePreviewMode
            ? "当前处于自由预习模式，全部已上线课程可随时阅读"
            : `按每日一课节奏已解锁至 Day ${scheduledDay}（可在右上角设置切换自由预习）`}
        </span>
      </div>

      <div class="lesson-cards-grid">
        ${publishedDays.map((day) => {
          const l = LM.lessonsByDay[day];
          const unlocked = store.isDayUnlocked(day);
          const mastered = store.isDayMastered(day);
          const unlockDate = store.addDaysStr(st.startDate, day - 1);
          return `
            <article class="card lesson-card ${unlocked ? "" : "locked"}" ${unlocked ? `data-open-day="${day}"` : ""}>
              <div class="lesson-card-top">
                <span class="tag ${day === todayDay ? "tag-accent" : "tag-muted"}">DAY ${String(day).padStart(2, "0")}</span>
                ${mastered
                  ? `<span class="tag tag-ok">✓ 已掌握</span>`
                  : unlocked
                    ? `<span class="tag tag-user">${escapeHtml(l.difficulty)}</span>`
                    : `<span class="tag tag-warm">🔒 ${unlockDate} 解锁</span>`}
              </div>
              <h3>${escapeHtml(l.title)}</h3>
              <p>${escapeHtml(l.subtitle)}</p>
              <div class="lesson-card-footer">
                <span>⏱ ${l.readMinutes} 分钟 · 含交互实验</span>
                <span>${unlocked ? "阅读 →" : "待解锁"}</span>
              </div>
            </article>`;
        }).join("")}
      </div>
    `;

    mainEl.querySelectorAll("[data-open-day]").forEach((el) => {
      el.onclick = () => navigate(`#lesson/${el.dataset.openDay}`);
    });
    document.getElementById("btn-go-roadmap").onclick = () => navigate("#roadmap");
    document.getElementById("btn-toggle-preview-quick").onclick = () => {
      const next = !store.getState().freePreviewMode;
      store.setSettings({ freePreviewMode: next });
      showToast(next ? "已开启自由预习模式：可提前阅读所有已上线课程" : "已切回严格每日一课解锁模式");
      renderTodayView();
    };
    const quickRev = document.getElementById("btn-quick-review");
    if (quickRev) quickRev.onclick = () => navigate("#review");
    document.getElementById("btn-download-ics").onclick = () => {
      const ics = store.generateICSReminder();
      downloadFile("linux-mastery-daily.ics", ics, "text/calendar;charset=utf-8");
      showToast("已生成 60 天每日日历提醒文件，双击即可导入系统日历！");
    };
    document.getElementById("btn-open-push-guide").onclick = openSettingsModal;
  }

  // ---------- VIEW 2: 60-DAY ROADMAP ----------
  function renderRoadmapView() {
    const cur = LM.curriculum;
    const st = store.getState();
    const todayDay = store.getTodayAvailableDay();
    const masteredTotal = Object.keys(st.masteredDays).length;

    const phases = activePhaseFilter === "all"
      ? cur.phases
      : cur.phases.filter((p) => p.id === activePhaseFilter);

    mainEl.innerHTML = `
      <div class="card roadmap-banner">
        <div>
          <span class="tag tag-accent">60 天 Linux 内核与系统专家成长全景</span>
          <h1 style="margin:8px 0 6px;font-size:1.55rem">从按下电源到 eBPF 与云原生容器底层</h1>
          <p style="margin:0;color:var(--text-secondary);font-size:0.93rem">
            6 大内核子系统递进编排：Day 1–10 深度图文课与交互模拟器已上线；Day 11–60 按相同标准模板持续扩充。
          </p>
        </div>
        <div style="text-align:right">
          <div style="font-size:1.6rem;font-weight:700;font-family:var(--font-mono);color:var(--accent)">${masteredTotal} / ${cur.totalDays}</div>
          <div style="font-size:0.8rem;color:var(--text-muted)">总掌握进度</div>
        </div>
      </div>

      <div class="roadmap-filters">
        <button class="filter-chip ${activePhaseFilter === "all" ? "active" : ""}" data-phase="all">全部 60 天</button>
        ${cur.phases.map((p) => `
          <button class="filter-chip ${activePhaseFilter === p.id ? "active" : ""}" data-phase="${p.id}">
            阶段 ${p.number} · ${escapeHtml(p.range)}
          </button>
        `).join("")}
      </div>

      ${phases.map((phase) => {
        const phaseDays = cur.days.filter((d) => d.phaseId === phase.id);
        const phaseMastered = phaseDays.filter((d) => store.isDayMastered(d.day)).length;
        const pct = Math.round((phaseMastered / phaseDays.length) * 100);

        return `
          <section class="card phase-block">
            <div class="phase-head">
              <div>
                <span class="tag tag-muted">${escapeHtml(phase.range)}</span>
                <h3 style="margin-top:6px">${escapeHtml(phase.name)}</h3>
                <p>${escapeHtml(phase.subtitle)}</p>
              </div>
              <div style="min-width:170px">
                <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:var(--text-muted);margin-bottom:5px">
                  <span>阶段掌握</span>
                  <span>${phaseMastered}/${phaseDays.length} (${pct}%)</span>
                </div>
                <div class="progress-bar-wrap">
                  <div class="progress-bar-fill" style="width:${pct}%"></div>
                </div>
              </div>
            </div>

            <div class="roadmap-list">
              ${phaseDays.map((item) => {
                const published = store.isDayPublished(item.day);
                const unlocked = store.isDayUnlocked(item.day);
                const mastered = store.isDayMastered(item.day);
                const isToday = item.day === todayDay;
                const unlockDate = store.addDaysStr(st.startDate, item.day - 1);

                let statusBadge = `<span class="tag tag-muted">规划待扩充</span>`;
                if (mastered) statusBadge = `<span class="tag tag-ok">✓ 已掌握</span>`;
                else if (unlocked) statusBadge = `<span class="tag tag-accent">${isToday ? "今日一课" : "已解锁可学"}</span>`;
                else if (published) statusBadge = `<span class="tag tag-warm">🔒 ${unlockDate}</span>`;

                return `
                  <div class="roadmap-item ${unlocked ? "clickable" : ""} ${mastered ? "mastered" : ""} ${isToday ? "today-item" : ""}"
                       ${unlocked ? `data-open-day="${item.day}"` : published ? `data-locked-day="${item.day}"` : ""}>
                    <div class="roadmap-day-num">
                      <span>D${String(item.day).padStart(2, "0")}</span>
                    </div>
                    <div class="roadmap-item-info">
                      <h4>${escapeHtml(item.title)}</h4>
                      <p>${escapeHtml(item.summary)}</p>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                        ${statusBadge}
                        <span style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(item.difficulty)} · ${item.readMinutes}m</span>
                      </div>
                    </div>
                  </div>`;
              }).join("")}
            </div>
          </section>`;
      }).join("")}
    `;

    mainEl.querySelectorAll("[data-phase]").forEach((btn) => {
      btn.onclick = () => {
        activePhaseFilter = btn.dataset.phase;
        renderRoadmapView();
      };
    });
    mainEl.querySelectorAll("[data-open-day]").forEach((el) => {
      el.onclick = () => navigate(`#lesson/${el.dataset.openDay}`);
    });
    mainEl.querySelectorAll("[data-locked-day]").forEach((el) => {
      el.onclick = () => showToast("该课按每日节奏尚未解锁；如需提前阅读，可在右上角设置开启「自由预习模式」");
    });
  }

  // ---------- VIEW 3: LESSON READER ----------
  function renderBlock(block) {
    if (block.type === "p") {
      return `<p>${formatInline(block.text)}</p>`;
    }
    if (block.type === "callout") {
      return `
        <div class="callout ${escapeHtml(block.variant || "info")}">
          <div class="callout-title">${escapeHtml(block.title)}</div>
          <p>${formatInline(block.text)}</p>
        </div>`;
    }
    if (block.type === "list") {
      const tag = block.ordered ? "ol" : "ul";
      return `<${tag}>${block.items.map((it) => `<li>${formatInline(it)}</li>`).join("")}</${tag}>`;
    }
    if (block.type === "diagram") {
      return LM.renderDiagram(block.id, block.caption);
    }
    if (block.type === "table") {
      return `
        <div class="spec-table-wrap">
          <table class="spec-table">
            <thead><tr>${block.headers.map((h) => `<th>${formatInline(h)}</th>`).join("")}</tr></thead>
            <tbody>
              ${block.rows.map((row) => `<tr>${row.map((cell) => `<td>${formatInline(cell)}</td>`).join("")}</tr>`).join("")}
            </tbody>
          </table>
        </div>`;
    }
    if (block.type === "code") {
      const codeId = "code-" + Math.random().toString(36).slice(2, 9);
      return `
        <div class="code-block">
          <div class="code-block-head">
            <span>${escapeHtml(block.title || block.lang || "code")}</span>
            <button class="copy-btn" data-copy-target="${codeId}">复制代码</button>
          </div>
          <pre><code id="${codeId}">${escapeHtml(block.code)}</code></pre>
        </div>`;
    }
    if (block.type === "simulator") {
      return `<div class="sim-mount" data-sim-id="${escapeHtml(block.id)}"></div>`;
    }
    return "";
  }

  function renderLessonView(day) {
    const lesson = LM.lessonsByDay[day];
    if (!lesson) {
      mainEl.innerHTML = `
        <div class="card" style="padding:36px;text-align:center">
          <h2>Day ${day} 课程正在规划扩充中</h2>
          <p style="color:var(--text-secondary)">你可以按照 <code>docs/LESSON-TEMPLATE.md</code> 随时继续扩充这一课，或先学习已上线的 Day 1 – Day ${store.getMaxPublishedDay()}。</p>
          <button class="btn btn-primary" onclick="location.hash='#roadmap'">返回 60 天路线图</button>
        </div>`;
      return;
    }

    if (!store.isDayUnlocked(day)) {
      const unlockDate = store.addDaysStr(store.getState().startDate, day - 1);
      mainEl.innerHTML = `
        <div class="card" style="padding:36px;text-align:center;max-width:620px;margin:20px auto">
          <span class="tag tag-warm">🔒 每日节奏保护</span>
          <h2 style="margin:12px 0 8px">Day ${day}：《${escapeHtml(lesson.title)}》</h2>
          <p style="color:var(--text-secondary)">按你设置的每日一课计划，本课将于 <strong>${unlockDate}</strong> 自动解锁。消化透今天的原理，比走马观花刷 10 篇更有价值！</p>
          <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:20px">
            <button class="btn btn-primary" onclick="location.hash='#today'">回到今日一课</button>
            <button class="btn btn-secondary" id="btn-unlock-now">开启自由预习模式并阅读</button>
          </div>
        </div>`;
      document.getElementById("btn-unlock-now").onclick = () => {
        store.setSettings({ freePreviewMode: true });
        renderLessonView(day);
      };
      return;
    }

    store.recordActivity(1);
    refreshHeaderChrome();

    const mastered = store.isDayMastered(day);
    const savedAnswers = store.getQuizAnswers(day);
    const savedNote = store.getNote(day);
    const prevDay = day > 1 && store.isDayUnlocked(day - 1) ? day - 1 : null;
    const nextDay = store.isDayUnlocked(day + 1) ? day + 1 : null;

    const tocItems = [
      ...lesson.sections.map((s) => ({ id: `sec-${s.id}`, label: s.title })),
      { id: "sec-lab", label: "05 · 动手验证实验" },
      { id: "sec-pitfalls", label: "06 · 常见误区与辟谣" },
      { id: "sec-quiz", label: "07 · 掌握度深度自测" },
      { id: "sec-notes", label: "08 · 我的学习笔记" }
    ];

    mainEl.innerHTML = `
      <div class="reader-layout">
        <aside class="reader-sidebar">
          <div class="card toc-card">
            <h4>本课目录</h4>
            <ul class="toc-list">
              ${tocItems.map((t, i) => `
                <li><a class="toc-link ${i === 0 ? "active" : ""}" href="#${t.id}" data-scroll-to="${t.id}">${escapeHtml(t.label)}</a></li>
              `).join("")}
            </ul>
          </div>

          <div class="card toc-card">
            <h4>课程状态</h4>
            <div style="margin-bottom:10px">
              ${mastered
                ? `<span class="tag tag-ok">✓ 已掌握 · 已入复习队列</span>`
                : `<span class="tag tag-warm">📖 学习中 · 完成自测打卡</span>`}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px">
              <button class="btn btn-sm btn-ghost" onclick="location.hash='#today'">← 返回今日一课</button>
              <button class="btn btn-sm btn-ghost" onclick="location.hash='#roadmap'">查看全景路线图</button>
            </div>
          </div>
        </aside>

        <article class="article-shell">
          <div class="article-topbar">
            <div class="eyebrow-row" style="margin:0">
              <span class="tag tag-accent">DAY ${String(lesson.day).padStart(2, "0")}</span>
              <span class="tag tag-muted">${escapeHtml(lesson.phaseName)}</span>
              <span class="tag tag-user">${escapeHtml(lesson.difficulty)} · 约 ${lesson.readMinutes} 分钟</span>
            </div>
          </div>

          <header class="article-header">
            <h1>${escapeHtml(lesson.title)}</h1>
            <p class="article-lead">${escapeHtml(lesson.subtitle)}</p>
            <div class="eyebrow-row" style="margin:0">
              ${lesson.tags.map((t) => `<span class="tag tag-muted">#${escapeHtml(t)}</span>`).join("")}
            </div>
          </header>

          <div class="hero-outcomes" style="margin-bottom:32px">
            <h4>🎯 核心收获清单（读完请对照自检）</h4>
            <ul>
              ${lesson.keyTakeaways.map((k) => `<li>${formatInline(k)}</li>`).join("")}
            </ul>
          </div>

          ${lesson.sections.map((sec) => `
            <section class="article-section" id="sec-${escapeHtml(sec.id)}">
              <div class="section-kicker">${escapeHtml(sec.kicker)}</div>
              <h2>${escapeHtml(sec.title)}</h2>
              ${sec.blocks.map(renderBlock).join("")}
            </section>
          `).join("")}

          <!-- Section: Hands-On Lab -->
          <section class="article-section" id="sec-lab">
            <div class="section-kicker">05 · WSL / Linux 动手验证实验</div>
            <h2>${escapeHtml(lesson.lab.title)}</h2>
            <p>${formatInline(lesson.lab.intro)}</p>
            ${lesson.lab.steps.map((st, idx) => {
              const cid = `lab-cmd-${day}-${idx}`;
              return `
                <div style="margin-bottom:18px">
                  <h3>${escapeHtml(st.title)}</h3>
                  <div class="code-block">
                    <div class="code-block-head">
                      <span>bash · 安全只读观测命令</span>
                      <button class="copy-btn" data-copy-target="${cid}">复制命令</button>
                    </div>
                    <pre><code id="${cid}">${escapeHtml(st.command)}</code></pre>
                  </div>
                  <p style="font-size:0.92rem;color:var(--text-secondary)">${formatInline(st.explain)}</p>
                </div>`;
            }).join("")}
          </section>

          <!-- Section: Pitfalls -->
          <section class="article-section" id="sec-pitfalls">
            <div class="section-kicker">06 · 职场高频误区与真相</div>
            <h2>避开这些“似是而非”的经典陷阱</h2>
            ${lesson.pitfalls.map((p) => `
              <div class="callout pitfall">
                <div class="callout-title">❌ ${formatInline(p.myth)}</div>
                <p>✅ ${formatInline(p.truth)}</p>
              </div>
            `).join("")}
          </section>

          <!-- Section: Mastery Quiz -->
          <section class="article-section" id="sec-quiz">
            <div class="section-kicker">07 · 掌握度深度自测（检验真懂而非假懂）</div>
            <h2>完成以下 ${lesson.quiz.length} 道情景题，检验本课掌握度</h2>
            <div id="quiz-host">
              ${lesson.quiz.map((q, qi) => {
                const chosen = savedAnswers[qi];
                const answered = chosen !== undefined;
                return `
                  <div class="quiz-card" data-qi="${qi}">
                    <p class="quiz-q">${qi + 1}. ${formatInline(q.question)}</p>
                    <div class="quiz-options">
                      ${q.options.map((opt, oi) => {
                        let cls = "";
                        if (answered) {
                          if (oi === q.answer) cls = "correct";
                          else if (oi === chosen) cls = "wrong";
                        }
                        return `<button class="quiz-opt ${cls}" data-qi="${qi}" data-oi="${oi}">
                          ${String.fromCharCode(65 + oi)}. ${formatInline(opt)}
                        </button>`;
                      }).join("")}
                    </div>
                    ${answered ? `
                      <div class="quiz-explain">
                        <strong>${chosen === q.answer ? "✅ 回答正确！" : "❌ 再深入想一下："}</strong>
                        ${formatInline(q.explanation)}
                      </div>` : ""}
                  </div>`;
              }).join("")}
            </div>

            <div class="mastery-bar" id="mastery-bar">
              <div>
                <strong id="quiz-score-summary"></strong>
                <div style="font-size:0.84rem;color:var(--text-secondary);margin-top:3px">
                  标记“已掌握”后，本课核心闪卡会自动按 <strong>+1 / +3 / +7 / +15 / +30 天</strong> 艾宾浩斯曲线推送复习！
                </div>
              </div>
              <button class="btn btn-primary" id="btn-mark-mastered">
                ${mastered ? "✓ 已掌握（更新掌握状态）" : "🎯 标记本课已掌握 & 加入复习曲线"}
              </button>
            </div>
          </section>

          <!-- Section: Personal Notes -->
          <section class="article-section" id="sec-notes">
            <div class="section-kicker">08 · 我的本地学习笔记</div>
            <h2>用自己的话复述一遍，才是真正的掌握（费曼学习法）</h2>
            <div class="notes-panel">
              <textarea id="lesson-note-input" class="notes-textarea" placeholder="记下你的思考、WSL 实验输出截图结论、或者工作中的对应场景...（保存在浏览器本地，支持 JSON/Markdown 导出）">${escapeHtml(savedNote)}</textarea>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:10px;flex-wrap:wrap">
                <small id="note-saved-hint" style="color:var(--text-muted)">${savedNote ? "已存在本地笔记" : "写下笔记后点击保存"}</small>
                <button class="btn btn-sm btn-secondary" id="btn-save-note">💾 保存本课笔记</button>
              </div>
            </div>
          </section>

          <!-- Prev / Next Footer -->
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:20px;border-top:1px solid var(--border)">
            ${prevDay
              ? `<button class="btn btn-secondary" data-jump-day="${prevDay}">← 上一课：Day ${prevDay}</button>`
              : `<span></span>`}
            ${nextDay
              ? `<button class="btn btn-primary" data-jump-day="${nextDay}">下一课：Day ${nextDay} →</button>`
              : `<button class="btn btn-secondary" onclick="location.hash='#roadmap'">查看后续路线图 →</button>`}
          </div>
        </article>
      </div>
    `;

    // Mount interactive simulators
    mainEl.querySelectorAll(".sim-mount").forEach((el) => {
      LM.mountSimulator(el, el.dataset.simId);
    });

    // Copy buttons
    mainEl.querySelectorAll("[data-copy-target]").forEach((btn) => {
      btn.onclick = () => {
        const target = document.getElementById(btn.dataset.copyTarget);
        if (target) copyText(target.textContent, btn);
      };
    });

    // Smooth TOC anchor clicks (prevent hash router hijack!)
    mainEl.querySelectorAll("[data-scroll-to]").forEach((link) => {
      link.onclick = (e) => {
        e.preventDefault();
        const target = document.getElementById(link.dataset.scrollTo);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        mainEl.querySelectorAll(".toc-link").forEach((l) => l.classList.remove("active"));
        link.classList.add("active");
      };
    });

    // Quiz interaction
    function computeScore() {
      const ans = store.getQuizAnswers(day);
      let answered = 0;
      let correct = 0;
      lesson.quiz.forEach((q, qi) => {
        if (ans[qi] !== undefined) {
          answered++;
          if (ans[qi] === q.answer) correct++;
        }
      });
      const sumEl = document.getElementById("quiz-score-summary");
      if (sumEl) {
        sumEl.textContent =
          answered === 0
            ? `尚未答题（共 ${lesson.quiz.length} 题）`
            : `自测进度：已答 ${answered}/${lesson.quiz.length} 题，答对 ${correct} 题`;
      }
      return { answered, correct, total: lesson.quiz.length };
    }
    computeScore();

    mainEl.querySelectorAll(".quiz-opt").forEach((btn) => {
      btn.onclick = () => {
        const qi = Number(btn.dataset.qi);
        const oi = Number(btn.dataset.oi);
        store.saveQuizAnswer(day, qi, oi);
        const q = lesson.quiz[qi];
        const card = mainEl.querySelector(`.quiz-card[data-qi="${qi}"]`);
        card.querySelectorAll(".quiz-opt").forEach((b) => {
          const bOi = Number(b.dataset.oi);
          b.classList.remove("correct", "wrong", "selected");
          if (bOi === q.answer) b.classList.add("correct");
          else if (bOi === oi) b.classList.add("wrong");
        });
        let exp = card.querySelector(".quiz-explain");
        if (!exp) {
          exp = document.createElement("div");
          exp.className = "quiz-explain";
          card.appendChild(exp);
        }
        exp.innerHTML = `<strong>${oi === q.answer ? "✅ 回答正确！" : "❌ 再深入想一下："}</strong> ${formatInline(q.explanation)}`;
        computeScore();
      };
    });

    document.getElementById("btn-mark-mastered").onclick = () => {
      const sc = computeScore();
      store.markMastered(day, sc.correct, sc.total);
      refreshHeaderChrome();
      showToast(`🎉 恭喜掌握 Day ${day}！已自动安排 +1/+3/+7/+15/+30 天艾宾浩斯复习`);
      document.getElementById("btn-mark-mastered").textContent = "✓ 已掌握（已加入复习队列）";
    };

    // Notes save
    const noteInput = document.getElementById("lesson-note-input");
    const noteHint = document.getElementById("note-saved-hint");
    document.getElementById("btn-save-note").onclick = () => {
      store.saveNote(day, noteInput.value);
      noteHint.textContent = `已保存于 ${new Date().toLocaleTimeString("zh-CN", { hour12: false })}`;
      refreshHeaderChrome();
      showToast("学习笔记已保存到本地");
    };

    mainEl.querySelectorAll("[data-jump-day]").forEach((b) => {
      b.onclick = () => navigate(`#lesson/${b.dataset.jumpDay}`);
    });
  }

  // ---------- VIEW 4: EBBINGHAUS REVIEW CENTER ----------
  function renderReviewView() {
    const due = store.getDueReviews();
    const upcoming = store.getUpcomingReviews();
    const masteredDays = Object.keys(store.getState().masteredDays)
      .map(Number)
      .filter((d) => store.isDayPublished(d))
      .sort((a, b) => a - b);

    mainEl.innerHTML = `
      <div class="card roadmap-banner">
        <div>
          <span class="tag tag-warm">🧠 艾宾浩斯抗遗忘复习系统</span>
          <h1 style="margin:8px 0 6px;font-size:1.5rem">把短期记忆锻造成终身 Linux 专家直觉</h1>
          <p style="margin:0;color:var(--text-secondary);font-size:0.92rem">
            每掌握一课，系统自动按 <strong>+1天 → +3天 → +7天 → +15天 → +30天</strong> 推送主动回忆闪卡。先闭眼在脑中推演原理，再核对解析！
          </p>
        </div>
        <div style="text-align:right">
          <div style="font-size:1.6rem;font-weight:700;font-family:var(--font-mono);color:var(--accent-warm)">${due.length}</div>
          <div style="font-size:0.8rem;color:var(--text-muted)">今日到期复习</div>
        </div>
      </div>

      ${due.length > 0 ? `
        <div class="section-header"><h2>🔥 今日到期复习任务</h2></div>
        ${due.map((item) => renderReviewCard(item.day, `第 ${item.stage + 1} 轮复习（间隔 +${item.intervalDays} 天）`, true)).join("")}
      ` : `
        <div class="card" style="padding:28px;text-align:center;margin-bottom:24px">
          <h3 style="margin:0 0 8px">🎉 今日暂无到期复习任务</h3>
          <p style="margin:0;color:var(--text-secondary);font-size:0.92rem">
            ${masteredDays.length === 0
              ? "去「今日一课」学完 Day 1 并点击“标记本课已掌握”，明天这里就会自动亮起第一轮艾宾浩斯复习提醒！"
              : "你已经跟上了所有复习计划！下方依然可以随时抽查已上线课程的核心原理闪卡。"}
          </p>
        </div>
      `}

      ${upcoming.length > 0 ? `
        <div class="section-header"><h2>📆 即将到来的复习计划</h2></div>
        <div class="lesson-cards-grid" style="margin-bottom:28px">
          ${upcoming.map((u) => {
            const l = LM.lessonsByDay[u.day];
            return `
              <div class="card" style="padding:16px">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                  <span class="tag tag-muted">DAY ${String(u.day).padStart(2, "0")}</span>
                  <span class="tag tag-accent">${u.inDays} 天后 (${u.nextReviewDate})</span>
                </div>
                <div style="font-weight:600;font-size:0.93rem">${escapeHtml(l.title)}</div>
                <div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px">第 ${u.stage + 1}/5 轮 · +${u.intervalDays}天间隔</div>
              </div>`;
          }).join("")}
        </div>
      ` : ""}

      <div class="section-header">
        <h2>⚡ 核心考点主动回忆闪卡（随时抽查训练）</h2>
        <span style="font-size:0.84rem;color:var(--text-muted)">先自己口述答案，再点击翻开核对</span>
      </div>
      <div id="practice-cards">
        ${store.getPublishedDays().filter((d) => store.isDayUnlocked(d)).map((d) => renderReviewCard(d, `Day ${d} 自由抽查`, false)).join("")}
      </div>
    `;

    // Bind reveal & grade buttons
    mainEl.querySelectorAll("[data-reveal-card]").forEach((btn) => {
      btn.onclick = () => {
        const box = document.getElementById(btn.dataset.revealCard);
        if (box) box.classList.toggle("hidden");
      };
    });
    mainEl.querySelectorAll("[data-grade-day]").forEach((btn) => {
      btn.onclick = () => {
        const d = Number(btn.dataset.gradeDay);
        const ok = btn.dataset.ok === "1";
        store.completeReview(d, ok);
        refreshHeaderChrome();
        showToast(ok ? `✅ Day ${d} 已晋级下一艾宾浩斯复习间隔！` : `🔁 已重置 Day ${d} 为明天再次复习`);
        renderReviewView();
      };
    });
    mainEl.querySelectorAll("[data-open-day]").forEach((btn) => {
      btn.onclick = () => navigate(`#lesson/${btn.dataset.openDay}`);
    });
  }

  function renderReviewCard(day, badgeText, isScheduledDue) {
    const l = LM.lessonsByDay[day];
    if (!l || !l.flashcards || !l.flashcards.length) return "";
    return `
      <div class="flashcard">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px">
          <div style="display:flex;gap:8px;align-items:center">
            <span class="tag tag-accent">DAY ${String(day).padStart(2, "0")}</span>
            <span class="tag ${isScheduledDue ? "tag-warm" : "tag-muted"}">${escapeHtml(badgeText)}</span>
          </div>
          <button class="btn btn-sm btn-ghost" data-open-day="${day}">回看原文 →</button>
        </div>
        <h3 style="margin:0 0 14px;font-size:1.05rem">${escapeHtml(l.title)}</h3>
        ${l.flashcards.map((fc, idx) => {
          const aid = `fc-ans-${isScheduledDue ? "due" : "free"}-${day}-${idx}`;
          return `
            <div style="padding:14px;border-radius:10px;background:var(--bg);border:1px solid var(--border);margin-bottom:10px">
              <div style="font-weight:600;margin-bottom:8px">Q${idx + 1}: ${formatInline(fc.q)}</div>
              <button class="btn btn-sm btn-secondary" data-reveal-card="${aid}">👁️ 显示 / 隐藏原理解析</button>
              <div id="${aid}" class="flashcard-answer hidden">${formatInline(fc.a)}</div>
            </div>`;
        }).join("")}
        ${isScheduledDue ? `
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;padding-top:14px;border-top:1px solid var(--border)">
            <button class="btn btn-primary btn-sm" data-grade-day="${day}" data-ok="1">✅ 完全记牢（进入下一复习间隔）</button>
            <button class="btn btn-ghost btn-sm" data-grade-day="${day}" data-ok="0">🔁 有点模糊（明天再复习）</button>
          </div>` : ""}
      </div>`;
  }

  // ---------- VIEW 5: MY NOTES ----------
  function renderNotesView() {
    const notesObj = store.getState().notes;
    const days = Object.keys(notesObj).map(Number).sort((a, b) => a - b);

    mainEl.innerHTML = `
      <div class="card roadmap-banner">
        <div>
          <span class="tag tag-user">📝 我的 Linux 内核精进笔记</span>
          <h1 style="margin:8px 0 6px;font-size:1.5rem">沉淀你自己的系统知识库</h1>
          <p style="margin:0;color:var(--text-secondary);font-size:0.92rem">
            所有笔记保存在本地浏览器，可随时一键导出为整份 Markdown 文档归档到你的 Obsidian / Git 仓库。
          </p>
        </div>
        <div>
          <button class="btn btn-primary" id="btn-export-md" ${days.length === 0 ? "disabled" : ""}>⬇️ 导出全部笔记 (.md)</button>
        </div>
      </div>

      ${days.length === 0 ? `
        <div class="card" style="padding:36px;text-align:center">
          <h3 style="margin:0 0 8px">还没有写下任何笔记</h3>
          <p style="color:var(--text-secondary)">在每篇文章底部的「08 · 我的本地学习笔记」区域记录你的理解，这里就会自动汇总成你的个人 Linux 内核手册。</p>
          <button class="btn btn-secondary" onclick="location.hash='#today'">去学习今日一课</button>
        </div>
      ` : days.map((d) => {
        const l = LM.lessonsByDay[d];
        const entry = notesObj[d];
        return `
          <article class="card" style="padding:22px;margin-bottom:16px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
              <div>
                <span class="tag tag-accent">DAY ${String(d).padStart(2, "0")}</span>
                <strong style="margin-left:8px">${escapeHtml(l ? l.title : `Day ${d}`)}</strong>
              </div>
              <div style="display:flex;gap:8px;align-items:center">
                <small style="color:var(--text-muted)">更新于 ${escapeHtml(entry.updatedAt || "")}</small>
                <button class="btn btn-sm btn-secondary" data-open-day="${d}">打开课程</button>
              </div>
            </div>
            <div style="white-space:pre-wrap;font-size:0.93rem;line-height:1.75;background:var(--bg);padding:14px;border-radius:8px;border:1px solid var(--border)">${escapeHtml(entry.content)}</div>
          </article>`;
      }).join("")}
    `;

    const expBtn = document.getElementById("btn-export-md");
    if (expBtn && days.length > 0) {
      expBtn.onclick = () => {
        const md = [
          "# 我的 Linux 内核精进笔记",
          `> 导出时间：${new Date().toLocaleString("zh-CN", { hour12: false })}`,
          ""
        ];
        days.forEach((d) => {
          const l = LM.lessonsByDay[d];
          md.push(`## Day ${String(d).padStart(2, "0")}：${l ? l.title : ""}`);
          md.push(notesObj[d].content);
          md.push("");
        });
        downloadFile(`linux-mastery-notes-${store.todayStr()}.md`, md.join("\n"), "text/markdown;charset=utf-8");
        showToast("已导出全部笔记为 Markdown 文件！");
      };
    }

    mainEl.querySelectorAll("[data-open-day]").forEach((b) => {
      b.onclick = () => navigate(`#lesson/${b.dataset.openDay}`);
    });
  }

  // ---------- SETTINGS & DAILY PUSH MODAL ----------
  function openSettingsModal() {
    const st = store.getState();
    settingsBody.innerHTML = `
      <div class="form-group">
        <label for="inp-start-date">📅 学习计划开始日期（决定每日一课的 Day N 推算）</label>
        <input id="inp-start-date" class="form-input" type="date" value="${escapeHtml(st.startDate)}" />
        <small>例如设为今天则今天解锁 Day 1；设为 5 天前则今天解锁至 Day 6。</small>
      </div>

      <div class="toggle-row">
        <div>
          <strong style="font-size:0.9rem">自由预习模式（提前解锁全部已上线课程）</strong>
          <div style="font-size:0.8rem;color:var(--text-muted)">关闭时按日历天数每天严格解锁 1 篇；开启后可随时预习 Day 1–${store.getMaxPublishedDay()}。</div>
        </div>
        <input id="inp-free-preview" type="checkbox" ${st.freePreviewMode ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--accent)" />
      </div>

      <div class="form-group">
        <label for="inp-remind-time">⏰ 每日日历提醒时间（用于导出 .ics）</label>
        <div style="display:flex;gap:10px">
          <input id="inp-remind-time" class="form-input" type="time" value="${escapeHtml(st.dailyReminderTime || "08:30")}" style="flex:1" />
          <button class="btn btn-secondary btn-sm" id="modal-btn-ics">导出 .ics 日历</button>
        </div>
      </div>

      <div class="callout info" style="margin:0">
        <div class="callout-title">🤖 GitHub Actions 每日定时推送（零大模型、零服务器费用）</div>
        <p style="font-size:0.85rem">
          将本项目推送到 GitHub 后，只需在仓库 <code>Settings → Secrets and variables → Actions</code> 中配置以下任意一种通道，系统就会在每天 <strong>08:30（北京时间）</strong>自动推送今日课程精华与直达链接：<br>
          • <strong>Telegram 机器人（推荐）</strong>：<code>TELEGRAM_BOT_TOKEN</code> + <code>TELEGRAM_CHAT_ID</code><br>
          • <strong>个人微信直推</strong>：<code>PUSHPLUS_TOKEN</code>（PushPlus）或 <code>SERVERCHAN_SENDKEY</code>（Server酱）<br>
          • <strong>邮箱 SMTP</strong>：<code>SMTP_HOST</code> / <code>SMTP_PORT</code> / <code>SMTP_USER</code> / <code>SMTP_PASS</code> / <code>MAIL_TO</code><br>
          • <strong>飞书 / 钉钉 / 企业微信</strong>：<code>FEISHU_WEBHOOK_URL</code> / <code>DINGTALK_WEBHOOK_URL</code> / <code>WECOM_WEBHOOK_URL</code><br>
          同时支持设置变量 <code>START_DATE</code>（如 <code>2026-12-14</code>）与 <code>SITE_URL</code>，详见项目 <code>README.md</code>。
        </p>
      </div>

      <div style="border-top:1px solid var(--border);padding-top:16px">
        <strong style="font-size:0.9rem;display:block;margin-bottom:8px">💾 学习进度与笔记备份（电脑 / 手机跨端同步）</strong>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-sm btn-secondary" id="btn-export-json">导出进度备份 (.json)</button>
          <label class="btn btn-sm btn-ghost" style="cursor:pointer">
            导入进度备份 (.json)
            <input id="inp-import-json" type="file" accept=".json" class="hidden" />
          </label>
        </div>
      </div>

      <div style="display:flex;justify-content:flex-end;gap:10px;padding-top:6px">
        <button class="btn btn-ghost" id="btn-cancel-settings">取消</button>
        <button class="btn btn-primary" id="btn-save-settings">保存设置</button>
      </div>
    `;

    settingsModal.classList.remove("hidden");

    document.getElementById("btn-cancel-settings").onclick = closeSettingsModal;
    document.getElementById("btn-save-settings").onclick = () => {
      const startDate = document.getElementById("inp-start-date").value || store.todayStr();
      const freePreviewMode = document.getElementById("inp-free-preview").checked;
      const dailyReminderTime = document.getElementById("inp-remind-time").value || "08:30";
      store.setSettings({ startDate, freePreviewMode, dailyReminderTime });
      closeSettingsModal();
      showToast("学习计划设置已保存");
      renderCurrentRoute();
    };
    document.getElementById("modal-btn-ics").onclick = () => {
      const time = document.getElementById("inp-remind-time").value || "08:30";
      store.setSettings({ dailyReminderTime: time });
      downloadFile("linux-mastery-daily.ics", store.generateICSReminder(), "text/calendar;charset=utf-8");
      showToast("已导出每日提醒 .ics 文件");
    };
    document.getElementById("btn-export-json").onclick = () => {
      downloadFile(`linux-mastery-backup-${store.todayStr()}.json`, store.exportBackupJSON(), "application/json");
      showToast("已导出完整学习进度与笔记备份");
    };
    document.getElementById("inp-import-json").onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          store.importBackupJSON(String(reader.result));
          applyTheme(store.getState().theme);
          closeSettingsModal();
          renderCurrentRoute();
          showToast("✅ 备份恢复成功！");
        } catch (err) {
          showToast("❌ 导入失败：" + err.message);
        }
      };
      reader.readAsText(file);
    };
  }

  function closeSettingsModal() {
    settingsModal.classList.add("hidden");
  }

  // ---------- Global Events & Init ----------
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.onclick = () => navigate(`#${btn.dataset.view}`);
  });

  document.getElementById("btn-theme").onclick = () => {
    const next = store.getState().theme === "dark" ? "light" : "dark";
    store.setSettings({ theme: next });
    applyTheme(next);
  };

  document.getElementById("btn-settings").onclick = openSettingsModal;
  document.getElementById("btn-close-settings").onclick = closeSettingsModal;
  settingsModal.onclick = (e) => {
    if (e.target === settingsModal) closeSettingsModal();
  };

  window.addEventListener("hashchange", renderCurrentRoute);
  window.addEventListener("scroll", () => {
    if (currentRoute.view !== "lesson") return;
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    progressBar.style.width = `${pct.toFixed(1)}%`;
  });

  // Boot app
  applyTheme(store.getState().theme);
  renderCurrentRoute();
})();
