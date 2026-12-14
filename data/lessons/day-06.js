window.__LM_REGISTER_LESSON__({
  "day": 6,
  "phaseId": "phase-1",
  "phaseName": "阶段一：硬件基石、特权级与进程调度",
  "title": "CPU 调度器演进与 CFS 完全公平调度器",
  "subtitle": "一颗 8 核 CPU 上同时挂着 600 个线程，Linux 如何在“计算吞吐量”与“交互低延迟”的天然矛盾中实现近乎完美的公平分配？",
  "difficulty": "深入内核",
  "readMinutes": 22,
  "tags": ["CFS", "vruntime", "红黑树", "nice权重", "调度类", "EEVDF"],
  "keyTakeaways": [
    "Linux 采用模块化的**调度类（Scheduling Classes）**分级机制：停机类 > 限期类（Deadline）> 实时类（RT: FIFO/RR）> 公平类（CFS/EEVDF）> 空闲类（Idle）。",
    "CFS 摒弃了死板的固定时间片，发明了**虚拟运行时间 `vruntime`** —— 优先级越高（`nice` 越小），权重越大，`vruntime` 涨得越慢，因此在红黑树里总能排在更靠左的位置。",
    "为了 O(1) 选出下一个要跑的任务，CFS 额外缓存了红黑树最左节点指针 `rb_leftmost`；而从 Linux 6.6 起，CFS 已演进为更低延迟的 **EEVDF** 调度器。"
  ],
  "sections": [
    {
      "id": "intuition",
      "kicker": "01 · 零门槛直觉与心智模型",
      "title": "为什么“人人轮流跑 10 毫秒”是个糟糕的主意？",
      "blocks": [
        {
          "type": "p",
          "text": "初学操作系统时，最容易想到的调度算法是“时间片轮转（Round-Robin）”：每人发 10ms，用完排到队尾。但在真实 Linux 世界里，进程分成截然不同的两派：**CPU 密集型**（如视频转码、编译代码，给它 1 小时它能吃满 1 小时）和 **I/O 交互型**（如 SSH 终端、Web API 网关，99% 的时间在睡眠等待网络/键盘，醒来只需跑 0.2ms 就又要睡了）。"
        },
        {
          "type": "callout",
          "variant": "analogy",
          "title": "跑步机“公平计步表”模型（vruntime 的直觉）",
          "text": "CFS（Completely Fair Scheduler，完全公平调度器）的想法极其优雅：假设理想中存在一颗能同时服务 N 个人的 CPU，每人分得 `1/N` 算力。在现实单核上，内核给每个进程发一块**“虚拟工时表” `vruntime`** —— 谁当前的 `vruntime` 最小（也就是之前“欠”它的 CPU 时间最多），下一刻 CPU 就优先给谁跑！而 VIP 进程（高优先级 / 负 `nice` 值）戴的是一块**走字更慢的慢表**，跑了 10ms 表上才走 3ms，于是它自然比普通进程获得多得多的真实 CPU 时间！"
        },
        {
          "type": "diagram",
          "id": "day6-cfs-rbtree",
          "caption": "图 6-1：CFS 的 vruntime 权重缩放公式与按 vruntime 排序的每核红黑树（rb_leftmost 指针实现 O(1) 挑人）。"
        }
      ]
    },
    {
      "id": "deep-dive",
      "kicker": "02 · 核心原理深度拆解",
      "title": "nice 值权重、红黑树、睡眠补偿与多核负载均衡",
      "blocks": [
        {
          "type": "list",
          "ordered": true,
          "items": [
            "**`nice` 值如何换算成权重？** —— 普通进程的 `nice` 范围是 `-20`（最高优先）到 `+19`（最低优先），默认 `0` 对应基准权重 **`1024`**。内核维护了一张精妙的几何级数表 `sched_prio_to_weight[40]`：**每把 `nice` 调低 1，权重乘以约 `1.25`**！这意味着只要两个进程 `nice` 相差 1，高优先级就能多拿约 10% 的 CPU；相差 10（如 `-5` vs `+5`），权重比高达 `3121 : 335 ≈ 9.3 : 1`！",
            "**为什么选红黑树（Red-Black Tree）？** —— 每次时间片结束或新进程唤醒，都需要把任务按 `vruntime` 重新排序并快速找到最小值。链表找最小是 O(n) 太慢；普通二叉搜索树可能退化成链表；而红黑树是自平衡树，插入/删除稳定在 **O(log n)**，且内核缓存了最左叶子指针 **`rb_leftmost`**，挑选下一个任务只要 **O(1)**！",
            "**防止 I/O 进程“睡一天，霸占 CPU 一整天”** —— 如果一个终端进程睡了 10 分钟醒来，它之前的 `vruntime` 远远落后于一直在跑的计算进程。若直接沿用旧值，它醒来后会垄断 CPU 很久！CFS 的解法是：唤醒时把它的 `vruntime` 钳制到 **`max(se->vruntime, cfs_rq->min_vruntime - thresh)`** —— 既让它略微排在最左端享受“交互极速响应”，又杜绝了无休止的 CPU 垄断。",
            "**Linux 6.6+ 的最新演进：EEVDF（Earliest Eligible Virtual Deadline First）** —— 传统 CFS 缺乏对任务“期望延迟”的精细表达。从 Linux 6.6 起，内核用 **EEVDF** 取代了经典 CFS 算法：在保留 `vruntime` 公平思想和红黑树的基础上，引入了 **Lag（公平滞后量）** 和 **Virtual Deadline（虚拟截止时间）**，优先调度“已欠账（eligible）且请求时间片更短”的延迟敏感任务，大幅改善交互与微服务尾延迟！"
          ]
        },
        {
          "type": "table",
          "headers": ["调度类（优先级由高到低）", "对应策略", "典型用途与风险提示"],
          "rows": [
            ["`dl_sched_class` (Deadline)", "`SCHED_DEADLINE`", "硬实时周期性任务（保证截止时间前完成）"],
            ["`rt_sched_class` (实时)", "`SCHED_FIFO` / `SCHED_RR`", "音视频、工业控制；**高风险**：死循环的 RT 进程可把所有普通进程（甚至 SSH）彻底饿死！"],
            ["`fair_sched_class` (公平)", "`SCHED_NORMAL` / `SCHED_BATCH`", "99% 的日常应用与服务端程序（CFS / EEVDF）"],
            ["`idle_sched_class` (空闲)", "`SCHED_IDLE`", "仅当整核无其他任何就绪任务时才运行（PID 0 swapper）"]
          ]
        }
      ]
    },
    {
      "id": "simulator",
      "kicker": "03 · 交互式原理实验室",
      "title": "亲手推进 CFS 红黑树调度循环",
      "blocks": [
        {
          "type": "p",
          "text": "连续点击「推进 4ms 时间片」5~8 次，观察 `DB-Core (nice -5)`、`Web-API (nice 0)` 和 `Log-Zip (nice +5)` 各自累计跑了多少毫秒 CPU；再点「唤醒休眠 I/O 任务」体验交互抢占！"
        },
        {
          "type": "simulator",
          "id": "cfs-simulator"
        }
      ]
    },
    {
      "id": "kernel-view",
      "kicker": "04 · 内核源码与多核视角",
      "title": "每次上下文切换 `context_switch()` 到底做了哪两件大事？",
      "blocks": [
        {
          "type": "code",
          "lang": "c",
          "title": "linux/kernel/sched/core.c（核心切换逻辑精简）",
          "code": "static __always_inline struct rq *\ncontext_switch(struct rq *rq, struct task_struct *prev, struct task_struct *next)\n{\n    // 1. 切换虚拟内存地址空间（仅当 prev->active_mm != next->mm 时才更新 CR3 页表！）\n    if (!next->mm) {                               // next 是内核线程：借用 prev 的页表，0 CR3 开销\n        next->active_mm = prev->active_mm;\n    } else {\n        switch_mm_irqs_off(prev->active_mm, next->mm, next); // 切换页表基址 CR3\n    }\n\n    // 2. 切换 CPU 寄存器与内核栈（汇编宏 __switch_to_asm）\n    //    把 prev 的被调用者保存寄存器和 RSP 存好，加载 next 的 RSP 与 RIP\n    switch_to(prev, next, prev);\n    return finish_task_switch(prev);\n}"
        },
        {
          "type": "callout",
          "variant": "warning",
          "title": "职场性能排错：自愿切换 vs 非自愿切换",
          "text": "排查高负载时一定要分清两种上下文切换：**自愿切换（voluntary_ctxt_switches）** 是进程自己等 I/O 或等锁主动让出 CPU；**非自愿切换（nonvoluntary_ctxt_switches）** 是时间片耗尽或被高优先级进程强行抢占！如果后者暴涨，说明 CPU 算力严重不足或容器遭遇了 Cgroups CPU Throttling！"
        }
      ]
    }
  ],
  "lab": {
    "title": "观测真实进程的调度策略、vruntime 与上下文切换统计",
    "intro": "在 WSL2 或 Linux 终端中运行以下安全只读命令，直接窥探内核调度器内部账本：",
    "steps": [
      {
        "title": "1. 查看当前进程详细的 CFS 调度账本（包含 se.vruntime！）",
        "command": "cat /proc/self/sched | head -n 25",
        "explain": "你会亲眼看到 `se.vruntime`、`se.sum_exec_runtime`、`nr_switches`（切换总次数）以及 `nr_voluntary_switches` / `nr_involuntary_switches`！"
      },
      {
        "title": "2. 查看进程的调度策略与优先级（CLS / PRI / NI）",
        "command": "ps -eo pid,cls,pri,ni,psr,comm | head -n 15",
        "explain": "`CLS=TS` 代表普通分时调度（CFS/EEVDF），`FF/RR` 代表实时调度，`NI` 是 nice 值，`PSR` 是它此刻跑在几号 CPU 核心上。"
      },
      {
        "title": "3. 查看内核调度器版本特征（验证是经典 CFS 还是 Linux 6.6+ EEVDF）",
        "command": "uname -r && grep -E 'vruntime|deadline' /proc/self/sched | head -n 6",
        "explain": "如果你的内核版本 ≥ 6.6，在 `/proc/self/sched` 中还能看到新引入的 `se.deadline` 和 `se.slice` 字段——这正是 EEVDF 的标志！"
      }
    ]
  },
  "pitfalls": [
    {
      "myth": "误区：把我的业务服务改成 `SCHED_FIFO` 实时调度（`chrt -f 99`），就能让它跑得飞快且绝对安全。",
      "truth": "真相：极度危险！实时类优先级严格高于普通 CFS 类。如果一个 `SCHED_FIFO` 线程写了个 bug 陷入死循环，且占满所有核心，连你的 `sshd`、监控 agent 和普通管理 shell 都抢不到一毫秒 CPU，整台服务器只能硬断电重启！（内核为此专门留了 `sched_rt_runtime_us = 950000` 兜底留出 5% 给普通进程）。"
    },
    {
      "myth": "误区：Linux 整个机器只有一棵全局红黑树，所有 CPU 核心一起抢锁取任务。",
      "truth": "真相：如果所有 128 个核去抢同一把全局运行队列锁，锁竞争会让系统瘫痪！Linux 是 **Per-CPU Runqueue（每核独立运行队列 + 独立红黑树）**，平时各核无锁自顾自调度，只在空闲或定期时钟 tick 时触发**多核负载均衡（Load Balancing）**把忙核上的任务迁移到闲核。"
    }
  ],
  "flashcards": [
    {
      "q": "CFS 调度器中，nice 值更小（优先级更高）的进程为什么能拿到更多 CPU 时间？",
      "a": "nice 值越小对应的 weight 权重越大；根据公式 Δvruntime = Δexec × (1024 / weight)，同样运行 Δexec 真实时间，高权重进程的 vruntime 增长更慢，因此在按 vruntime 排序的红黑树里会更频繁地处于最左端（rb_leftmost）被调度器选中。"
    },
    {
      "q": "如何通过 `/proc/<pid>/status` 或 `/proc/<pid>/sched` 区分进程卡顿是因为等 I/O/锁，还是因为 CPU 算力不够被抢占？",
      "a": "看 `voluntary_ctxt_switches`（自愿切换）和 `nonvoluntary_ctxt_switches`（非自愿切换）：前者暴增通常说明进程频繁阻塞在 I/O 或互斥锁竞争；后者暴增说明进程一直想跑却不断被时间片打断或被其他进程抢占，指向 CPU 饱和或 Cgroup 限流。"
    }
  ],
  "quiz": [
    {
      "question": "在单核 CPU 上同时有进程 A（nice = 0, weight = 1024）和进程 B（nice = -5, weight = 3121）两个纯 CPU 计算任务持续运行。稳定状态下，进程 B 大约会获得多少比例的 CPU 时间？",
      "options": [
        "50%（完全公平所以绝对均分）",
        "约 75%（按权重比例 3121 / (1024 + 3121) ≈ 75.3%）",
        "100%（A 会被彻底饿死直到 B 结束）",
        "约 25%"
      ],
      "answer": 1,
      "explanation": "CFS 的“完全公平”指的是按权重加权公平：两个持续就绪任务的实际 CPU 占比等于它们的权重之比，即 3121 / (1024 + 3121) ≈ 75.3%。"
    },
    {
      "question": "为什么 Linux CFS 调度器在红黑树之外，还专门在 `cfs_rq` 结构体里维护一个 `rb_leftmost` 指针？",
      "options": [
        "为了防止红黑树内存泄漏",
        "因为每次调度挑选 vruntime 最小的任务时，直接读缓存指针只需 O(1) 时间，无需每次从树根遍历 O(log n)",
        "用来存放已经退出的僵尸进程",
        "为了兼容 16 位实模式启动"
      ],
      "answer": 1,
      "explanation": "`pick_next_task_fair()` 是内核中最高频执行的热点函数之一，缓存最左节点指针可将查找最小 `vruntime` 的复杂度从 O(log n) 降到极致 O(1)。"
    },
    {
      "question": "关于 Linux 多核 CPU 调度架构，下列说法正确的是？",
      "options": [
        "所有 CPU 核心共用唯一一个全局运行队列以保证绝对公平",
        "每个 CPU 核心拥有独立的运行队列（struct rq），并配合周期性/空闲时的负载均衡机制在核间迁移任务",
        "一个线程一旦在 CPU 0 创建，整个生命周期绝不允许被迁移到 CPU 1",
        "Linux 6.6 引入 EEVDF 后彻底删除了 nice 值的概念"
      ],
      "answer": 1,
      "explanation": "Per-CPU Runqueue 避免了多核争抢同一把全局调度锁，同时通过调度域（sched_domain）考虑 L2/L3 缓存与 NUMA 拓扑进行适度负载均衡。"
    }
  ]
});
