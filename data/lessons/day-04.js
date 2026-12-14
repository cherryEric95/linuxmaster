window.__LM_REGISTER_LESSON__({
  "day": 4,
  "phaseId": "phase-1",
  "phaseName": "阶段一：硬件基石、特权级与进程调度",
  "title": "进程、线程与 task_struct：Linux 的“轻量级进程”哲学",
  "subtitle": "教科书说“进程是资源分配单位，线程是调度单位”——但在 Linux 内核源码里，根本没有专门的“线程结构体”！这是为什么？",
  "difficulty": "核心原理",
  "readMinutes": 20,
  "tags": ["task_struct", "TGID", "clone()", "LWP", "mm_struct", "NPTL"],
  "keyTakeaways": [
    "Linux 内核对进程和线程一视同仁，统一用 `struct task_struct` 表示；所谓线程，本质上就是共享了 `mm_struct`（内存）、`files_struct`（文件表）等资源的多个 `task_struct`。",
    "内核里的 `task->pid` 其实是用户态眼中的线程 ID（TID / LWP），而用户态 `getpid()` 拿到的其实是线程组 ID **`task->tgid`**。",
    "`fork()`、`vfork()`、`pthread_create()` 甚至创建容器 Namespace，底层全都汇聚到同一个全能系统调用 `clone()`，仅靠传入不同的共享标志位区分！"
  ],
  "sections": [
    {
      "id": "intuition",
      "kicker": "01 · 打破教科书的迷雾",
      "title": "Linux 的极简主义：万物皆 Task",
      "blocks": [
        {
          "type": "p",
          "text": "很多工程师在 Windows 或传统教科书里形成的观念是：进程是一个大箱子，里面装着若干个“小号对象”叫线程。如果你按这个思路去翻 Linux 内核源码，找 `struct thread` 会彻底扑空。"
        },
        {
          "type": "callout",
          "variant": "analogy",
          "title": "合租公寓 vs 独居公寓模型",
          "text": "在 Linux 眼里，每个执行流都是一个独立的“住户”（`task_struct`），调度器只管给住户分配工作时间。**两个进程**就像住在两套独立公寓的住户，各自有厨房（虚拟内存 `mm`）、鞋柜（文件表 `files`）和卧室（私有栈）；而**同进程的两个线程**，只是签了合租协议（`CLONE_VM | CLONE_FILES`）的两个住户——共享同一间厨房和鞋柜，但依然各自保留私密卧室（独立的栈、寄存器和调度优先级）！"
        },
        {
          "type": "diagram",
          "id": "day4-task-struct",
          "caption": "图 4-1：Linux 中同一进程的两个线程本质上是两个独立的 task_struct，通过指针共享 mm_struct、files_struct 与 sighand_struct。"
        }
      ]
    },
    {
      "id": "deep-dive",
      "kicker": "02 · 拆解内核第一大结构体",
      "title": "`task_struct` 的核心拼图与 PID / TGID 迷局",
      "blocks": [
        {
          "type": "p",
          "text": "`include/linux/sched.h` 中的 `struct task_struct` 高达数百个字段（在 64 位内核上通常占几 KB 内存），但只要按功能切分成 **6 大模块**，你就能一辈子忘不掉它："
        },
        {
          "type": "list",
          "ordered": true,
          "items": [
            "**身份标识**：`pid`（内核里每个执行流的唯一 ID，即线程 TID）、`tgid`（Thread Group ID，主线程的 PID，也就是用户态 `getpid()` 返回的“进程号”！）、`real_parent` / `children`（组成全局进程家族树）。",
            "**状态与生命周期**：`__state`（`TASK_RUNNING`、`TASK_INTERRUPTIBLE`、`TASK_UNINTERRUPTIBLE` 等）、`exit_state`（僵尸 `EXIT_ZOMBIE` 等）、`exit_code`。",
            "**调度实体**：`se`（CFS 公平调度实体 `sched_entity`，记录 `vruntime` 与红黑树节点）、`prio` / `static_prio`、`cpus_mask`（CPU 亲和性绑定）。",
            "**内存描述符指针**：`mm`（指向 `struct mm_struct`，管理页表基址 `pgd` 和全部 VMA 虚拟内存区间）。注意：纯内核线程（如 `kworker`）没有用户空间，所以它们的 `mm == NULL`，借用上一个用户进程的 `active_mm` 以免无谓切换页表！",
            "**文件系统与文件描述符**：`fs`（根目录与当前工作目录 `cwd`）、`files`（打开文件表 `fdtable`，把 `fd 0,1,2...` 映射到 `struct file`）。",
            "**安全凭证与隔离上下文**：`cred`（UID/GID/Capabilities 权限集合）、`nsproxy`（指向 PID/NET/MNT 等 6 大 Namespace，这就是 Docker 容器的底层根基！）。"
          ]
        },
        {
          "type": "table",
          "headers": ["用户态操作", "底层 `clone()` 核心标志位", "共享的资源", "独立的资源"],
          "rows": [
            ["`fork()` 创建子进程", "`SIGCHLD`（几乎无共享标志）", "物理页按 COW 共享，打开的底层文件偏移共享", "PID/TGID、页表、FD 表、栈、信号处理表"],
            ["`pthread_create()` 创建线程", "`CLONE_VM | CLONE_FS | CLONE_FILES | CLONE_SIGHAND | CLONE_THREAD`", "虚拟内存(`mm`)、FD 表(`files`)、工作目录、信号处理函数、TGID", "TID(`pid`)、用户栈、内核栈、寄存器现场、TLS 线程局部存储、信号掩码"],
            ["容器引擎启动新容器", "`CLONE_NEWPID | CLONE_NEWNET | CLONE_NEWNS | CLONE_NEWUTS...`", "共享同一份宿主机 Linux 内核", "拥有独立的 PID 编号空间、网卡路由表、挂载视图与主机名"]
          ]
        }
      ]
    },
    {
      "id": "simulator",
      "kicker": "03 · 交互式原理实验室",
      "title": "逐字段对比：多线程 vs 多进程的共享边界",
      "blocks": [
        {
          "type": "p",
          "text": "在下方切换「同进程两个线程」与「父子两个进程」，点击每一个 `task_struct` 字段，精准掌握哪些是共享指针、哪些严格私有。"
        },
        {
          "type": "simulator",
          "id": "task-struct-explorer"
        }
      ]
    },
    {
      "id": "kernel-view",
      "kicker": "04 · 内核源码与电流级细节",
      "title": "内核如何以 1 条指令找到“当前正在运行的 task_struct”？",
      "blocks": [
        {
          "type": "p",
          "text": "在 Linux 内核代码里，你会到处看到一个神奇的宏 `current`（例如 `current->pid`、`current->mm`）。既然同时有几千个 `task_struct`，内核怎么用纳秒级速度知道此刻 CPU 上跑的是哪一个？"
        },
        {
          "type": "code",
          "lang": "c",
          "title": "x86_64 上 current 宏的极速实现（per-CPU 变量）",
          "code": "// 早年 Linux 把 thread_info 藏在内核栈底部，用 (RSP & ~(THREAD_SIZE-1)) 计算\n// 现代 x86_64 更进一步：把当前 task_struct 指针直接存进每个 CPU 核心私有的 GS 段！\n\nDECLARE_PER_CPU(struct task_struct *, current_task);\n\nstatic __always_inline struct task_struct *get_current(void)\n{\n    return this_cpu_read_stable(current_task); // 编译成仅 1 条指令：mov %gs:offset, %rax\n}\n#define current get_current()"
        },
        {
          "type": "callout",
          "variant": "info",
          "title": "为什么线程切换比进程切换快？——不只是创建快！",
          "text": "创建线程固然比进程省去了拷贝页表，但更核心的性能红利在于**切换时**：同进程的两个线程共享同一个 `mm_struct`（即同一个页表基址 `CR3`）。当调度器在线程 A 和线程 B 之间切换时，**无需修改 `CR3`，CPU 的 TLB 地址缓存全部保持温热有效**！而跨进程切换往往会让 TLB 缓存大幅失效，拖慢随后的内存访问。"
        }
      ]
    }
  ],
  "lab": {
    "title": "亲眼查看 Linux 中的线程（LWP）与 /proc 任务视图",
    "intro": "在 WSL2 或 Linux 终端中执行以下只读命令，验证 PID、TGID 与内核线程的真实面貌：",
    "steps": [
      {
        "title": "1. 查看某个多线程进程内部的所有线程（LWP 即内核 task_struct->pid）",
        "command": "ps -eLf | head -n 20",
        "explain": "注意观察 `PID`（实际是 TGID）相同、但 `LWP`（轻量级进程号，即内核真实 `pid`）各不相同的多行——它们正是共享同一 `mm_struct` 的多个 `task_struct`！"
      },
      {
        "title": "2. 查看当前进程的 TgId、Pid、Threads 与内存状态",
        "command": "grep -E '^(Name|State|Tgid|Pid|PPid|Threads|VmSize|VmRSS)' /proc/self/status",
        "explain": "直接从当前进程的 `task_struct` 读取内核字段：`Tgid` 是进程组号，`Pid` 是线程号，`Threads` 是线程总数。"
      },
      {
        "title": "3. 查看系统允许创建的最大 PID / 线程总数上限",
        "command": "cat /proc/sys/kernel/pid_max && cat /proc/sys/kernel/threads-max",
        "explain": "线上遇到 `fork: Resource temporarily unavailable` 或无法新建线程时，除了 `ulimit -u`，还要检查这两个内核上限以及 cgroup 的 `pids.max`！"
      }
    ]
  },
  "pitfalls": [
    {
      "myth": "误区：多线程程序中，主线程 `return` 或 `exit()` 了，其他工作线程还能继续活着干活。",
      "truth": "真相：主线程调用 `exit()`（底层是 `exit_group` 系统调用）会**杀死整个线程组（同一 TGID 下的所有线程）**！只有显式调用 `pthread_exit()`（底层 `exit`）才会仅退出当前这一个 `task_struct`。"
    },
    {
      "myth": "误区：线程之间彻底隔离，一个线程栈溢出或空指针崩溃不会拖垮其他线程。",
      "truth": "真相：正因为所有线程共享同一个 `mm_struct` 和信号处理默认行为，任意一个工作线程触发 `SIGSEGV`（段错误）未捕获，整个进程（全部线程）都会一起当场崩溃。这就是为什么 Chrome 浏览器和 Nginx 选择**多进程架构**来做故障隔离！"
    }
  ],
  "flashcards": [
    {
      "q": "Linux 内核中 task_struct 的 pid 和 tgid 分别对应用户态的什么概念？",
      "a": "内核中的 `task->pid` 对应用户态的线程 ID（TID / LWP），每个执行流唯一；`task->tgid`（Thread Group ID）等于主线程的内核 pid，对应用户态 `getpid()` 返回的“进程号”，同进程所有线程共享同一个 tgid。"
    },
    {
      "q": "为什么说从根本上讲，同进程线程切换比跨进程切换更快？",
      "a": "两者都需要切换通用寄存器、内核栈和调度状态，但同进程线程共享同一个 `mm_struct`（同一份页表），切换时无需更新 CR3 寄存器，避免冲刷 CPU 的 TLB 地址翻译缓存，从而省去大量后续内存访问的 TLB Miss 代价。"
    }
  ],
  "quiz": [
    {
      "question": "某 Java 服务端进程（PID=2000）创建了 80 个工作线程，某个线程 CPU 飙到 100%。你用 `top -H -p 2000` 查到罪魁祸首显示编号为 `2047`。这个 `2047` 在 Linux 内核 `task_struct` 中对应哪个字段？",
      "options": [
        "task->tgid = 2047，task->pid = 2000",
        "task->pid = 2047，task->tgid = 2000",
        "task->ppid = 2047，task->pid = 2000",
        "task->mm = 2047"
      ],
      "answer": 1,
      "explanation": "在 Linux 内核中，每个线程都是独立的 `task_struct`：其自身唯一编号存放在 `task->pid`（即 2047，用户态称 TID/LWP），所属进程组 ID 存放在 `task->tgid`（即 2000）。"
    },
    {
      "question": "在 Linux 中，同一进程内的线程 A 与线程 B **不共享**下列哪一项资源？",
      "options": [
        "堆内存（Heap）与全局变量",
        "已打开的文件描述符表（files_struct）",
        "当前工作目录（cwd）",
        "函数调用栈（用户栈/内核栈）与 CPU 寄存器上下文"
      ],
      "answer": 3,
      "explanation": "每个线程独立执行不同的函数调用链，必须拥有自己私有的用户栈、内核栈、CPU 寄存器现场与调度实体 `sched_entity`。"
    },
    {
      "question": "关于内核线程（如 `[kswapd0]`、`[kworker/0:1]`），以下描述正确的是？",
      "options": [
        "内核线程拥有自己独立的用户态虚拟地址空间（mm_struct）",
        "内核线程由 PID 1 systemd 统一创建管理",
        "内核线程的 `task->mm` 为 NULL，仅在 Ring 0 运行，且由 PID 2 (kthreadd) 统一孵化",
        "内核线程不能被 Linux 调度器调度"
      ],
      "answer": 2,
      "explanation": "内核线程永远只在 Ring 0 内核空间工作，没有自己的用户态地址空间（`mm == NULL`），由 PID 2 `kthreadd` 创建，且同样作为 `task_struct` 接受内核调度器调度。"
    }
  ]
});
