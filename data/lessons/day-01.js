window.__LM_REGISTER_LESSON__({
  "day": 1,
  "phaseId": "phase-1",
  "phaseName": "阶段一：硬件基石、特权级与进程调度",
  "title": "从按下电源到 PID 1：Linux 系统启动全链路剖析",
  "subtitle": "揭开电脑通电后最初几秒的黑盒——一块刚通电、内存空空如也的硅片，如何一步步接力把 Linux 内核与成百上千个服务唤醒？",
  "difficulty": "基础奠基",
  "readMinutes": 18,
  "tags": ["Reset Vector", "UEFI/BIOS", "GRUB2", "vmlinuz", "initramfs", "PID 1"],
  "keyTakeaways": [
    "CPU 上电瞬间并不知道磁盘和操作系统存在，它只死板地从硬件写死的 Reset Vector（x86 为 0xFFFFFFF0）取第一条指令。",
    "启动本质是一场「接力引导（Bootstrapping）」：固件初始化内存 → Bootloader 加载内核与 initramfs → 内核初始化硬件与调度器 → 用户态 PID 1 接管世界。",
    "initramfs 解决的是经典的「鸡生蛋」难题：内核需要先有驱动才能挂载加密/LVM/NVMe 根磁盘，而驱动又在磁盘上。"
  ],
  "sections": [
    {
      "id": "intuition",
      "kicker": "01 · 零门槛直觉与心智模型",
      "title": "为什么电脑开机不能“一步到位”直接运行 Linux？",
      "blocks": [
        {
          "type": "p",
          "text": "想象你要在一座刚通电、漆黑一片的巨型工厂里开工。总控室的调度软件（Linux 内核）其实锁在地下三层的保险柜（SSD 磁盘的某个文件系统分区）里。刚合上电闸的那一毫秒，电梯还没通电，照明没亮，甚至连保险柜怎么开锁（NVMe/Ext4 驱动）的说明书都锁在保险柜里面。"
        },
        {
          "type": "callout",
          "variant": "analogy",
          "title": "核心心智模型：四棒「接力赛」（Bootstrapping）",
          "text": "计算机启动的英文叫 **Boot**（源自 *pull oneself up by one's bootstraps*，拽着自己的鞋带把自己提起来）。因为最开始 CPU 一无所知，只能靠**“小而硬编码的程序加载大而灵活的程序”**，一棒接一棒把权限移交给下一棒：主板固件（UEFI/BIOS）→ 引导加载器（GRUB2）→ Linux 内核 + 临时内存盘（initramfs）→ 用户态大管家（PID 1 systemd）。"
        },
        {
          "type": "diagram",
          "id": "day1-boot-chain",
          "caption": "图 1-1：Linux 从硬件上电复位到 PID 1 systemd 拉起用户空间的完整六阶段接力链路。"
        }
      ]
    },
    {
      "id": "deep-dive",
      "kicker": "02 · 核心原理层层拆解",
      "title": "六个关键阶段，每一步都在解决什么工程问题？",
      "blocks": [
        {
          "type": "p",
          "text": "理解系统启动，千万不要死背名词，而要追问：**如果砍掉这一步，系统会怎么死？**"
        },
        {
          "type": "list",
          "ordered": true,
          "items": [
            "**阶段 1：CPU 复位与 Reset Vector** —— 主板供电稳定后发出 `Power Good` 信号，CPU 硬件逻辑强制把指令指针设为固定物理地址（x86 架构为 `0xFFFFFFF0`）。主板芯片组把这段地址直接映射到主板上的 SPI NOR Flash 固件芯片里，因此 CPU 无需内存就能执行第一条跳转指令。",
            "**阶段 2：UEFI / BIOS 与 POST 自检** —— 固件唤醒内存控制器、初始化 DRAM（没有这一步，几十 GB 内存根本不能读写！）、扫描 PCIe 显卡与存储设备，并生成一张**物理内存布局图（E820 / UEFI Memory Map）**告诉后续内核“哪些地址是可用内存，哪些是硬件保留区”。现代 UEFI 直接读取 GPT 磁盘上的 FAT32 格式 **ESP 分区**（`/boot/efi`），摆脱了老式 BIOS MBR 仅 446 字节引导代码和 2TB 磁盘上限的枷锁。",
            "**阶段 3：Bootloader（GRUB2）** —— UEFI 可以直接启动内核（EFI Stub），但在生产环境我们通常经过 GRUB2：它懂多种文件系统（Ext4/XFS/Btrfs），允许你选择不同版本内核、传递内核启动参数（如 `root=UUID=...`、`console=ttyS0`、`quiet`），最关键的是它把压缩内核镜像 `vmlinuz` 和临时根文件系统 `initramfs` 从磁盘搬进内存。",
            "**阶段 4：vmlinuz 自解压与 `start_kernel()`** —— `vmlinuz` 头部附带一小段解压代码，把自己解压到物理内存并切入 64 位长模式（Long Mode），开启分页，然后跳入 Linux 内核最著名的 C 语言总入口 `start_kernel()`（位于 `init/main.c`）。在这里，中断向量表（IDT）、页表与伙伴内存分配器、CFS 调度器、VFS 虚拟文件系统依次苏醒。",
            "**阶段 5：`initramfs` 破解「鸡生蛋」难题** —— Linux 内核为了保持通用精简，不可能把全球上千种 RAID 卡、NVMe、加密卷（LUKS）、LVM、网络启动驱动全编死在内核本体里。于是内核先挂载 GRUB2 提前放进内存的 `initramfs`（本质是一个 cpio 压缩包解压成的内存盘 tmpfs），运行里面的微型初始化脚本加载磁盘驱动、解密硬盘、找到真正的根分区（如 `/dev/nvme0n1p2`），然后用 `switch_root` 原子切换到真根分区并释放临时内存！",
            "**阶段 6：PID 0、PID 1 与 PID 2 的诞生** —— `start_kernel()` 末尾进入 `rest_init()`：最初的内核执行流变成 **PID 0（swapper / idle 线程）**，以后没任务跑时 CPU 就靠它休眠省电；它派生出 **PID 1（`kernel_init`）** 和 **PID 2（`kthreadd` 内核线程之父）**。随后 PID 1 完成挂载后，执行 `execve(\"/sbin/init\")`（现代发行版多软链到 `/lib/systemd/systemd`），正式从 Ring 0 降权进入 Ring 3，成为所有用户态进程的唯一老祖宗！"
          ]
        },
        {
          "type": "table",
          "headers": ["对比维度", "传统 Legacy BIOS + MBR", "现代 UEFI + GPT"],
          "rows": [
            ["启动时 CPU 模式", "16 位实模式（仅可寻址 1MB）", "原生 32/64 位保护/长模式"],
            ["磁盘分区限制", "MBR 最多 4 主分区，最大 2TB", "GPT 支持 128+ 分区，突破 ZB 级"],
            ["引导存放位置", "磁盘前 512 字节扇区（446B 代码）", "独立 FAT32 分区 ESP（`/boot/efi/EFI/`）"],
            ["安全性", "无签名校验，易遭 Bootkit 篡改", "原生支持 Secure Boot 签名链校验"]
          ]
        }
      ]
    },
    {
      "id": "simulator",
      "kicker": "03 · 交互式原理实验室",
      "title": "亲手推进每一步启动移交",
      "blocks": [
        {
          "type": "p",
          "text": "点击下方「下一步」或直接点击任意阶段卡片，观察 CPU 运行模式、当前控制者与内存状态在开机几秒内的完整演进。"
        },
        {
          "type": "simulator",
          "id": "boot-stepper"
        }
      ]
    },
    {
      "id": "kernel-view",
      "kicker": "04 · 内核源码与底层视角",
      "title": "俯瞰 Linux 内核心脏：init/main.c 中的 start_kernel()",
      "blocks": [
        {
          "type": "p",
          "text": "当你以后阅读 Linux 内核源码时，`init/main.c` 中的 `start_kernel()` 就是整个操作系统的“总装车间”。下面是一段精简提炼的真实启动主干逻辑，你可以清晰看到各子系统的依赖顺序："
        },
        {
          "type": "code",
          "lang": "c",
          "title": "linux/init/main.c（精简核心调用链）",
          "code": "asmlinkage __visible void __init __no_sanitize_address start_kernel(void)\n{\n    setup_arch(&command_line);   // 1. 解析架构特性、E820物理内存布局、cmdline参数\n    mm_core_init();              // 2. 初始化伙伴系统、Slab分配器，接管全部物理内存\n    sched_init();                // 3. 初始化各 CPU 核心的运行队列与 CFS 调度器\n    trap_init();                 // 4. 初始化 CPU 异常与中断向量表 (IDT)\n    init_IRQ();                  // 5. 初始化硬件中断控制器 (APIC)\n    time_init();                 // 6. 启动时钟源，调度器从此有了“心跳”\n    vfs_caches_init();           // 7. 初始化 VFS 虚拟文件系统与 dentry/inode 缓存\n    rest_init();                 // 8. 创建 PID 1 (kernel_init) 与 PID 2 (kthreadd)\n}\n\nstatic noinline void __ref rest_init(void)\n{\n    kernel_thread(kernel_init, NULL, CLONE_FS);   // 诞生 PID 1 -> 最终 execve /sbin/init\n    kernel_thread(kthreadd, NULL, CLONE_FS);      // 诞生 PID 2 -> 孵化所有内核线程\n    cpu_startup_entry(CPUHP_ONLINE);              // 当前执行流(PID 0) 永远成为 idle 线程\n}"
        },
        {
          "type": "callout",
          "variant": "info",
          "title": "WSL2 用户的特别视角",
          "text": "你在 Windows 上使用 WSL2 时，它运行在一个轻量级 Hyper-V 虚拟机中：它跳过了耗时的物理 BIOS/UEFI 和 GRUB2，由 Hyper-V 直接把 Microsoft 编译的 Linux 内核镜像注入内存并启动，随后由微软定制的 `/init` 作为早期 PID 1 完成与 Windows 的互操作桥接，再拉起发行版内的 `systemd` —— 这正是 WSL2 能实现 **1 秒级冷启动**的根本原因！"
        }
      ]
    }
  ],
  "lab": {
    "title": "在 WSL / Linux 终端亲眼验证系统启动痕迹",
    "intro": "以下全部为安全只读命令，你可以直接在 WSL2 或任意 Linux 终端中运行，把刚才的理论与真实系统逐一对应：",
    "steps": [
      {
        "title": "1. 查看本次开机传递给内核的启动参数",
        "command": "cat /proc/cmdline",
        "explain": "你会看到 GRUB2（或 WSL2 引导器）传给内核的完整参数，例如 `initrd=...`、`root=...` 或 WSL2 的 `panic=-1` 等选项。"
      },
      {
        "title": "2. 查看内核启动最早期的硬件与内存初始化日志",
        "command": "dmesg | head -n 35",
        "explain": "注意开头带 `[ 0.000000]` 时间戳的行：里面能直接看到内核版本、BIOS/UEFI 提供的 `BIOS-e820` 物理内存分布表和命令行参数。"
      },
      {
        "title": "3. 观察 PID 1 与 PID 2 两大进程树祖先",
        "command": "ps -ef | head -n 15",
        "explain": "观察 `PPID=0` 的进程：通常只有 PID 1（用户态祖先 `systemd` 或 `/init`）和 PID 2（`[kthreadd]`，所有方括号内核线程的父进程）。PID 0（idle）不出现在常规 ps 列表中。"
      },
      {
        "title": "4. （若启用了 systemd）测量开机各阶段耗时",
        "command": "systemd-analyze && systemd-analyze blame | head -n 10",
        "explain": "它精确拆解了 firmware + loader + kernel + userspace 各自花了多少毫秒，是线上排查“服务器开机慢”的首选武器。"
      }
    ]
  },
  "pitfalls": [
    {
      "myth": "误区：内核刚启动时就已经能直接读写 `/etc/fstab` 和磁盘上的普通文件了。",
      "truth": "真相：在挂载根文件系统之前，磁盘驱动甚至还没加载。内核必须先靠内存里的 `initramfs` 加载存储/加密/LVM 驱动并挂载真正的根分区，之后才能看到 `/etc`。"
    },
    {
      "myth": "误区：PID 1 是内核创建的第一个任务。",
      "truth": "真相：最早存在的是静态定义的 PID 0（`init_task` / swapper）。PID 0 完成早期初始化后，才在 `rest_init()` 中创建出 PID 1 和 PID 2。"
    }
  ],
  "flashcards": [
    {
      "q": "为什么现代 Linux 启动大多需要 initramfs，而不是直接让内核挂载磁盘根分区？",
      "a": "为了解决「鸡生蛋」的驱动依赖问题：根分区可能位于 NVMe、RAID、LVM、加密卷（LUKS）或网络存储上，将所有驱动都静态编入内核会使镜像过于臃肿；initramfs 由 Bootloader 提前读入内存，作为临时根文件系统加载必要模块并解锁挂载真根分区，然后 switch_root 释放自身。"
    },
    {
      "q": "Linux 启动后 PID 0、PID 1、PID 2 分别承担什么职责？",
      "a": "PID 0（swapper/idle）负责早期内核启动，之后成为空闲循环线程让 CPU 休眠省电；PID 1（kernel_init → /sbin/init）成为所有用户态进程的祖先并负责孤儿进程收尸；PID 2（kthreadd）是所有内核线程（如 ksoftirqd、kswapd）的统一父进程。"
    }
  ],
  "quiz": [
    {
      "question": "某台 Linux 服务器把根分区放在了 LUKS 加密的 LVM 逻辑卷上。开机时内核报错 `Unable to mount root fs on unknown-block(0,0)`（Kernel Panic）。最可能缺失或损坏的环节是？",
      "options": [
        "主板 CMOS 电池没电导致 Reset Vector 丢失",
        "initramfs 镜像损坏、缺失或未打包对应存储/LVM/LUKS 模块",
        "systemd 的 sshd.service 配置语法错误",
        "用户态 /etc/profile 环境变量异常"
      ],
      "answer": 1,
      "explanation": "根分区挂载失败发生在进入用户态 systemd 之前。对于 LVM/LUKS/复杂磁盘架构，必须由 initramfs 提供解密与卷管理驱动；若 initramfs 丢失或缺少驱动模块，内核就找不到真实根设备而直接 Kernel Panic。"
    },
    {
      "question": "关于 Linux 启动过程中的 PID 0、PID 1、PID 2，下列说法完全正确的是？",
      "options": [
        "PID 1 永远运行在 Ring 0 内核态以管理硬件",
        "PID 0 在启动完成后会被彻底销毁释放",
        "PID 1 最初作为内核线程启动，随后通过 execve 变身为 Ring 3 用户态的 /sbin/init",
        "PID 2 是用户终端 Bash 的直接父进程"
      ],
      "answer": 2,
      "explanation": "PID 1 由 PID 0 通过 kernel_thread(kernel_init) 创建，在挂载完根文件系统后执行 execve('/sbin/init') 切入用户态 Ring 3；PID 0 不会销毁，而是永远作为每核的 idle 线程存在。"
    },
    {
      "question": "相比传统 Legacy BIOS + MBR，现代 UEFI + GPT 引导机制带来的核心底层优势不包括哪一项？",
      "options": [
        "支持大于 2TB 的启动磁盘和超过 4 个主分区",
        "原生在保护/长模式下运行，可直接读取 FAT32 ESP 分区中的引导文件",
        "支持 Secure Boot 对引导链进行密码学签名校验",
        "完全替代了 Linux 内核的 CFS 进程调度器和虚拟内存管理"
      ],
      "answer": 3,
      "explanation": "UEFI 只负责硬件初始化和把控制权交给 Bootloader/内核（ExitBootServices 后基本退出舞台），进程调度与虚拟内存完全由 Linux 内核自身接管。"
    }
  ]
});
