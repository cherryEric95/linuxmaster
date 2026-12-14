window.LinuxMastery.curriculum = {
  title: "Linux 系统原理与内核精进 · 60天专家成长路线",
  version: "1.0.0",
  totalDays: 60,
  phases: [
    {
      id: "phase-1",
      number: 1,
      name: "阶段一：硬件基石、特权级与进程调度",
      range: "Day 1 – Day 10",
      subtitle: "打通从通电启动、CPU 特权级、系统调用、进程线程、CFS 调度、硬件中断到内存基石的底层闭环",
      goal: "建立完整的操作系统硬件-内核协同心智模型，理解 CPU 与内存如何被内核接管与抽象。"
    },
    {
      id: "phase-2",
      number: 2,
      name: "阶段二：虚拟内存进阶与内存子系统",
      range: "Day 11 – Day 18",
      subtitle: "深入缺页异常、mmap、内存回收、OOM Killer、NUMA 与大页机制",
      goal: "能彻底读懂 `/proc/meminfo`、`/proc/<pid>/smaps`，具备生产级内存抖动与泄漏根因分析能力。"
    },
    {
      id: "phase-3",
      number: 3,
      name: "阶段三：文件系统与块设备 I/O 栈",
      range: "Day 19 – Day 28",
      subtitle: "从 VFS 抽象层到 Ext4 日志、Page Cache 回写、零拷贝、通用块层与 io_uring",
      goal: "理解“一切皆文件”的底层结构，掌握磁盘 I/O 路径优化与高吞吐存储底层原理。"
    },
    {
      id: "phase-4",
      number: 4,
      name: "阶段四：Linux 网络协议栈全景",
      range: "Day 29 – Day 38",
      subtitle: "从网卡 DMA、Ring Buffer、NAPI、sk_buff 到 TCP 队列、epoll、Netfilter 与虚拟网络设备",
      goal: "能从抓包与内核指标精准定位丢包、延迟毛刺、连接风暴与容器网络瓶颈。"
    },
    {
      id: "phase-5",
      number: 5,
      name: "阶段五：内核并发、同步原语与 IPC",
      range: "Day 39 – Day 48",
      subtitle: "内存屏障、原子操作、Spinlock、Futex/Mutex、RCU、信号与进程间通信机制",
      goal: "理解多核 CPU 一致性挑战，洞悉高并发服务端锁竞争与无锁读写的底层权衡。"
    },
    {
      id: "phase-6",
      number: 6,
      name: "阶段六：容器底层、性能观测与专家实战",
      range: "Day 49 – Day 60",
      subtitle: "Namespace、Cgroups v2、OverlayFS、Capabilities/Seccomp、perf、ftrace 与 eBPF",
      goal: "打通现代云原生容器本质与内核级可观测性，具备独立解决复杂系统级疑难故障的能力。"
    }
  ],
  days: [
    // ===== 阶段一：Day 1-10（首批完整精写上线） =====
    { day: 1, phaseId: "phase-1", title: "从按下电源到 PID 1：Linux 系统启动全链路剖析", summary: "Reset Vector、UEFI/BIOS、GRUB2、vmlinuz 自解压、initramfs 与 systemd 如何接力把冷冰冰的硅片变成活的系统", difficulty: "基础奠基", readMinutes: 18 },
    { day: 2, phaseId: "phase-1", title: "CPU 特权级（Ring 0/3）与用户态/内核态切换真相", summary: "硬件为何需要特权环？CPL/DPL 权限校验、内核栈切换与上下文开销从何而来", difficulty: "基础奠基", readMinutes: 18 },
    { day: 3, phaseId: "phase-1", title: "系统调用全生命周期：一次 read() 背后发生了什么", summary: "从 glibc 封装、syscall 指令、MSR 寄存器、sys_call_table 到返回用户态的微秒级旅程", difficulty: "核心原理", readMinutes: 20 },
    { day: 4, phaseId: "phase-1", title: "进程、线程与 task_struct：Linux 的“轻量级进程”哲学", summary: "为何 Linux 内核里没有独立线程结构体？拆解 task_struct、mm_struct、TGID 与 clone() 标志位", difficulty: "核心原理", readMinutes: 20 },
    { day: 5, phaseId: "phase-1", title: "fork()、execve() 与写时复制（COW）的精妙设计", summary: "Unix 进程创建为何拆成两步？深入页表只读标记、缺页复制与 vfork/posix_spawn 的权衡", difficulty: "核心原理", readMinutes: 20 },
    { day: 6, phaseId: "phase-1", title: "CPU 调度器演进与 CFS 完全公平调度器", summary: "从 O(n)、O(1) 到 CFS：权重、nice 值、vruntime 虚拟运行时间、红黑树与 EEVDF 新演进", difficulty: "深入内核", readMinutes: 22 },
    { day: 7, phaseId: "phase-1", title: "硬件中断、异常与上下半部（Softirq / Workqueue）", summary: "为什么中断处理程序不能睡眠？拆解 IDT、APIC、硬中断与软中断 ksoftirqd 的分工协作", difficulty: "深入内核", readMinutes: 22 },
    { day: 8, phaseId: "phase-1", title: "进程状态机、D 状态不可中断睡眠与僵尸/孤儿进程", summary: "彻底搞懂 ps 中的 R/S/D/T/Z 状态：为什么 kill -9 杀不死 D 状态和 Z 状态进程？", difficulty: "核心原理", readMinutes: 18 },
    { day: 9, phaseId: "phase-1", title: "虚拟内存与 MMU：四级页表、TLB 与地址翻译全流程", summary: "48 位虚拟地址如何切分为 PGD/PUD/PMD/PTE？CR3 寄存器、TLB 缓存与上下文切换的隐性成本", difficulty: "深入内核", readMinutes: 24 },
    { day: 10, phaseId: "phase-1", title: "物理内存管理：伙伴系统（Buddy）、Slab 与 Page Cache", summary: "内核如何消灭外部与内部碎片？拆解 2^k 页框拆分合并、slub 对象缓存与空闲内存的真相", difficulty: "深入内核", readMinutes: 22 },

    // ===== 阶段二：Day 11-18 =====
    { day: 11, phaseId: "phase-2", title: "缺页异常（Page Fault）全景：Minor、Major 与写时复制", summary: "malloc 返回指针时并未分配物理内存！追踪 Demand Paging 按需调页的完整内核路径", difficulty: "深入内核", readMinutes: 20 },
    { day: 12, phaseId: "phase-2", title: "mmap 与 VMA（vm_area_struct）：文件映射与匿名映射", summary: "进程地址空间如何由 VMA 红黑树管理？mmap 零拷贝共享内存与动态库加载原理", difficulty: "深入内核", readMinutes: 20 },
    { day: 13, phaseId: "phase-2", title: "glibc malloc 底层原理：brk、mmap 与 ptmalloc Arena", summary: "为什么 free() 后进程 RSS 不下降？拆解堆顶收缩条件与内存碎片成因", difficulty: "深入内核", readMinutes: 20 },
    { day: 14, phaseId: "phase-2", title: "内存回收机制：双链 LRU、水位线与 kswapd 后台回收", summary: "直接内存回收为何会引发应用卡顿？理解 Active/Inactive LRU 与 swappiness 权衡", difficulty: "专家进阶", readMinutes: 22 },
    { day: 15, phaseId: "phase-2", title: "OOM Killer 触发与选杀算法：oom_score_adj 详解", summary: "系统内存耗尽时内核如何自救？解读 dmesg 中的 OOM 日志与容器内存限额 OOM", difficulty: "核心原理", readMinutes: 18 },
    { day: 16, phaseId: "phase-2", title: "NUMA 架构与跨节点访存代价", summary: "多路服务器为何会出现“还有空闲内存却发生 Swap”？zone_reclaim 与 numactl 原理", difficulty: "专家进阶", readMinutes: 20 },
    { day: 17, phaseId: "phase-2", title: "HugePages 与透明大页（THP）：降低 TLB Miss 的双刃剑", summary: "2MB/1GB 大页如何减少页表层级？为何数据库常建议关闭 THP 的内存整理卡顿", difficulty: "专家进阶", readMinutes: 18 },
    { day: 18, phaseId: "phase-2", title: "内存指标实战剖析：VSS / RSS / PSS / USS 与 smaps", summary: "彻底告别看不懂 free 和 top 的困扰，精准区分真实内存占用与共享页缓存", difficulty: "实战精通", readMinutes: 20 },

    // ===== 阶段三：Day 19-28 =====
    { day: 19, phaseId: "phase-3", title: "VFS 虚拟文件系统：superblock、inode、dentry 与 file", summary: "Linux 如何用一套统一接口兼容 Ext4、XFS、NFS 与 /proc？四大核心对象关系全图解", difficulty: "核心原理", readMinutes: 22 },
    { day: 20, phaseId: "phase-3", title: "文件描述符表、硬链接与软链接的内核数据结构差异", summary: "为什么删除正在写入的日志文件，磁盘空间却没有释放？彻底理解引用计数与 unlink", difficulty: "核心原理", readMinutes: 18 },
    { day: 21, phaseId: "phase-3", title: "Ext4 磁盘布局、Extent 树与 Journaling 日志崩溃恢复", summary: "断电为何不丢文件系统结构？拆解块组描述符、位图、Extent 与 Journal 提交阶段", difficulty: "深入内核", readMinutes: 22 },
    { day: 22, phaseId: "phase-3", title: "Page Cache 与脏页回写（Dirty Page Writeback）", summary: "write() 返回成功数据真的落盘了吗？fsync、fdatasync、pdflush 与脏页比例参数剖析", difficulty: "深入内核", readMinutes: 20 },
    { day: 23, phaseId: "phase-3", title: "Buffered I/O、Direct I/O 与零拷贝（sendfile / splice）", summary: "传统 read+write 为何产生 4 次拷贝与 4 次上下文切换？拆解 DMA 与零拷贝加速本质", difficulty: "深入内核", readMinutes: 20 },
    { day: 24, phaseId: "phase-3", title: "Linux 通用块层（Block Layer）与 bio 请求合并", summary: "从文件系统块到磁盘扇区：bio 结构体、request 队列与 blk-mq 多队列架构", difficulty: "专家进阶", readMinutes: 22 },
    { day: 25, phaseId: "phase-3", title: "I/O 调度器演进：CFQ、Deadline、BFQ 与 NVMe 的 none", summary: "为什么机械硬盘需要电梯算法而 NVMe SSD 更适合 mq-deadline 或 none？", difficulty: "核心原理", readMinutes: 18 },
    { day: 26, phaseId: "phase-3", title: "异步 I/O 革命：Linux AIO 的缺陷与 io_uring 双环形队列", summary: "SQ/CQ 共享内存环如何实现无系统调用提交 I/O？揭秘新一代高性能异步引擎", difficulty: "专家进阶", readMinutes: 24 },
    { day: 27, phaseId: "phase-3", title: "/proc、sysfs 与 debugfs：内核态到用户态的透视窗", summary: "为什么 /proc 里的文件大小是 0 却能读出内容？揭秘 seq_file 与内核对象模型 kobject", difficulty: "核心原理", readMinutes: 18 },
    { day: 28, phaseId: "phase-3", title: "磁盘 I/O 性能排查实战：iostat、iowait 与队列深度", summary: "理解 await、%util 在多队列 SSD 上的陷阱，定位慢盘、脏页突发与随机写放大", difficulty: "实战精通", readMinutes: 20 },

    // ===== 阶段四：Day 29-38 =====
    { day: 29, phaseId: "phase-4", title: "Linux 网络收包全路径：DMA、Ring Buffer 与 NAPI 轮询", summary: "一个以太网帧抵达网口后，如何穿越硬中断、NET_RX_SOFTIRQ 进入协议栈？", difficulty: "深入内核", readMinutes: 24 },
    { day: 30, phaseId: "phase-4", title: "协议栈心脏：sk_buff 零拷贝头指针移动设计", summary: "head / data / tail / end 四指针如何让各层协议免去反复内存复制？", difficulty: "深入内核", readMinutes: 20 },
    { day: 31, phaseId: "phase-4", title: "Socket 层与 VFS 的融合：为什么 Socket 也是文件描述符", summary: "sock、socket、inet_sock 三层结构关系与发送/接收缓冲区内核调优", difficulty: "核心原理", readMinutes: 20 },
    { day: 32, phaseId: "phase-4", title: "TCP 三次握手内核实现：SYN 半连接队列与 Accept 全连接队列", summary: "高并发建连失败与 SYN Flood 防御：tcp_max_syn_backlog、somaxconn 与 syncookies", difficulty: "深入内核", readMinutes: 22 },
    { day: 33, phaseId: "phase-4", title: "TCP 四次挥手、TIME_WAIT 与连接复用真相", summary: "为什么需要 2MSL？tw_reuse 与 tw_recycle 踩坑史及端口耗尽治理", difficulty: "核心原理", readMinutes: 20 },
    { day: 34, phaseId: "phase-4", title: "TCP 滑动窗口、延迟确认与拥塞控制（CUBIC / BBR）", summary: "Nagle 算法与 Delayed ACK 碰撞为何导致 40ms 延迟？BBR 基于带宽延迟积的革新", difficulty: "专家进阶", readMinutes: 22 },
    { day: 35, phaseId: "phase-4", title: "I/O 多路复用深度剖析：select、poll 与 epoll 红黑树+就绪链表", summary: "epoll 为何支撑百万并发？剖析回调机制 ep_poll_callback、LT 与 ET 边缘触发", difficulty: "深入内核", readMinutes: 24 },
    { day: 36, phaseId: "phase-4", title: "Netfilter 5 大 Hook 点：iptables、conntrack 与 nftables", summary: "数据包在路由前后如何穿越 PREROUTING/INPUT/FORWARD/OUTPUT/POSTROUTING 与 NAT？", difficulty: "深入内核", readMinutes: 22 },
    { day: 37, phaseId: "phase-4", title: "虚拟网络设备全景：veth pair、Linux Bridge、TUN/TAP 与 VXLAN", summary: "彻底看透 Docker 与 Kubernetes Pod 之间跨宿主机通信的底层数据包流转", difficulty: "深入内核", readMinutes: 22 },
    { day: 38, phaseId: "phase-4", title: "网络抖动与丢包排查体系：从 ss、netstat 到 dropwatch", summary: "构建分层次网络丢包排查清单：网卡队列溢出、conntrack 表满、软中断打满与重传", difficulty: "实战精通", readMinutes: 20 },

    // ===== 阶段五：Day 39-48 =====
    { day: 39, phaseId: "phase-5", title: "多核并发基石：CPU 缓存一致性（MESI）与伪共享（False Sharing）", summary: "为什么多核多线程写相邻变量反而更慢？深入 L1/L2 Cache Line 与缓存对齐", difficulty: "深入内核", readMinutes: 22 },
    { day: 40, phaseId: "phase-5", title: "指令重排、Store Buffer 与内存屏障（Memory Barrier）", summary: "为什么代码顺序写，多核却能读到“不可能”的结果？理解 smp_mb / acquire-release", difficulty: "专家进阶", readMinutes: 24 },
    { day: 41, phaseId: "phase-5", title: "原子操作与自旋锁（Spinlock / Queued Spinlock）", summary: "总线锁、缓存锁（LOCK 前缀）与 Ticket/MCS 队列自旋锁如何避免多核缓存乒乓", difficulty: "深入内核", readMinutes: 20 },
    { day: 42, phaseId: "phase-5", title: "Mutex 与 Futex（快速用户态互斥锁）精妙设计", summary: "无竞争时零系统调用！拆解 Futex 在用户态 CAS 与内核态等待队列的协同机制", difficulty: "深入内核", readMinutes: 22 },
    { day: 43, phaseId: "phase-5", title: "RCU（Read-Copy-Update）：Linux 内核无锁读的终极武器", summary: "读多写少场景如何做到读端近乎零开销？理解宽限期（Grace Period）与静止状态", difficulty: "专家进阶", readMinutes: 24 },
    { day: 44, phaseId: "phase-5", title: "内核抢占（Preemption）、实时内核（PREEMPT_RT）与死锁检测", summary: "为什么内核态也能被抢占？理解自旋锁关抢占、优先级反转与 Lockdep 机制", difficulty: "专家进阶", readMinutes: 20 },
    { day: 45, phaseId: "phase-5", title: "Linux 信号（Signal）机制：异步递送与用户栈帧重构", summary: "SIGTERM 与 SIGKILL 的本质区别：信号位图 pending、内核返回前跳转信号处理函数", difficulty: "核心原理", readMinutes: 20 },
    { day: 46, phaseId: "phase-5", title: "管道（Pipe）与 FIFO：基于内存环形页缓冲的流式通信", summary: "Shell 中 `a | b` 的内核真相：fd 重定向、原子写阈值 PIPE_BUF 与 SIGPIPE", difficulty: "核心原理", readMinutes: 18 },
    { day: 47, phaseId: "phase-5", title: "共享内存（shm / tmpfs）与信号量：极速 IPC 的原理与同步", summary: "System V 与 POSIX 共享内存如何映射到多进程页表？为何它是最快的 IPC", difficulty: "核心原理", readMinutes: 18 },
    { day: 48, phaseId: "phase-5", title: "Unix Domain Socket 与 Netlink：内核与用户态的高效对话", summary: "本地服务为何首选 UDS？Netlink 如何实现 iproute2 与内核网络子系统的双向通信", difficulty: "深入内核", readMinutes: 18 },

    // ===== 阶段六：Day 49-60 =====
    { day: 49, phaseId: "phase-6", title: "Namespace 六大隔离机制：容器并非“轻量级虚拟机”", summary: "PID、NET、MNT、UTS、IPC、USER Namespace 如何在同一内核里构造隔离视图", difficulty: "核心原理", readMinutes: 22 },
    { day: 50, phaseId: "phase-6", title: "Cgroups v1 与 v2：CPU 限流（CFS Quota）、内存控制与 PSI", summary: "为何容器限核会导致响应毛刺（CPU Throttling）？详解 Cgroup v2 统一层级与压力阻塞信息", difficulty: "深入内核", readMinutes: 22 },
    { day: 51, phaseId: "phase-6", title: "OverlayFS 联合文件系统：容器镜像分层与 Copy-up 原理", summary: "lowerdir / upperdir / merged 如何让百个容器秒级共享只读基础镜像？", difficulty: "深入内核", readMinutes: 20 },
    { day: 52, phaseId: "phase-6", title: "Linux 安全基石：Capabilities、Seccomp-BPF 与 LSM", summary: "打破非 root 即普通用户的二元权限，精细裁剪系统调用面构建容器纵深防御", difficulty: "深入内核", readMinutes: 20 },
    { day: 53, phaseId: "phase-6", title: "系统性能分析方法论：USE 方法、RED 方法与负载 Load Average 真相", summary: "Linux Load Average 为何把 D 状态算进去？建立科学的自顶向下定位框架", difficulty: "实战精通", readMinutes: 20 },
    { day: 54, phaseId: "phase-6", title: "perf 与火焰图（Flame Graph）：PMU 硬件采样与堆栈回溯", summary: "如何在几乎不影响线上的情况下，精准揪出吃掉 80% CPU 的热点内核/用户函数？", difficulty: "实战精通", readMinutes: 22 },
    { day: 55, phaseId: "phase-6", title: "ftrace 与 tracepoints：零侵入追踪内核函数执行链路", summary: "内核源码编译期预埋的 mcount/fentry 魔法：动态热插拔函数追踪器原理", difficulty: "专家进阶", readMinutes: 20 },
    { day: 56, phaseId: "phase-6", title: "eBPF 架构深度解析：字节码、Verifier 安全验证器与 JIT", summary: "无需写内核模块、永不崩溃内核的可编程扩展革命：Map、kprobe、tracepoint 与 XDP", difficulty: "专家进阶", readMinutes: 24 },
    { day: 57, phaseId: "phase-6", title: "专家实战（一）：CPU 软中断打满与 Load 飙高根因剖析", summary: "综合运用调度器、中断与火焰图知识，还原真实线上高负载案例的排查推理过程", difficulty: "实战精通", readMinutes: 20 },
    { day: 58, phaseId: "phase-6", title: "专家实战（二）：容器频繁 OOM 与 Page Cache 抖动剖析", summary: "综合虚拟内存、Cgroups 与 LRU 回收机制，彻底解决容器内存监控与真实占用的差异", difficulty: "实战精通", readMinutes: 20 },
    { day: 59, phaseId: "phase-6", title: "专家实战（三）：高并发微服务偶发 40ms/200ms 延迟毛刺追踪", summary: "串联 TCP 协议栈、epoll、CFS Throttling 与磁盘脏页阻塞的多维度根因排查", difficulty: "实战精通", readMinutes: 22 },
    { day: 60, phaseId: "phase-6", title: "从学习者到 Linux 专家：源码阅读指南与持续演进地图", summary: "如何高效阅读 Linux Kernel 源码（Bootlin/cscope）、跟踪 LWN 与搭建 QEMU 内核调试环境", difficulty: "专家进阶", readMinutes: 20 }
  ]
};
