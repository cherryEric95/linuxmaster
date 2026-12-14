window.__LM_REGISTER_LESSON__({
  "day": 7,
  "phaseId": "phase-1",
  "phaseName": "阶段一：硬件基石、特权级与进程调度",
  "title": "硬件中断、异常与上下半部（Softirq / Workqueue）",
  "subtitle": "网卡每秒涌入几十万数据包、硬盘随机完成读写、定时器每秒滴答上千次——CPU 怎么做到“既毫秒不漏地响应硬件，又不被琐事拖死”？",
  "difficulty": "深入内核",
  "readMinutes": 22,
  "tags": ["HardIRQ", "Softirq", "ksoftirqd", "Workqueue", "IDT", "中断上下文"],
  "keyTakeaways": [
    "硬件中断是外设主动敲响 CPU 的“门铃”，避免 CPU 浪费 100% 算力去傻傻轮询外设状态。",
    "中断处理严格拆分为**上半部（HardIRQ，关中断极速登记）**与**下半部（Softirq / Tasklet / Workqueue，开中断延后干重活）**，兼顾“不丢硬件信号”与“系统高吞吐”。",
    "**铁律：硬中断与软中断上下文中绝对不允许睡眠（禁止调用 `mutex_lock`、`msleep` 或可能阻塞的内存分配 `GFP_KERNEL`）**，因为中断上下文不代表任何可被重新调度唤醒的进程！"
  ],
  "sections": [
    {
      "id": "intuition",
      "kicker": "01 · 零门槛直觉与心智模型",
      "title": "医院急诊科的“分诊台 + 专科病房”哲学",
      "blocks": [
        {
          "type": "p",
          "text": "CPU 处理外设请求面临一个经典的“两难困境”：一方面，网卡/硬盘发来的硬件中断极其紧急，CPU 必须放下手头的用户程序立刻响应，而且为了防止同类中断嵌套打乱硬件状态，响应期间需要**暂时屏蔽中断**；另一方面，像解析 TCP/IP 协议栈、校验数据包、把数据拷贝到业务队列这种活相当耗时，如果全都在“屏蔽中断”状态下干完，期间来的时钟、键盘、其他网卡中断全都会被延迟甚至丢弃！"
        },
        {
          "type": "callout",
          "variant": "analogy",
          "title": "急诊分诊台模型（Top Half vs Bottom Half）",
          "text": "Linux 的设计跟大型医院急诊科如出一辙：**上半部（HardIRQ）就是急诊门口的分诊护士**——救护车一到，花 2 秒钟量个生命体征、挂个号、贴上“心内科待处理”标签（置位 Softirq 标志），立刻把门口让出来迎接下一辆救护车！而**下半部（Softirq / Workqueue）就是后面的专科医生**——在门口畅通无阻（开硬件中断）的情况下，从容不迫地做手术、处理复杂协议栈。"
        },
        {
          "type": "diagram",
          "id": "day7-irq-halves",
          "caption": "图 7-1：网卡收包触发 HardIRQ 上半部（极速关中断）→ Softirq 下半部（开中断批量处理）→ 耗时重活移交 Workqueue 的时间轴分工。"
        }
      ]
    },
    {
      "id": "deep-dive",
      "kicker": "02 · 核心原理层层拆解",
      "title": "中断路径全景与三大下半部机制对比",
      "blocks": [
        {
          "type": "p",
          "text": "当网卡通过 DMA 把数据包写进内存环形缓冲区（Ring Buffer）后，中断的精确硬件与内核流转如下："
        },
        {
          "type": "list",
          "ordered": true,
          "items": [
            "**硬件信号投递**：网卡向主板中断控制器（APIC / MSI-X）发信号 → APIC 根据中断亲和性（`smp_affinity`）把中断号推送到某个 CPU 核心的引脚。",
            "**CPU 查 IDT 跳转**：CPU 在当前指令执行完毕瞬间暂停当前用户进程，保护 `RIP/CS/RFLAGS/RSP` 到内核栈，根据中断号查**中断描述符表（IDT）**，跳入内核通用入口 `common_interrupt` → 驱动注册的 HardIRQ 处理函数。",
            "**上半部极速收尾**：网卡驱动上半部只做极少的事——关闭该网卡的后续中断（开启 NAPI 轮询，防止百万数据包引发百万次硬中断风暴！），并调用 `raise_softirq(NET_RX_SOFTIRQ)` 在本核位图打个标记，然后立刻结束硬中断！",
            "**下半部执行时机**：紧接着在硬中断退出点 `irq_exit()`，内核检查本核软中断位图非空，于是在**开启硬件中断**的状态下调用 `__do_softirq()` 批量处理网络包。如果流量实在太大，连续跑超过预算（如 10 轮或 2ms），内核为了不饿死普通用户进程，会把剩余软中断交给每核专属内核线程 **`ksoftirqd/N`**，让它作为普通任务参与 CFS 调度！"
          ]
        },
        {
          "type": "table",
          "headers": ["下半部机制", "运行上下文", "能否睡眠 / 用 Mutex？", "并发性与典型应用场景"],
          "rows": [
            ["**Softirq（软中断）**", "中断上下文（高负载时转 `ksoftirqd` 进程上下文）", "**绝对禁止睡眠！**", "编译期静态定义 10 种（如 `NET_RX`、`TIMER`、`BLOCK`），可多核同时并行，性能极致"],
            ["**Tasklet**", "基于 Softirq 封装的中断上下文", "**绝对禁止睡眠！**", "同类型 Tasklet 保证同一时刻只在一个核跑（免去驱动写复杂锁），现代内核正逐步建议用 Threaded IRQ / Workqueue 替代"],
            ["**Workqueue（工作队列）**", "**进程上下文**（由 `kworker` 内核线程池执行）", "**允许睡眠、允许拿 Mutex、允许做磁盘 I/O！**", "驱动/文件系统/异步清理等需要阻塞等待的重操作首选"]
          ]
        },
        {
          "type": "callout",
          "variant": "pitfall",
          "title": "内核开发第一铁律：为什么中断上下文绝对不能睡眠？",
          "text": "当硬件中断把正在运行的 Nginx 进程打断时，CPU 借用的是 Nginx 的内核栈临时运行中断代码，但中断本身**根本不是 Nginx 的业务**！如果中断处理函数调用 `sleep()` 把当前 `current` 挂起睡觉，首先你无辜把路过的 Nginx 进程睡死了；其次调度器切走以后，中断本身没有独立的 `task_struct`，根本没人能再把它重新调度回来——内核检测到 `in_interrupt()` 睡眠会直接抛出经典的 **`BUG: scheduling while atomic`** 甚至触发 Panic！"
        }
      ]
    },
    {
      "id": "simulator",
      "kicker": "03 · 交互式原理实验室",
      "title": "对比“单包到达”与“10万 QPS 网络洪峰”下的上下半部表现",
      "blocks": [
        {
          "type": "p",
          "text": "点击不同流量模式，观察 HardIRQ、Softirq 与 `ksoftirqd` 如何保护系统不被中断风暴击穿。"
        },
        {
          "type": "simulator",
          "id": "irq-timeline"
        }
      ]
    },
    {
      "id": "kernel-view",
      "kicker": "04 · 职场运维排错直觉",
      "title": "读懂 `top` 里的 `%hi` 与 `%si`",
      "blocks": [
        {
          "type": "p",
          "text": "学完今天这课，你再看 `top` 顶部那一行 CPU 指标，眼睛就像装了 X 光机："
        },
        {
          "type": "code",
          "lang": "text",
          "title": "top 顶部 CPU 状态行拆解",
          "code": "%Cpu(s): 22.5 us,  8.1 sy,  0.0 ni, 54.0 id,  1.2 wa,  0.4 hi, 13.8 si,  0.0 st\n                                                        │       │\n                                                        │       └─ Softirq 软中断占比！\n                                                        │          若单核 %si 飙到 80%+，多半是网络小包风暴\n                                                        │          (DDoS / Redis 大量短连接) 或网卡中断全绑在 CPU 0！\n                                                        └─ HardIRQ 硬中断占比（正常通常 < 2%）"
        }
      ]
    }
  ],
  "lab": {
    "title": "在真实 Linux / WSL 中查看每核硬中断与软中断账本",
    "intro": "执行以下 3 条只读命令，立即看清你当前机器的每一颗 CPU 核心正在处理哪些中断：",
    "steps": [
      {
        "title": "1. 查看各 CPU 核心累计收到的硬件中断次数与类型",
        "command": "cat /proc/interrupts | head -n 25",
        "explain": "每一列是一个 CPU 核（CPU0, CPU1...），末尾标注了中断来源（如 `LOC` 本地时钟、`RES` 核间重调度中断、网卡/Hyper-V 通道中断）。排查单核中断倾斜（全堆在 CPU0）就看这张表！"
      },
      {
        "title": "2. 查看 10 类 Linux 软中断（Softirq）在各核的累计次数",
        "command": "cat /proc/softirqs",
        "explain": "重点关注 `TIMER`（定时器）、`NET_RX`（网络收包）、`NET_TX`（发包）、`SCHED`（多核调度负载均衡）和 `RCU`。网络延迟突增时，对比两次 `cat /proc/softirqs` 就能瞬间确认是不是 `NET_RX` 飙升！"
      },
      {
        "title": "3. 找到所有每核的 ksoftirqd 与 kworker 内核线程",
        "command": "ps -ef | grep -E 'ksoftirqd|kworker' | head -n 15",
        "explain": "你可以看到每个 CPU 核心都有专属的 `[ksoftirqd/0]`、`[ksoftirqd/1]`... 它们全都挂在 PID 2 `[kthreadd]` 下面。"
      }
    ]
  },
  "pitfalls": [
    {
      "myth": "误区：软中断（Softirq）之所以叫“软”，是因为它是由 `int 0x80` 这种软件中断指令触发的。",
      "truth": "真相：名字极其容易误导！Linux 里的 **Softirq** 是内核纯软件实现的**延迟执行机制（中断下半部）**，和 CPU 汇编里的“软中断指令（trap/int）”完全是两码事！"
    },
    {
      "myth": "误区：多核服务器只要网卡性能强，网络收包天然会自动均匀分摊到所有 CPU 核心。",
      "truth": "真相：不一定！很多默认配置或单队列虚拟网卡会把所有网卡硬中断都投递到 **CPU 0**，导致 CPU 0 的 `%si` 跑满 100% 疯狂丢包，而 CPU 1~15 闲得发慌。生产环境需要配合 **多队列网卡（RSS）+ `irqbalance`/手工绑定 `smp_affinity` + RPS** 把软中断打散到多核！"
    }
  ],
  "flashcards": [
    {
      "q": "为什么 Linux 内核禁止在硬中断（HardIRQ）和软中断（Softirq）上下文中调用可能睡眠的函数？",
      "a": "中断上下文不隶属于任何特定的进程实体（没有独立的 task_struct），只是借用被中断进程的内核栈临时执行。若在其中睡眠，调度器会错误挂起无辜的被中断进程，且中断代码自身无法被再次唤醒，内核会触发 `BUG: scheduling while atomic`。"
    },
    {
      "q": "线上发现某台 16 核服务器的 CPU 0 软中断 `%si` 长期 100%，`ksoftirqd/0` 吃满单核，但其他核很闲，排查方向是什么？",
      "a": "立刻连续查看 `/proc/softirqs` 找出增量最大的软中断类型（通常是 `NET_RX`）；再查 `/proc/interrupts` 确认网卡硬件中断是否全部集中在 CPU 0；最后通过开启多队列 RSS、调整 `/proc/irq/<n>/smp_affinity` 或启用 RPS 将网络收包分散到多核，同时排查是否存在 SYN Flood/小包风暴。"
    }
  ],
  "quiz": [
    {
      "question": "你正在编写一个 Linux 内核设备驱动，硬件触发中断后你需要读取一块需要等待 10 毫秒才会就绪的慢速 I2C 传感器，并持有互斥锁 `mutex_lock()` 更新全局链表。这段耗时逻辑应该放在哪里执行？",
      "options": [
        "直接写在 HardIRQ 上半部里，保证最快响应",
        "放在 Softirq 下半部里",
        "放在 Tasklet 里",
        "上半部极速唤醒并提交给 Workqueue（或 Threaded IRQ 内核线程）在进程上下文中执行"
      ],
      "answer": 3,
      "explanation": "等待 10ms 睡眠和获取 `mutex_lock()` 都会导致阻塞睡眠。HardIRQ、Softirq 和 Tasklet 均运行在原子中断上下文中，严禁睡眠；只有 Workqueue（由 `kworker` 内核线程执行）或 Threaded IRQ 运行在进程上下文，允许安全睡眠。"
    },
    {
      "question": "在高并发网络流量突发时，Linux 引入每核内核线程 `ksoftirqd/N` 来接管持续不断的 `NET_RX_SOFTIRQ`，最核心的设计目的是？",
      "options": [
        "绕开网卡硬件直接伪造网络包",
        "当软中断耗时超出预算时，将其转为可被 CFS 调度的内核线程，防止软中断无限霸占 CPU 导致用户态进程彻底饿死",
        "让用户态程序可以直接访问 Ring 0 内存",
        "把网络收包从 DMA 退化回 CPU 轮询"
      ],
      "answer": 1,
      "explanation": "如果每次硬中断退出都无限循环处理软中断，高网络负载下用户态进程（包括消费这些网络包的 Nginx/Redis！）将一微秒 CPU 都抢不到。交给 `ksoftirqd` 参与 CFS 公平调度，才能让收包与业务消费达成平衡。"
    },
    {
      "question": "排查服务器网络丢包和延迟时，想实时确认是哪一种软中断（如 `NET_RX` 还是 `TIMER`）在哪个 CPU 核心上暴涨，最直接的内核接口文件是？",
      "options": [
        "`/proc/cmdline`",
        "`/proc/softirqs`",
        "`/etc/hosts`",
        "`/proc/filesystems`"
      ],
      "answer": 1,
      "explanation": "`/proc/softirqs` 按类型（HI、TIMER、NET_TX、NET_RX、BLOCK、SCHED、RCU 等）和每颗 CPU 核心实时统计软中断累计执行次数。"
    }
  ]
});
