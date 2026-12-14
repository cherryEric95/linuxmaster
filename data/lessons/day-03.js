window.__LM_REGISTER_LESSON__({
  "day": 3,
  "phaseId": "phase-1",
  "phaseName": "阶段一：硬件基石、特权级与进程调度",
  "title": "系统调用全生命周期：一次 read() 背后发生了什么",
  "subtitle": "从你在 C/Go/Python 里写下一行读文件代码，到 CPU 硬件寄存器翻转、穿过 VFS 与页缓存再安全返回——完整追踪这短短几微秒的精密旅程。",
  "difficulty": "核心原理",
  "readMinutes": 20,
  "tags": ["syscall", "glibc", "MSR_LSTAR", "pt_regs", "sys_call_table", "copy_to_user"],
  "keyTakeaways": [
    "你在 C 语言里调用的 read() 并不是系统调用本身，而是 glibc 提供的用户态封装函数，它负责把参数装进约定好的 CPU 寄存器并执行 syscall 指令。",
    "现代 x86_64 摒弃了老式慢速的 int 0x80 软中断，改用专用的 syscall/sysret 快速指令配合 MSR_LSTAR 寄存器直接跳入内核入口 entry_SYSCALL_64。",
    "内核绝不直接解引用用户传来的指针，必须通过 copy_to_user() / copy_from_user() 进行地址合法性校验与安全异常表保护。"
  ],
  "sections": [
    {
      "id": "intuition",
      "kicker": "01 · 零门槛直觉与心智模型",
      "title": "编程语言千差万别，为什么底层全都汇聚到同一张“服务菜单”？",
      "blocks": [
        {
          "type": "p",
          "text": "无论你用 Python 写 `f.read()`、用 Go 写 `os.ReadFile()`、用 Java 写 `FileInputStream.read()`，还是用 Rust 写 `std::fs::read()`，当它们真正要向操作系统讨要文件字节时，语言层层封装剥到最后，全部殊途同归——向 Linux 内核发起编号为 **0** 的系统调用 `sys_read`。"
        },
        {
          "type": "callout",
          "variant": "analogy",
          "title": "餐厅点单编号模型（Syscall Number）",
          "text": "Linux 内核就像一座后厨，向外只公开了一本编号固定的“菜单”（x86_64 上约 350+ 个系统调用，比如 `0 = read`，`1 = write`，`2 = open`，`59 = execve`）。用户程序不能直接喊内核函数名（用户态根本不知道内核函数在内存的真实地址！），而是把**菜品编号写进 `RAX` 寄存器**，把**要求（fd、缓冲区地址、长度）写进 `RDI/RSI/RDX`**，再按一下柜台铃铛（`syscall` 指令）。"
        },
        {
          "type": "diagram",
          "id": "day3-syscall-flow",
          "caption": "图 3-1：x86_64 架构下一次 read(fd, buf, 4096) 系统调用从用户态进入内核态并安全返回的 8 步全景链路。"
        }
      ]
    },
    {
      "id": "deep-dive",
      "kicker": "02 · 核心原理步步拆解",
      "title": "从 glibc 到 sysretq：CPU 与内核的精密协奏",
      "blocks": [
        {
          "type": "p",
          "text": "让我们按时间顺序，以微秒级显微镜拆解一次 `read(fd, buf, 4096)` 经历的每一个底层机关："
        },
        {
          "type": "list",
          "ordered": true,
          "items": [
            "**第 1 步：ABI 寄存器约定（为什么不用栈传参？）** —— 因为进入内核后会立刻切换栈指针 `RSP`，如果靠用户栈传参，内核还得跨空间去捞参数。因此 Linux x86_64 ABI 规定：**调用号放 `RAX`**，最多 6 个参数依次放 **`RDI, RSI, RDX, R10, R8, R9`**（注意第 4 参数是 `R10` 而非函数调用的 `RCX`，因为 `syscall` 硬件指令要征用 `RCX` 来保存返回地址 `RIP`！）。",
            "**第 2 步：`syscall` 指令 vs 老式 `int 0x80`** —— 32 位时代靠软中断 `int 0x80` 陷入内核，CPU 必须查中断描述符表 IDT、做复杂的段描述符权限检查并把一堆状态压栈，非常慢。64 位引入专用 `syscall` 指令：开机时内核早已把入口函数 `entry_SYSCALL_64` 的地址写死在 CPU 特殊寄存器 **`MSR_LSTAR`** 中，执行 `syscall` 时硬件一步完成：① `RCX ← 下一条用户 RIP`；② `R11 ← RFLAGS`；③ `CPL ← 0`；④ `RIP ← MSR_LSTAR`！",
            "**第 3 步：`swapgs` 与 `pt_regs` 现场保存** —— 刚落进 `entry_SYSCALL_64` 时，`RSP` 居然还指着用户栈！内核立刻执行 `swapgs` 切出每 CPU 私有内核结构体（per-CPU area），从中取出当前进程的内核栈顶赋给 `RSP`，然后把所有用户寄存器压栈拼成一张 **`struct pt_regs`**——以后返回用户态、甚至 `fork()` 复制父进程状态或 `strace` 拦截参数，全靠这张表！",
            "**第 4 步：查 `sys_call_table` 与安全分发** —— `do_syscall_64()` 检查 `RAX`（调用号）是否合法（还会用 `array_index_nospec` 防御 Spectre 推测执行侧信道攻击），随后从函数指针数组 `sys_call_table[0]` 取出 `__x64_sys_read` 并执行。",
            "**第 5 步：VFS 路由与 `copy_to_user()` 防线** —— `__x64_sys_read` 根据 `fd` 在当前进程的 `files_struct` 里找到 `struct file`，走 VFS 抽象层进入具体文件系统与 Page Cache。拿到数据后，内核**绝不直接 `memcpy(user_buf, kbuf, len)`**，而是调用 `copy_to_user()`：它先校验 `user_buf` 落在用户空间低地址范围内（防止恶意程序传一个内核地址骗内核覆盖内核自身！），同时注册异常修复表（fixup table），万一 `user_buf` 是非法野指针触发缺页异常，只返回 `-EFAULT` 给用户，绝不让整个内核 Panic 崩溃！",
            "**第 6 步：错误码约定与 `sysretq` 返回** —— 内核把结果放入 `RAX`（成功为非负字节数，失败为负错误码如 `-EBADF` / `-EAGAIN`），检查是否有待处理信号或需要重新调度（`TIF_NEED_RESCHED`），恢复用户寄存器与用户栈，执行 `sysretq` 降回 Ring 3。回到 glibc 封装函数后，若检测到 `RAX` 在 `-4095 ~ -1` 之间，就把它取反存进线程私有变量 `errno`，并向业务代码返回 `-1`！"
          ]
        },
        {
          "type": "table",
          "headers": ["对比项", "传统 32 位 `int 0x80`", "现代 64 位 `syscall` / `sysretq`"],
          "rows": [
            ["入口查找方式", "查内存中的 IDT 表 + GDT 段表校验", "硬件直接读取 CPU 内部 `MSR_LSTAR` 寄存器"],
            ["参数传递寄存器", "EBX, ECX, EDX, ESI, EDI, EBP", "RDI, RSI, RDX, R10, R8, R9（调用号在 RAX）"],
            ["保存返回地址", "硬件自动压入内核栈", "硬件存入 RCX（RFLAGS 存入 R11），更快"],
            ["典型开销", "较高（多次查表与压栈）", "极低（配合无 KPTI 时约数十至百纳秒）"]
          ]
        }
      ]
    },
    {
      "id": "simulator",
      "kicker": "03 · 交互式原理实验室",
      "title": "单步穿层追踪 read(3, buf, 4096)",
      "blocks": [
        {
          "type": "p",
          "text": "点击「推进到下一层」，观察寄存器、特权级和数据结构如何一环扣一环流转。"
        },
        {
          "type": "simulator",
          "id": "syscall-tracer"
        }
      ]
    },
    {
      "id": "kernel-view",
      "kicker": "04 · 内核源码视角",
      "title": "读懂内核中的系统调用定义与安全分发",
      "blocks": [
        {
          "type": "code",
          "lang": "c",
          "title": "linux/arch/x86/entry/common.c & fs/read_write.c（精简示意）",
          "code": "// 1. x86_64 系统调用核心分发器\n__visible noinstr void do_syscall_64(struct pt_regs *regs, int nr)\n{\n    nr = syscall_enter_from_user_mode(regs, nr); // 处理 strace(ptrace) / seccomp 钩子\n    if (likely(nr < NR_syscalls)) {\n        nr = array_index_nospec(nr, NR_syscalls); // 防御 Spectre v1 越界推测\n        regs->ax = sys_call_table[nr](regs);      // 调用具体系统调用，返回值写回 RAX\n    }\n    syscall_exit_to_user_mode(regs);              // 检查信号、抢占调度后准备返回\n}\n\n// 2. read 系统调用的真正内核实现入口\nSYSCALL_DEFINE3(read, unsigned int, fd, char __user *, buf, size_t, count)\n{\n    return ksys_read(fd, buf, count); // 注意 __user 标注：提醒静态分析工具这是不可信用户指针！\n}"
        },
        {
          "type": "callout",
          "variant": "info",
          "title": "你看懂了 `strace` 和容器 `Seccomp` 的工作原理！",
          "text": "留意上面代码里的 `syscall_enter_from_user_mode()`：平时排查神兵利器 `strace`（基于 `ptrace`）以及 Docker 安全沙箱 `Seccomp-BPF`，全都是在系统调用刚刚踏进内核入口的这一道关卡上拦截 `pt_regs` 中的调用号和参数！"
        }
      ]
    }
  ],
  "lab": {
    "title": "用 strace 透视命令背后的真实系统调用",
    "intro": "在 WSL2 或 Linux 终端中亲眼看看一个最简单的 `cat` 或 `ls` 到底发起了哪些系统调用（如果未安装 strace，可先 `sudo apt install strace`，或用第 3 步纯 `/proc` 命令无需安装）：",
    "steps": [
      {
        "title": "1. 追踪一次读文件产生的全部系统调用",
        "command": "strace -e trace=openat,read,write,close cat /etc/hostname",
        "explain": "你会清清楚楚看到 `openat` 返回 fd=3，紧接着 `read(3, \"...\", 131072)` 读出主机名，再 `write(1, ...)` 输出到标准输出，最后 `close(3)`！"
      },
      {
        "title": "2. 统计一条命令的系统调用耗时排行榜（生产排障神器）",
        "command": "strace -c ls /usr/bin > /dev/null",
        "explain": "`-c` 选项会打印按耗时排序的系统调用次数、错误次数与占比，线上程序“莫名其妙卡住”时用 `strace -c -p <PID>` 往往 5 秒定位真相。"
      },
      {
        "title": "3. 零工具查看某进程此刻正阻塞在哪个系统调用上",
        "command": "cat /proc/self/syscall",
        "explain": "输出的第一列数字就是当前进程正在执行的系统调用号（读取 `/proc/self/syscall` 时它正好在执行 `read`，所以 x86_64 上第一列往往就是 `0`！），后面跟着 6 个寄存器参数。"
      }
    ]
  },
  "pitfalls": [
    {
      "myth": "误区：`printf()`、`malloc()`、`fopen()` 都是 Linux 系统调用。",
      "truth": "真相：它们全都是 **C 标准库（glibc）函数**！`printf` 会先写入用户态缓冲区，攒够一行或刷新时才调用底层的 `write` 系统调用；`malloc` 会优先从用户态堆池分配，不够时才调用 `brk` 或 `mmap` 系统调用。"
    },
    {
      "myth": "误区：`strace` 可以随便在线上高并发服务上长期挂着观测。",
      "truth": "真相：危险！`strace` 基于 `ptrace`，每次系统调用进出都要把目标进程**暂停两次**并切到 `strace` 进程读取寄存器，高 QPS 服务挂上 `strace` 性能可能暴跌 10~50 倍！线上高并发应优先使用基于 **eBPF / ftrace** 的零暂停追踪工具。"
    }
  ],
  "flashcards": [
    {
      "q": "为什么内核不能直接用 memcpy() 把数据写入用户态传进来的 buf 指针，而必须用 copy_to_user()？",
      "a": "1）安全校验：防止恶意用户传入内核空间地址，骗内核覆盖自身关键数据；2）故障隔离：用户指针可能是未映射/只读的非法地址，copy_to_user 带有异常修复表（fixup），发生缺页故障时只返回 -EFAULT，避免引发内核 Panic。"
    },
    {
      "q": "Linux x86_64 中 syscall 指令相比传统 int 0x80 为什么快得多？",
      "a": "int 0x80 需要查询内存中的 IDT/GDT 表并做复杂权限检查与自动压栈；syscall 指令直接从 CPU 内置的 MSR_LSTAR 寄存器读取内核入口地址，并把返回地址存入 RCX、标志位存入 R11，大幅减少硬件内存访问开销。"
    }
  ],
  "quiz": [
    {
      "question": "在 Linux x86_64 中，用户态程序调用 `read(fd, buf, count)` 失败并返回 `-1`、同时 `errno == EBADF`。在底层 `sysretq` 刚返回用户态那一瞬间，`RAX` 寄存器里装的值其实是？",
      "options": [
        "-1",
        "EBADF（正数 9）",
        "-EBADF（负数 -9）",
        "0"
      ],
      "answer": 2,
      "explanation": "Linux 内核通过 RAX 返回负的错误码（-4095 到 -1，例如 -9 代表 -EBADF）；回到 glibc 的封装代码后，glibc 检查若 RAX 为负错误码，才把它取正存入线程局部变量 errno，并给 C 调用方返回 -1。"
    },
    {
      "question": "为什么 x86_64 系统调用 ABI 规定第 4 个参数放在 `R10` 寄存器，而不是像普通 C 函数调用那样放在 `RCX` 寄存器？",
      "options": [
        "RCX 寄存器在 Ring 0 不可用",
        "因为硬件 syscall 指令会自动征用 RCX 来保存用户态下一条指令地址 RIP",
        "因为 R10 的读写速度比 RCX 快一倍",
        "纯粹是历史拼写错误"
      ],
      "answer": 1,
      "explanation": "CPU 执行 `syscall` 指令时，硬件强制把返回地址 `RIP` 存入 `RCX`（把 `RFLAGS` 存入 `R11`），如果第 4 个参数放 `RCX` 就会被直接冲掉，所以 ABI 改用 `R10`。"
    },
    {
      "question": "线上一个每秒处理 5 万请求的网关服务出现偶发延迟，以下哪种排查做法最合理且安全？",
      "options": [
        "直接 `strace -f -p <网关PID>` 持续录制 10 分钟看每次 read/write",
        "先看 `/proc/<PID>/syscall`、指标或使用 eBPF/perf 采样，避免长时间对高频进程挂载 ptrace/strace",
        "把代码里的 `read()` 改成 `int 0x80` 汇编以提速",
        "重启机器清空 `sys_call_table`"
      ],
      "answer": 1,
      "explanation": "`strace` 基于 `ptrace` 会导致目标进程在每次系统调用进出时两次陷入停顿，对 5 万 QPS 的线上网关极具杀伤力；生产环境应采用低开销采样（perf/eBPF）或轻量 `/proc` 快照。"
    }
  ]
});
