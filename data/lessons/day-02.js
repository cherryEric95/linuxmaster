window.__LM_REGISTER_LESSON__({
  "day": 2,
  "phaseId": "phase-1",
  "phaseName": "阶段一：硬件基石、特权级与进程调度",
  "title": "CPU 特权级（Ring 0/3）与用户态/内核态切换真相",
  "subtitle": "为什么普通程序不能直接读写硬盘、也不能修改别的进程内存？理解由 CPU 硅片硬性捍卫的“两重世界”边界。",
  "difficulty": "基础奠基",
  "readMinutes": 18,
  "tags": ["Ring 0/3", "CPL", "特权指令", "内核栈", "KPTI", "上下文开销"],
  "keyTakeaways": [
    "用户态（Ring 3）与内核态（Ring 0）不是软件约定，而是 CPU 硬件寄存器（CPL）与 MMU 页表权限位强制执行的物理隔离。",
    "任何普通程序只能通过三种合法“安检门”进入内核态：系统调用（主动）、硬件中断（外设触发）、CPU 异常（缺页/除零/非法访问）。",
    "用户态切内核态本身虽只需百纳秒级，但频繁切换带来的 CPU 缓存污染、KPTI 页表切换与流水线冲刷，是高并发系统性能调优的关键瓶颈。"
  ],
  "sections": [
    {
      "id": "intuition",
      "kicker": "01 · 零门槛直觉与心智模型",
      "title": "没有“特权级”的世界会怎样？",
      "blocks": [
        {
          "type": "p",
          "text": "假设一台服务器上同时跑着你的银行支付服务和一个刚上线、带有空指针 Bug 的日志脚本。如果所有程序拥有同等硬件权限，这个日志脚本随手一条指针写错，就能覆盖支付服务的内存，或者执行一条 `HLT` 指令让整颗 CPU 停机，或者关闭中断让整台机器彻底失联。"
        },
        {
          "type": "callout",
          "variant": "analogy",
          "title": "银行柜台模型：大厅（Ring 3）vs 金库（Ring 0）",
          "text": "把整台计算机想象成一座银行：**用户空间（Ring 3）**是开放大厅，顾客（应用程序）可以自由填单、算账（普通 CPU 运算），但绝对不允许翻进防弹玻璃碰金库（硬件/页表/他人内存）。想存钱取钱，必须把单据递过**防弹玻璃窗口（syscall 门）**，由里面的**银行职员（Ring 0 内核代码）**校验身份、检查余额后代为操作。"
        },
        {
          "type": "diagram",
          "id": "day2-cpu-rings",
          "caption": "图 2-1：x86 四环特权模型（Linux 仅用 Ring 0 与 Ring 3）以及用户态跨过硬件特权边界进入内核态的路径。"
        }
      ]
    },
    {
      "id": "deep-dive",
      "kicker": "02 · 硬件如何实现铁壁隔离",
      "title": "CPU 特权级、页表权限位与两个独立栈",
      "blocks": [
        {
          "type": "p",
          "text": "x86 架构设计了 Ring 0 ~ Ring 3 四个同心环（数字越小权力越大）。ARM64 上则是 EL0（用户态）、EL1（内核态）、EL2（虚拟化 Hypervisor）、EL3（安全监控）。为了兼顾跨平台移植性，Linux 统一只使用两级：**Ring 0 / EL1 运行内核，Ring 3 / EL0 运行用户程序**。"
        },
        {
          "type": "list",
          "ordered": false,
          "items": [
            "**第一道锁：CPL（Current Privilege Level）** —— CPU 的代码段寄存器 `CS` 最低 2 位实时记录当前特权级（`00` 为 Ring 0，`11` 为 Ring 3）。每当 CPU 解码一条**特权指令**（如修改页表基址 `MOV CR3`、关中断 `CLI`、停机 `HLT`、读写硬件 I/O 端口 `IN/OUT`），电路直接比对 `CPL == 0`。若不满足，立刻拒绝执行并抛出 `#GP`（通用保护异常），内核捕获后给进程发 `SIGSEGV`。",
            "**第二道锁：页表 U/S 权限位（User / Supervisor）** —— 在 64 位 Linux 中，每个进程的虚拟地址空间高半区映射着内核空间，低半区是用户空间。为什么用户进程不能直接读高地址的内核数据？因为内核页表项上的 `U/S` 位为 `0`（仅限 Supervisor）。当 `CPL=3` 时试图访问 `U/S=0` 的地址，MMU 硬件立刻触发 **Page Fault** 拦截！",
            "**第三道锁：每个进程自带“双栈”（用户栈 + 内核栈）** —— 进程一旦跨入 Ring 0，CPU 必须把栈指针 `RSP` 立刻切换到该进程专属的**内核栈**（x86_64 通常 16KB）。原因极其深刻：第一，用户栈指针可能已被用户代码改乱甚至指向非法地址，内核绝不能信任用户栈；第二，内核栈上存放着敏感的内核返回地址与数据结构，绝不能暴露给用户态读写。"
          ]
        },
        {
          "type": "table",
          "headers": ["进入内核态的 3 种合法方式", "同步 / 异步", "典型例子", "触发来源"],
          "rows": [
            ["系统调用（Syscall / Trap）", "同步（主动）", "`read()`、`write()`、`epoll_wait()`、`fork()`", "用户代码有意执行 `syscall` 指令"],
            ["异常（Exception / Fault）", "同步（被动）", "缺页异常 Page Fault、除零 `#DE`、非法指令 `#UD`", "CPU 执行当前指令时遇到故障"],
            ["硬件中断（Interrupt / IRQ）", "异步（外部）", "网卡收包、磁盘完成 DMA、时钟 Tick、键盘按键", "外部硬件经中断控制器发信号"]
          ]
        }
      ]
    },
    {
      "id": "simulator",
      "kicker": "03 · 交互式原理实验室",
      "title": "亲手测试 CPU 特权拦截与合法切换",
      "blocks": [
        {
          "type": "p",
          "text": "分别点击普通运算、强行执行特权指令 `CLI`、以及合法 `syscall`，观察 CPU 硬件 `CPL` 与栈指针 `RSP` 的即时响应。"
        },
        {
          "type": "simulator",
          "id": "ring-switcher"
        }
      ]
    },
    {
      "id": "perf-cost",
      "kicker": "04 · 专家进阶视角：切换的真实代价",
      "title": "为什么高性能框架千方百计减少用户态/内核态切换？",
      "blocks": [
        {
          "type": "p",
          "text": "很多人背过“减少系统调用可以提升性能”，但到底慢在哪里？除了模式切换本身需要保存/恢复十几个通用寄存器（`struct pt_regs`），现代 CPU 上还有两项极容易被忽略的隐性大开销："
        },
        {
          "type": "list",
          "ordered": true,
          "items": [
            "**L1/L2 CPU 缓存与分支预测器污染**：内核代码执行会挤掉用户态刚刚热好的指令缓存（iCache）和数据缓存（dCache），回到用户态后不得不重新从慢得多的主存加载数据。",
            "**KPTI（内核页表隔离，缓解 Meltdown 漏洞）**：自 2018 年 Meltdown 硬件侧信道漏洞曝光后，受影响 CPU 上内核启用了 KPTI —— 用户态与内核态使用两套不同的页表，每次进出内核都要写 `CR3` 寄存器切换页表（即使有 PCID 硬件加速，仍显著拉高系统调用延迟）。"
          ]
        },
        {
          "type": "callout",
          "variant": "warning",
          "title": "职场架构直觉：哪些技术就是为了绕开频繁态切换？",
          "text": "明白了这一层，你瞬间就看透了大量顶级开源项目的底层动机：**vDSO**（让 `gettimeofday`/`clock_gettime` 直接在用户态读内核映射的只读时间页，0 次切换）、**`io_uring`**（共享环形队列批量提交 I/O）、**DPDK / XDP**（绕过传统内核协议栈高频切换）、以及 **glibc stdio 缓冲区**（把几千次小写入攒成 1 次 `write()` 系统调用）。"
        }
      ]
    }
  ],
  "lab": {
    "title": "用真实命令观测用户态/内核态 CPU 占比与 vDSO 加速",
    "intro": "在 WSL2 或 Linux 终端中运行以下只读命令，直观感受 `%us`、`%sy` 以及零切换的 vDSO 区域：",
    "steps": [
      {
        "title": "1. 查看当前系统是否开启 KPTI 等 CPU 漏洞缓解措施",
        "command": "cat /sys/devices/system/cpu/vulnerabilities/meltdown",
        "explain": "如果显示 `Mitigation: PTI`，说明系统开启了内核页表隔离；新一代免疫硬件则会显示 `Not affected`。"
      },
      {
        "title": "2. 查看当前 Shell 进程内存映射中的 [vdso] 段",
        "command": "grep -E 'vdso|vvar|stack' /proc/self/maps",
        "explain": "你会看到内核主动塞进每个进程用户空间里的 `[vdso]` 和 `[vvar]` —— 它们让获取系统时间无需陷入 Ring 0！"
      },
      {
        "title": "3. 实时观察用户态 (%us) 与内核态 (%sy) CPU 时间分布",
        "command": "vmstat 1 5",
        "explain": "重点看右侧的 `us`（用户态）、`sy`（内核态）和 `cs`（每秒上下文切换次数）。正常计算密集型业务 `us` 高；如果 `sy` 异常飙高（>30%），往往意味着系统调用过于频繁或存在激烈锁竞争。"
      }
    ]
  },
  "pitfalls": [
    {
      "myth": "误区：只要进程进入内核态，就发生了进程上下文切换（换了别的进程跑）。",
      "truth": "真相：**模式切换（Mode Switch） ≠ 进程上下文切换（Context Switch）**！一次普通的 `getpid()` 或命中缓存的 `read()` 只做了 Ring 3 → Ring 0 → Ring 3 模式切换，自始至终运行的都是同一个进程，完全没有换人，也不必重新调度。"
    },
    {
      "myth": "误区：用户态程序通过指针绝对无法访问任何内核数据，所以 `clock_gettime()` 必须每次都陷入内核。",
      "truth": "真相：Linux 通过 **vDSO（Virtual Dynamic Shared Object）** 把少数安全只读数据（如高精度时钟）以只读页映射到用户态，使得 `clock_gettime()` 可以纯用户态纳秒级返回。"
    }
  ],
  "flashcards": [
    {
      "q": "模式切换（用户态↔内核态）和进程上下文切换有什么本质区别？",
      "a": "模式切换只是同一进程在 Ring 3 与 Ring 0 间切换，仅保存少量寄存器并切换内核栈，不更换进程也不刷新进程级页表（无 KPTI 时）；进程上下文切换则由调度器把 CPU 交给另一个进程，需要切换 task_struct、栈、硬件上下文甚至 CR3 页表（导致 TLB 失效），代价大得多。"
    },
    {
      "q": "为什么每个 Linux 进程除了用户栈之外，还必须有自己独立的内核栈？",
      "a": "1）安全性：用户态指针不可信，可能被破坏或故意指向非法地址；2）隔离性：内核栈上存放关键控制流与内核数据，不能暴露给用户态；3）并发性：多个进程可能同时在内核态因等待 I/O 而睡眠，各自必须独立保留陷入内核时的调用链与寄存器现场。"
    }
  ],
  "quiz": [
    {
      "question": "在 Linux x86_64 系统中，如果一个普通用户态（Ring 3）C 程序通过内联汇编强行执行 `cli`（关闭硬件中断）指令，会发生什么？",
      "options": [
        "系统所有硬件中断被关闭，整台服务器死机",
        "CPU 硬件检测到 CPL=3 不满足特权级要求，触发 #GP 异常进入内核，内核向该进程发送 SIGSEGV 终止它",
        "指令被 CPU 静默忽略，程序继续运行下一行",
        "Linux 调度器自动把该进程提权到 Ring 0 执行"
      ],
      "answer": 1,
      "explanation": "`cli` 是特权指令。CPU 硬件在执行阶段校验 CPL，发现非 Ring 0 直接触发 General Protection Fault (#GP)，内核异常处理程序随后向该违规进程发送 SIGSEGV。"
    },
    {
      "question": "某高频交易系统每秒调用 500 万次 `clock_gettime(CLOCK_MONOTONIC)`，但 `vmstat` 显示 `sy`（内核态 CPU）几乎为 0%。最根本的原因是？",
      "options": [
        "Linux 内核把 clock_gettime 放进了 Ring 2 运行",
        "编译器在编译时把时钟值写死了",
        "Linux 通过 vDSO 机制将只读时钟页映射进了用户空间，调用全程未陷入内核态",
        "vmstat 无法统计时钟相关的系统调用"
      ],
      "answer": 2,
      "explanation": "vDSO（virtual dynamic shared object）把内核维护的只读时钟数据页（vvar）与读取代码映射到每个进程的用户态，使时间获取完全跳过 Ring 3 → Ring 0 切换。"
    },
    {
      "question": "下列关于用户态/内核态切换的说法，哪一项是正确的？",
      "options": [
        "硬件中断（如网卡收包）是用户进程主动发起的同步陷入",
        "只要发生系统调用，就必然导致进程上下文切换",
        "当进程进入内核态执行系统调用时，CPU 会切换到该进程专属的内核栈并保存 pt_regs 现场",
        "Linux 在 x86 架构上同时使用 Ring 0、Ring 1、Ring 2 来运行不同的内核模块"
      ],
      "answer": 2,
      "explanation": "硬件中断是异步事件；普通不阻塞的系统调用仅发生模式切换而非进程切换；Linux 在 x86 上只使用 Ring 0（内核）和 Ring 3（用户）。进入内核态时必切内核栈并保存 pt_regs。"
    }
  ]
});
