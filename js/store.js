/* ==========================================================================
   store.js — Local Persistence, Daily Unlock Engine, Ebbinghaus Scheduler,
   Activity Heatmap, JSON Backup/Restore & .ics Calendar Reminder Export
   ========================================================================== */

(function () {
  const STORAGE_KEY = "linux_mastery_state_v1";
  const REVIEW_INTERVALS = [1, 3, 7, 15, 30]; // Ebbinghaus intervals in days

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function parseDateStr(str) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function addDaysStr(dateStr, offsetDays) {
    const dt = parseDateStr(dateStr);
    dt.setDate(dt.getDate() + offsetDays);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const day = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function diffDays(fromStr, toStr) {
    const a = parseDateStr(fromStr);
    const b = parseDateStr(toStr);
    return Math.floor((b - a) / (24 * 60 * 60 * 1000));
  }

  function defaultState() {
    return {
      theme: "light",
      startDate: todayStr(),
      freePreviewMode: false, // false = strict 1/day unlock; true = preview all published lessons
      dailyReminderTime: "08:30",
      masteredDays: {},       // { [day]: { masteredAt: "YYYY-MM-DD", quizScore: 3, quizTotal: 3 } }
      reviews: {},            // { [day]: { stage: 0..5, nextReviewDate: "YYYY-MM-DD", lastReviewedAt: "YYYY-MM-DD" } }
      notes: {},              // { [day]: { content: string, updatedAt: string } }
      quizAnswers: {},        // { [day]: { [qIndex]: optIndex } }
      activityLog: {}         // { "YYYY-MM-DD": count }
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed);
    } catch (_) {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore quota or restricted storage errors
    }
  }

  function recordActivity(weight = 1) {
    const t = todayStr();
    state.activityLog[t] = (state.activityLog[t] || 0) + weight;
    saveState();
  }

  function getPublishedDays() {
    return Object.keys(window.LinuxMastery.lessonsByDay)
      .map(Number)
      .sort((a, b) => a - b);
  }

  function getMaxPublishedDay() {
    const days = getPublishedDays();
    return days.length ? days[days.length - 1] : 1;
  }

  // Returns the 1-based lesson day number corresponding to today
  function getScheduledTodayDay() {
    const elapsed = diffDays(state.startDate, todayStr());
    const dayNum = Math.max(1, elapsed + 1);
    return Math.min(dayNum, window.LinuxMastery.curriculum.totalDays);
  }

  function getTodayAvailableDay() {
    const scheduled = getScheduledTodayDay();
    const maxPub = getMaxPublishedDay();
    return Math.min(scheduled, maxPub);
  }

  function isDayPublished(day) {
    return Boolean(window.LinuxMastery.lessonsByDay[day]);
  }

  function isDayUnlocked(day) {
    if (!isDayPublished(day)) return false;
    if (state.freePreviewMode) return true;
    return day <= getScheduledTodayDay();
  }

  function isDayMastered(day) {
    return Boolean(state.masteredDays[day]);
  }

  function markMastered(day, quizScore, quizTotal) {
    const t = todayStr();
    const already = Boolean(state.masteredDays[day]);
    state.masteredDays[day] = {
      masteredAt: already ? state.masteredDays[day].masteredAt : t,
      quizScore: quizScore ?? (state.masteredDays[day]?.quizScore || 0),
      quizTotal: quizTotal ?? (state.masteredDays[day]?.quizTotal || 0)
    };
    if (!state.reviews[day]) {
      state.reviews[day] = {
        stage: 0,
        nextReviewDate: addDaysStr(t, REVIEW_INTERVALS[0]),
        lastReviewedAt: t
      };
    }
    recordActivity(2);
    saveState();
  }

  function getDueReviews() {
    const t = todayStr();
    const due = [];
    for (const [dayKey, info] of Object.entries(state.reviews)) {
      const day = Number(dayKey);
      if (!isDayPublished(day)) continue;
      if (info.stage >= REVIEW_INTERVALS.length) continue;
      if (info.nextReviewDate <= t) {
        due.push({
          day,
          stage: info.stage,
          intervalDays: REVIEW_INTERVALS[info.stage],
          nextReviewDate: info.nextReviewDate,
          overdueDays: Math.max(0, diffDays(info.nextReviewDate, t))
        });
      }
    }
    return due.sort((a, b) => a.day - b.day);
  }

  function getUpcomingReviews() {
    const t = todayStr();
    const list = [];
    for (const [dayKey, info] of Object.entries(state.reviews)) {
      const day = Number(dayKey);
      if (!isDayPublished(day)) continue;
      if (info.stage >= REVIEW_INTERVALS.length) continue;
      if (info.nextReviewDate > t) {
        list.push({
          day,
          stage: info.stage,
          intervalDays: REVIEW_INTERVALS[info.stage],
          nextReviewDate: info.nextReviewDate,
          inDays: diffDays(t, info.nextReviewDate)
        });
      }
    }
    return list.sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));
  }

  function completeReview(day, remembered) {
    const t = todayStr();
    const cur = state.reviews[day] || { stage: 0 };
    if (remembered) {
      const nextStage = cur.stage + 1;
      const nextInterval = REVIEW_INTERVALS[nextStage];
      state.reviews[day] = {
        stage: nextStage,
        nextReviewDate: nextInterval ? addDaysStr(t, nextInterval) : "COMPLETED",
        lastReviewedAt: t
      };
    } else {
      // Reset to stage 0 (+1 day) if forgotten
      state.reviews[day] = {
        stage: 0,
        nextReviewDate: addDaysStr(t, REVIEW_INTERVALS[0]),
        lastReviewedAt: t
      };
    }
    recordActivity(1);
    saveState();
  }

  function saveNote(day, content) {
    const trimmed = content.trim();
    if (!trimmed) {
      delete state.notes[day];
    } else {
      state.notes[day] = {
        content,
        updatedAt: new Date().toLocaleString("zh-CN", { hour12: false })
      };
      recordActivity(1);
    }
    saveState();
  }

  function getNote(day) {
    return state.notes[day]?.content || "";
  }

  function saveQuizAnswer(day, qIndex, optIndex) {
    if (!state.quizAnswers[day]) state.quizAnswers[day] = {};
    state.quizAnswers[day][qIndex] = optIndex;
    saveState();
  }

  function getQuizAnswers(day) {
    return state.quizAnswers[day] || {};
  }

  function getStreakDays() {
    let streak = 0;
    let cursor = todayStr();
    if (!state.activityLog[cursor]) {
      cursor = addDaysStr(cursor, -1);
    }
    while (state.activityLog[cursor]) {
      streak++;
      cursor = addDaysStr(cursor, -1);
    }
    return streak;
  }

  function getRecent28DaysHeatmap() {
    const t = todayStr();
    const cells = [];
    for (let i = 27; i >= 0; i--) {
      const dateStr = addDaysStr(t, -i);
      const count = state.activityLog[dateStr] || 0;
      cells.push({
        date: dateStr,
        count,
        level: count === 0 ? 0 : count === 1 ? 1 : 2,
        isToday: i === 0
      });
    }
    return cells;
  }

  function setSettings(partial) {
    Object.assign(state, partial);
    saveState();
  }

  function exportBackupJSON() {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: "linux-mastery",
        version: 1,
        state
      },
      null,
      2
    );
  }

  function importBackupJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || !parsed.state || typeof parsed.state !== "object") {
      throw new Error("备份文件格式不正确");
    }
    state = Object.assign(defaultState(), parsed.state);
    saveState();
  }

  // Generate a recurring daily .ics calendar reminder file
  function generateICSReminder(siteUrl) {
    const [hh, mm] = (state.dailyReminderTime || "08:30").split(":");
    const startCompact = todayStr().replace(/-/g, "");
    const dtStart = `${startCompact}T${hh.padStart(2, "0")}${mm.padStart(2, "0")}00`;
    const endMin = Number(mm) + 25;
    const endH = String(Number(hh) + Math.floor(endMin / 60)).padStart(2, "0");
    const endM = String(endMin % 60).padStart(2, "0");
    const dtEnd = `${startCompact}T${endH}${endM}00`;
    const url = siteUrl || window.location.href.split("#")[0];

    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Linux Mastery//Daily Kernel Study//CN",
      "BEGIN:VEVENT",
      `UID:linux-mastery-daily-${startCompact}@local`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      "RRULE:FREQ=DAILY;COUNT=60",
      "SUMMARY:Linux 内核精进 · 今日一课（20分钟深度原理）",
      `DESCRIPTION:打开 Linux 内核精进网站学习今日解锁的底层原理文章，完成实验与自测：${url}`,
      `URL:${url}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT5M",
      "ACTION:DISPLAY",
      "DESCRIPTION:Linux 内核精进每日学习时间到了",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
  }

  window.LinuxMastery.store = {
    REVIEW_INTERVALS,
    todayStr,
    addDaysStr,
    getState: () => state,
    setSettings,
    recordActivity,
    getPublishedDays,
    getMaxPublishedDay,
    getScheduledTodayDay,
    getTodayAvailableDay,
    isDayPublished,
    isDayUnlocked,
    isDayMastered,
    markMastered,
    getDueReviews,
    getUpcomingReviews,
    completeReview,
    saveNote,
    getNote,
    saveQuizAnswer,
    getQuizAnswers,
    getStreakDays,
    getRecent28DaysHeatmap,
    exportBackupJSON,
    importBackupJSON,
    generateICSReminder
  };
})();
