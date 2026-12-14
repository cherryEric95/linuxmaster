window.__LM_REGISTER_LESSON__({
  "day": 10,
  "phaseId": "phase-1",
  "phaseName": "阶段一：硬件基石、特权级与进程调度",
  "title": "物理内存管理：伙伴系统（Buddy）、Slab 与 Page Cache",
  "subtitle": "Linux 拿到 64GB 物理内存条后，如何既能给驱动分配连续大块内存（消灭外部碎片），又能给内核对象分配几十字节小块（消灭内部碎片），还把剩余内存变成加速神器？",
  "difficulty": "深入内核",
  "readMinutes": 22,
  "tags": ["伙伴系统", "Buddy", "SLUB", "Slab", "Page Cache", "free -h"],
  "keyTakeaways": [
    "物理内存管理的头号敌人是**内存碎片**：Linux 用**伙伴系统（Buddy Allocator）**管 4KB 页级大块以消灭**外部碎片**，再在上面叠一层 **SLUB/Slab 分配器**管小对象以消灭**内部碎片**。",
    "伙伴系统维护 `Order 0 (4KB)` ~ `Order 10 (4MB)` 共 11 条空闲链表：申请不够就折半分裂，释放时检查二进制“伙伴”若空闲就自动合并成更大连续块！",
    "Linux 的核心哲学是**“空闲内存就是浪费”**——多余物理内存会自动充当 **Page Cache** 缓存磁盘文件。判断服务器内存是否吃紧，**绝不能看 `free`，而必须看 `available`！**"
  ],
  "sections": [
    {
      "id": "intuition",
      "kicker": "01 · 零门槛直觉与心智模型",
      "title": "为什么“free 内存只剩 200MB”往往不是内存泄漏，而是 Linux 在帮你加速？",
      "blocks": [
        {
          "type": "p",
          "text": "无数新人运维和开发刚上线服务跑了一天，敲完 `free -h` 吓出一身冷汗：“16GB 内存，`free` 只剩 180MB 了，是不是内存泄漏要崩了？！” —— 结果一看旁边的 `buff/cache` 占了 11GB，`available` 还有 11.2GB，系统稳如泰山。"
        },
        {
          "type": "callout",
          "variant": "analogy",
          "title": "批发仓库（Buddy）+ 零配件分格盒（SLUB）+ 顺手热菜柜（Page Cache）",
          "text": "Linux 管理物理内存就像管理一座顶级物流中心：\n• **伙伴系统（Buddy）**是整托盘批发仓，只按 1/2/4/8... 个 4KB 整页批发，退货时相邻同规格托盘会自动拼回大货位；\n• **SLUB 分配器**向 Buddy 进一整箱 4KB 页，拆成一格一格的精确尺寸小盒子（如专装 `inode`、`dentry`、`task_struct`），省得申请 64 字节却浪费整整 4096 字节！\n• **Page Cache**则是把暂时空着的货架全都用来顺手缓存刚刚读过的磁盘热文件——一旦业务程序真要申请内存，内核一毫秒就能清空干净的 Page Cache 腾出货架！"
        },
        {
          "type": "diagram",
          "id": "day10-phys-mem",
          "caption": "图 10-1：Linux 物理内存三层管理架构——底层 struct page 页框数组 → 中层伙伴系统 → 上层 SLUB、用户匿名页与 Page Cache。"
        }
      ]
    },
    {
      "id": "deep-dive",
      "kicker": "02 · 核心原理深度剖析",
      "title": "伙伴系统算法、SLUB 缓存与 `free -h` 终极解密",
      "blocks": [
        {
          "type": "list",
          "ordered": true,
          "items": [
            "**什么是外部碎片 vs 内部碎片？** —— **外部碎片**：总空闲内存还有 10MB，但全被切成不连续的 4KB 碎片，导致网卡驱动想申请 16KB 物理连续内存失败；**内部碎片**：内核对象 `dentry` 只有 192 字节，如果直接给它分 1 个 4KB 页，剩下的 3904 字节全浪费在块内部了！",
            "**伙伴系统（Buddy Allocator）如何消灭外部碎片？** —— 内核为每个管理区（如 `ZONE_NORMAL`）准备了 11 条空闲链表：`Order 0` 存 1 页（4KB）、`Order 1` 存 2 页（8KB）... `Order 10` 存 1024 页（4MB）。申请 `2^k` 页时，若第 `k` 条链表空了，就去 `k+1` 找一块**折半分裂**（一半交付，另一半挂进 `k` 链表）；释放时，计算它的**二进制伙伴页号 `buddy_pfn = pfn ^ (1 << order)`**，若伙伴正好也空闲，立即合并升阶进 `k+1` 链表，递归往上合并！",
            "**SLUB 分配器（现代 Linux 默认 Slab 实现）的两大绝技** —— ① **极低内部碎片**：为常见内核结构体建立专用对象池（`kmem_cache`），如 `dentry` 池、`inode_cache` 池、`task_struct` 池，以及通用 2 的幂次 `kmalloc-32/64/128...` 池；② **对象复用免重复构造**：释放一个高频创建销毁的对象时，不归还给伙伴系统，留在每 CPU 无锁缓存里，下次分配几乎零开销且 L1 缓存温热！",
            "**Page Cache（文件页缓存）与 `available` 的真相** —— 因为内存读写速度比 SSD 快成百上千倍，Linux 把一切未被进程占用的物理内存都自动借来缓存磁盘文件块（`buff/cache`）。其中干净（与磁盘一致）的页缓存和可回收的 Slab（`SReclaimable`，如 dentry/inode 缓存）在应用程序需要内存时可被内核瞬间回收！因此 **`available ≈ free + 可回收的 Page Cache + SReclaimable - 水位线保留`** —— 它才是你真正还能分配给业务的可用内存！"
          ]
        },
        {
          "type": "table",
          "headers": ["内存分配需求", "使用的内核接口 / 机制", "物理地址是否连续？", "适用场景"],
          "rows": [
            ["按整页申请大块", "`alloc_pages(gfp, order)`（伙伴系统）", "**连续**", "页表页、内核栈、DMA 缓冲、SLUB 进货"],
            ["内核小对象（几十 B ~ 几 KB）", "`kmalloc()` / `kmem_cache_alloc()`（SLUB）", "**连续**", "高频内核数据结构（`sk_buff`、`inode`、`dentry`）"],
            ["超大内核缓冲区（几 MB 以上）", "`vmalloc()`", "**仅虚拟连续，物理可零散！**", "加载内核模块、超大哈希表（避开物理连续碎片限制）"]
          ]
        }
      ]
    },
    {
      "id": "simulator",
      "kicker": "03 · 交互式原理实验室",
      "title": "亲手操作伙伴系统：观察折半分裂与二进制伙伴自动合并",
      "blocks": [
        {
          "type": "p",
          "text": "试着连续点击「申请 1页」「申请 2页」「申请 4页」，观察 16 页完整内存池如何一层层折半分裂；然后再依次点击释放已分配的块，看看只有**真正的二进制伙伴**都空闲时才会触发合并！"
        },
        {
          "type": "simulator",
          "id": "buddy-allocator"
        }
      ]
    },
    {
      "id": "kernel-view",
      "kicker": "04 · 职场实战：别把 `echo 3 > /proc/sys/vm/drop_caches` 当成日常运维习惯！",
      "title": "手动清理 Page Cache 到底在干嘛？",
      "blocks": [
        {
          "type": "callout",
          "variant": "pitfall",
          "title": "常见生产踩坑警告",
          "text": "很多团队看到监控里 `free` 变少，就写了个 crontab 每小时执行 `echo 3 > /proc/sys/vm/drop_caches` 强制清空 Page Cache 和 Slab 缓存——**这往往会直接引发线上数据库和接口延迟暴涨！** 因为刚把热点文件和目录项缓存全踢出内存，下一秒所有业务请求被迫全部穿透到慢速磁盘重新读盘，造成剧烈的 I/O 尖峰。正常情况下完全应该把内存回收交给内核的 `kswapd` 自动按需处理；`drop_caches` 只用于性能压测前消除冷热缓存干扰或特定排障！"
        }
      ]
    }
  ],
  "lab": {
    "title": "亲手体检你的 Linux 伙伴系统、SLUB 与 Page Cache",
    "intro": "执行以下 3 条只读命令，彻底打通你对 Linux 物理内存观测的任督二脉：",
    "steps": [
      {
        "title": "1. 读懂 `free -h` 中真正关键的 `available` 与 `buff/cache`",
        "command": "free -h",
        "explain": "对照 `Mem:` 行：`used` 是进程真实占用的不可轻易回收部分，`buff/cache` 是页缓存与可回收 Slab，`available` 才是评估“还剩多少内存能用”的黄金指标！"
      },
      {
        "title": "2. 直接查看伙伴系统 11 条阶数链表的真实空闲块分布（排查外部碎片神器！）",
        "command": "cat /proc/buddyinfo",
        "explain": "从左到右 11 列依次对应 `Order 0 (4KB)` 到 `Order 10 (4MB)` 当前剩下的空闲块数！如果右边高阶（Order 4~10）全变成 0，而左边 Order 0 还有很多，就说明系统发生了严重的物理内存外部碎片！"
      },
      {
        "title": "3. 查看内核内存详细分类账（匿名页、页缓存、可回收/不可回收 Slab）",
        "command": "grep -E '^(MemTotal|MemFree|MemAvailable|Buffers|Cached|Active|Inactive|Slab|SReclaimable|SUnreclaim|Dirty):' /proc/meminfo",
        "explain": "如果 `SUnreclaim`（不可回收内核 Slab）持续只涨不跌，往往意味着存在内核驱动或 eBPF/dentry 相关的内核态内存泄漏！这时可以用 `sudo slabtop -o` 揪出排名第一的内核缓存池。"
      }
    ]
  },
  "pitfalls": [
    {
      "myth": "误区：只要 `SReclaimable` 和 `Cached` 很大，说明服务器绝对不会 OOM。",
      "truth": "真相：未必！如果一个大文件被大量写入形成海量**脏页（Dirty）**来不及回写磁盘，或者被 `mlock()` 锁在内存里，又或者大量文件放在 **`tmpfs`/共享内存 `/dev/shm`**（它也计入 `Cached` 和 `Shmem`，但没有磁盘后端无法直接丢弃！），这些 `Cached` 是不能直接回收的，内存紧张时依然可能触发 OOM！"
    },
    {
      "myth": "误区：伙伴系统里只要两个空闲块物理上挨着，就一定能合并成大块。",
      "truth": "真相：只有满足**二进制对齐伙伴关系**（大小相同、起始页号 `pfn1 ^ size == pfn2`）的两个相邻空闲块才能合并！例如 1 页大小的页 #1 和页 #2 虽然物理相邻，但 #1 的伙伴是 #0、#2 的伙伴是 #3，所以 #1 和 #2 不能直接合并。"
    }
  ],
  "flashcards": [
    {
      "q": "Linux 物理内存管理中，伙伴系统（Buddy）和 SLUB 分配器分别解决什么问题？",
      "a": "伙伴系统按 2^k 个 4KB 连续物理页进行折半分裂与伙伴合并，主要解决整页分配与**外部碎片**问题；SLUB 分配器建立在伙伴系统之上，把整页拆成固定大小的对象池（如 inode、dentry、kmalloc-64），解决小对象分配带来的**内部碎片**与频繁构造销毁的性能开销。"
    },
    {
      "q": "运维监控一台 Linux 服务器是否即将内存耗尽，为什么应该监控 `MemAvailable` 而不是 `MemFree`？",
      "a": "Linux 会主动把空闲物理内存用作磁盘文件缓存（Page Cache）和目录/索引节点缓存（SReclaimable），导致健康运行的服务器 `MemFree` 长期很小；而这些干净缓存可在应用需要内存时立即回收。`MemAvailable` 综合计算了 `MemFree` 与可安全回收的缓存，才反映真实可用余量。"
    }
  ],
  "quiz": [
    {
      "question": "查看某台生产服务器 `/proc/buddyinfo` 发现：`Order 0`（4KB）有 50,000 个空闲块，`Order 1` 有 12,000 个，但 `Order 3`（32KB）及以上全部为 0。此时一个内核驱动调用 `alloc_pages(GFP_ATOMIC, 3)` 申请 8 个连续物理页，最可能发生什么？",
      "options": [
        "系统把 8 个零散的 Order 0 块拼接后成功返回",
        "虽然总空闲内存超过 200MB，但因为严重外部碎片导致没有连续的 Order 3 块，且 GFP_ATOMIC 不允许睡眠整理内存，分配失败！",
        "伙伴系统自动把该驱动降级到用户态运行",
        "SLUB 分配器自动接管并分配 32KB"
      ],
      "answer": 1,
      "explanation": "伙伴系统要求分配物理上严格连续的 `2^order` 页；且 `GFP_ATOMIC`（常用于中断上下文）禁止阻塞和触发直接内存规整（Compaction），因此在高阶无空闲块时会直接分配失败。"
    },
    {
      "question": "在伙伴系统中，若页框号（PFN）为 0~15 的 16 个页中，页 #1（大小 1 页）和页 #2（大小 1 页）都是空闲的，而页 #0 和页 #3 被占用。页 #1 和页 #2 能否立刻合并为一个 Order 1（2 页）空闲块？",
      "options": [
        "可以，因为它们物理地址紧挨着",
        "不可以，因为它们的起始页号不满足二进制伙伴对齐条件（#1 的伙伴是 #0，#2 的伙伴是 #3）",
        "可以，只要开启了透明大页 THP",
        "不可以，因为伙伴系统最小合并单位是 4 页"
      ],
      "answer": 1,
      "explanation": "伙伴系统的合并规则是 `buddy = pfn ^ (1 << order)`，保证合并后的大块首地址必然是块大小的整数倍（偶数对齐）。`1 ^ 1 = 0`，`2 ^ 1 = 3`，因此 #1 与 #2 互不为伙伴。"
    },
    {
      "question": "某业务服务器运行一段时间后，`free -h` 显示 `MemTotal=32G, free=400M, buff/cache=22G, available=21.5G`，业务响应一切正常。以下最专业的判断与操作是？",
      "options": [
        "立刻配置每 10 分钟定时 `echo 3 > /proc/sys/vm/drop_caches` 释放内存",
        "立刻判定发生严重内存泄漏并重启服务器",
        "这是 Linux 充分利用空闲内存做 Page Cache 的健康状态，`available` 高达 21.5G，无需手动清理缓存",
        "立刻关闭虚拟内存分页机制"
      ],
      "answer": 2,
      "explanation": "`available` 为 21.5G 说明系统内存非常充裕，22G 的 `buff/cache` 正在为业务提供极速文件缓存加速；盲目 `drop_caches` 只会导致磁盘读放大和业务抖动。"
    }
  ]
});
