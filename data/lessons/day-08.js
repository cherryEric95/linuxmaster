window.__LM_REGISTER_LESSON__({
  "day": 8,
  "phaseId": "phase-1",
  "phaseName": "阶段一：硬件基石、特权级与进程调度",
  "title": "进程状态机、D 状态不可中断睡眠与僵尸/孤儿进程",
  "subtitle": "为什么你拼命敲 `kill -9`，那个 D 状态或 Z 状态的进程却纹丝不动？为什么服务器 CPU 很闲，Load Average 却飙到了 80？",
  "difficulty": "核心原理",
  "readMinutes": 18,
  "tags": ["进程状态机", "D状态", "僵尸进程", "孤儿进程", "Load Average", "waitpid"],
  "keyTakeaways": [
    "Linux 的 `R` 状态不仅包含此刻正在 CPU 上跑的进程，也包含所有在就绪队列里排队等 CPU 的进程。",
    "`D` 状态（不可中断睡眠）是为了保护关键硬件/内核事务不被信号中途撕裂；因为 `D` 状态不响应信号，所以 `kill -9` 在 I/O 返回前看似“失效”，且 Linux 独有地把 `D` 状态也计入了 **Load Average**！",
    "`Z` 状态（僵尸进程）本质上已经是“死人”，只占着一个 PID 号和极小的 `task_struct` 遗书（退出码），等待父进程 `waitpid()` 签字领尸——所以杀僵尸没用，要查父进程！"
  ],
  "sections": [
    {
      "id": "intuition",
      "kicker": "01 · 零门槛直觉与心智模型",
      "title": "看透 `ps` 输出里每一个字母背后的命运",
      "blocks": [
        {
          "type": "p",
          "text": "每个用过 Linux 的人都敲过 `ps aux` 或 `top`，看到 `STAT` 列里闪烁着 `R`、`S`、`D`、`T`、`Z`。但只有真正理解内核状态机，你在凌晨 3 点面对一台 Load 飙到 50、连 `kill -9` 都不管用的生产服务器时，才能一眼看穿根因、沉着破局。"
        },
        {
          "type": "diagram",
          "id": "day8-process-fsm",
          "caption": "图 8-1：Linux 进程核心状态机（R/S/D/T/Z/X）及触发每次状态跃迁的底层内核事件。"
        }
      ]
    },
    {
      "id": "deep-dive",
      "kicker": "02 · 逐个击破三大经典灵魂拷问",
      "title": "R、S、D、T、Z、X 深度剖析",
      "blocks": [
        {
          "type": "list",
          "ordered": true,
          "items": [
            "**拷问 1：为什么 `D` 状态（`TASK_UNINTERRUPTIBLE`）连 `kill -9` 都杀不死？** —— 设想进程正处于内核态向磁盘发起一笔关键元数据写入（或卡死的 NFS 远程存储读取）。如果此时允许 `SIGKILL` 强行把进程从内核代码中间拔腿抽走，磁盘 DMA 还在往刚才的内存地址写数据，或者文件系统锁还没释放，整个内核和硬盘数据就会当场损坏！因此内核把这段临界等待标记为 **D 状态：拒绝被任何信号唤醒**。你发出的 `kill -9` 其实已经登记在它的 `pending` 信号位图上了，但只要底层坏盘/断网 NFS 没返回（或超时），它就绝不醒来处理这个信号！",
            "**拷问 2：为什么 CPU 利用率只有 5%，`uptime` 里的 Load Average 却高达 60？** —— 其他 Unix 的 Load Average 只统计 `R`（等 CPU 的进程数），而 **Linux 在 1993 年做了一个著名决定：把 `R` 状态和 `D` 状态加在一起计算 Load Average！** Linus 的理由是：不可中断等待磁盘/存储的进程虽然没用 CPU，但它们确实在阻塞系统整体吞吐能力。因此，**“CPU 很闲 + Load 极高 + 大量 D 状态进程”几乎 100% 指向磁盘故障、I/O 打爆或 NFS 挂载卡死！**",
            "**拷问 3：僵尸进程（Zombie `Z`）和孤儿进程（Orphan）到底谁有害？** —— **孤儿进程**是父进程先死了、子进程还活着：这完全无害！内核会立刻把孤儿过继给 **PID 1（systemd）**（或最近的 `subreaper` 进程），等它将来退出时由 PID 1 负责 `wait()` 回收。而**僵尸进程**恰恰相反——子进程已经死了（内存、文件描述符全部释放干净），但**活着的父进程写得不规范，既没调用 `wait()/waitpid()` 也没有忽略 `SIGCHLD`**！内核为了保留子进程的退出码（`exit_code`）和资源统计给父进程交代，不敢删掉它的 `task_struct` 和 PID。少量僵尸不占内存，但**成千上万个僵尸会彻底耗尽系统 PID 号**，导致整机再也 `fork` 不出任何新进程（连 SSH 都登不上去）！"
          ]
        },
        {
          "type": "table",
          "headers": ["状态码", "内核宏名", "是否占 CPU", "是否响应 `kill -9`", "是否计入 Load Average"],
          "rows": [
            ["`R`", "`TASK_RUNNING`", "运行中或排队中", "是", "**是**"],
            ["`S`", "`TASK_INTERRUPTIBLE`", "否（睡眠）", "是（立即唤醒死亡）", "否"],
            ["`D`", "`TASK_UNINTERRUPTIBLE`", "否（等待硬件/I/O）", "**否（延迟到 I/O 返回后生效）**", "**是**"],
            ["`T`", "`TASK_STOPPED / TRACED`", "否（暂停）", "是（SIGKILL 可杀暂停态）", "否"],
            ["`Z`", "`EXIT_ZOMBIE`", "否（已死亡空壳）", "**无效（本来就死了！）**", "否"]
          ]
        }
      ]
    },
    {
      "id": "simulator",
      "kicker": "03 · 交互式原理实验室",
      "title": "亲手操作状态迁移，用 kill -9 实战测试每一种状态",
      "blocks": [
        {
          "type": "p",
          "text": "试试先点「慢磁盘/NFS I/O (→D)」再点「发送 kill -9」；或者先在 R 状态点「发送 kill -9」让它变僵尸 Z，再试一次「发送 kill -9」和「父 waitpid()」，瞬间刻进骨子里！"
        },
        {
          "type": "simulator",
          "id": "process-fsm"
        }
      ]
    },
    {
      "id": "kernel-view",
      "kicker": "04 · 容器时代的特殊坑：Docker 里的 PID 1 僵尸风暴",
      "title": "为什么 Docker 容器官方推荐使用 `tini` 或 `docker run --init`？",
      "blocks": [
        {
          "type": "callout",
          "variant": "warning",
          "title": "经典云原生面试 & 故障真题",
          "text": "在普通 Linux 主机上，PID 1 是专业的 `systemd`，它专门写了一个循环不断对所有过继来的孤儿进程执行 `waitpid()` 清理尸体。但在 Docker 容器里，因为有独立的 PID Namespace，你写的业务程序（如一个 Python/Node/Bash 脚本）自己就成了容器里的 **PID 1**！如果你的业务程序派生了孙子进程又没写 `waitpid()` 回收逻辑，那些孙子成为孤儿后过继给你的业务 PID 1，而你的业务代码根本不管收尸，结果容器运行几天后就会积累成千上万个 `<defunct>` 僵尸进程！加上 `--init`（引入轻量级 `tini` 当 PID 1）正是为了根治这一问题。"
        }
      ]
    }
  ],
  "lab": {
    "title": "诊断 D 状态调用栈与查看系统 Load 构成",
    "intro": "掌握这套生产级只读诊断组合拳，遇到 D 状态和僵尸进程直接降维打击：",
    "steps": [
      {
        "title": "1. 一键统计当前系统各状态进程数量分布",
        "command": "ps -eo stat= | cut -c1 | sort | uniq -c | sort -nr",
        "explain": "一秒看清全机有多少 `S`、`I`（内核空闲线程，Linux 4.14+ 引入 `TASK_IDLE` 以避免把没事干的 kworker 错算进 Load！）、`R`、`D`、`Z` 进程。"
      },
      {
        "title": "2. 如果真遇到了 D 状态进程，如何精准定位它卡在内核哪一行代码？",
        "command": "cat /proc/self/wchan && echo '' && cat /proc/self/stack 2>/dev/null || echo '提示：查看 /proc/<pid>/stack 通常需 sudo'",
        "explain": "`/proc/<pid>/wchan` 会直接打印进程当前睡眠所在的**内核函数名**（例如 `nfs_wait_bit_uninterruptible` 或 `blk_mq_get_tag`）；`sudo cat /proc/<pid>/stack` 更是能直接拉出完整内核调用栈！"
      },
      {
        "title": "3. 遇到僵尸进程时，一键揪出不负责任的父进程（PPID）",
        "command": "ps -eo pid,ppid,stat,comm | awk '$3 ~ /^Z/ {print}'",
        "explain": "找到僵尸进程后别傻傻 `kill -9 <僵尸PID>`，看它的第二列 `PPID`（父进程），排查父进程代码为何漏掉 `waitpid()`；临时救急则是重启或通知父进程（父进程退出后僵尸会被 PID 1 瞬间清理）。"
      }
    ]
  },
  "pitfalls": [
    {
      "myth": "误区：僵尸进程一直霸占着生前申请的几 GB 内存不放。",
      "truth": "真相：进程调用 `exit()` 进入 Z 状态之前，内核在 `do_exit()` 中已经调用 `exit_mm()`、`exit_files()` 把它的用户态虚拟内存、物理页和打开的文件描述符**全部释放干净**了！僵尸真正占用的只是极小的 `task_struct` 壳子以及宝贵的 **PID 名额**。"
    },
    {
      "myth": "误区：Linux 4.14 之后看到很多内核线程状态是 `I`，说明它们卡死在 I/O 上了。",
      "truth": "真相：恰恰相反！`I` 是 `TASK_IDLE`（`TASK_UNINTERRUPTIBLE | TASK_NOLOAD`）。早年闲着的 `kworker` 睡在 `D` 状态里会错误地拉高 Load Average，于是内核新增了不计入 Load 的 `I` 状态专门给空闲内核线程睡觉！"
    }
  ],
  "flashcards": [
    {
      "q": "为什么线上服务器出现“CPU 使用率极低（<10%），但 Load Average 极高（>50）”的现象？第一步怎么查？",
      "a": "因为 Linux 的 Load Average 同时统计 `R`（可运行）和 `D`（不可中断睡眠）进程数。CPU 闲而 Load 高，几乎一定意味着大量进程阻塞在 `D` 状态等待慢盘、坏盘或卡死的 NFS。第一步用 `ps -eo pid,stat,wchan:32,comm | grep ' D'` 查出 D 状态进程及其阻塞的内核函数 `wchan`，再结合 `iostat -x` 检查存储健康度。"
    },
    {
      "q": "如何正确消除线上堆积的大量僵尸进程（Z 状态）？",
      "a": "对僵尸进程本身 `kill -9` 无效。正确做法：1）用 `ps -ef` 找到它们的父进程 PPID；2）治本：修复父进程代码，使其监听 `SIGCHLD` 并调用 `waitpid(-1, ..., WNOHANG)`，或显式忽略 `SIGCHLD`；3）临时止血：向父进程发信号触发其回收或优雅重启父进程，使其遗留僵尸被 PID 1 领养并自动清除。"
    }
  ],
  "quiz": [
    {
      "question": "一台 8 核 Linux 服务器监控报警：1 分钟 Load Average 飙升到 64，但 `top` 显示 `%us` 仅 3%、`%sy` 仅 2%、`%id` 高达 85%。最可能的根因是？",
      "options": [
        "存在大量进程陷入死循环占满了 CPU",
        "存在大量进程因磁盘故障、存储拥塞或 NFS 断连而阻塞在 D（不可中断睡眠）状态",
        "系统里堆积了 64 个已经退出的僵尸进程（Z 状态）",
        "存在 64 个正在等待用户输入的 Bash 终端（S 状态）"
      ],
      "answer": 1,
      "explanation": "Linux 的 Load Average 仅计入 R 和 D 状态，不计入 S 和 Z 状态。CPU 空闲率高达 85% 排除了 R 状态计算打满，因此根因必然是大量进程卡在 D 状态（不可中断 I/O 等待）。"
    },
    {
      "question": "你在终端执行 `kill -9 12345` 试图干掉一个状态为 `Z+` 的 `<defunct>` 进程，结果执行完后它依然还在 `ps` 列表里。原因是？",
      "options": [
        "你没有使用 root 权限",
        "该进程已经死亡并释放了用户内存，不再调度执行也无法响应任何信号；它只是在等待父进程调用 waitpid() 回收退出码与 task_struct",
        "内核忽略了编号大于 10000 的 PID 的 SIGKILL",
        "它正处在硬件中断上半部中"
      ],
      "answer": 1,
      "explanation": "僵尸进程早已执行完退出流程，只保留了极小的 `task_struct` 存放退出状态给父进程查询，绝不可能再响应任何信号。"
    },
    {
      "question": "为了在生产环境中不依赖猜测、直接看清某个卡死的 `D` 状态进程（PID 8899）到底卡在了内核哪一个函数上，最精准的只读命令是？",
      "options": [
        "`kill -15 8899`",
        "`cat /proc/8899/wchan` 以及 `sudo cat /proc/8899/stack`",
        "`free -h`",
        "`df -h`"
      ],
      "answer": 1,
      "explanation": "`/proc/<pid>/wchan` 直接给出进程当前阻塞的内核等待函数名，`/proc/<pid>/stack` 打印完整的内核调用栈，能瞬间定位是卡在 Ext4 日志、NFS 网络还是某把内核互斥锁上。"
    }
  ]
});
