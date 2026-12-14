/* ==========================================================================
   simulators.js — 10 Interactive Kernel Principle Visualizers (Days 1–10)
   Zero dependencies, pure DOM + deterministic Linux principle simulations.
   ========================================================================== */

(function () {
  function mountSimulator(container, simId) {
    const fn = SIMULATORS[simId];
    if (!fn || !container) return;
    fn(container);
  }

  const SIMULATORS = {
    // 1. Boot Pipeline Stepper (Day 1)
    "boot-stepper": (root) => {
      const steps = [
        {
          title: "1. 硬件上电 & Reset Vector",
          mode: "16-bit Real Mode (传统) / 固件入口",
          actor: "CPU 硬件逻辑",
          mem: "0xFFFFFFF0 (ROM 映射)",
          detail: "主板电源发出 Power Good 信号后，CPU 强制把指令指针指向固化在主板闪存里的第一条跳转指令，此时内存控制器甚至还没初始化。"
        },
        {
          title: "2. UEFI / BIOS 固件自检",
          mode: "UEFI 64-bit / BIOS 16-bit",
          actor: "主板固件",
          mem: "初始化 DRAM 内存与 PCIe 总线",
          detail: "执行 POST 自检，建立内存映射表（E820 / UEFI Memory Map），按启动顺序扫描磁盘 GPT 分区表中的 ESP 分区，加载引导程序。"
        },
        {
          title: "3. GRUB2 引导加载器",
          mode: "Protected / Long Mode",
          actor: "grubx64.efi",
          mem: "读入 vmlinuz 与 initramfs 到 RAM",
          detail: "解析 grub.cfg 菜单与内核启动参数（如 root=UUID=... quiet），把压缩内核镜像 vmlinuz 和临时根文件系统 initramfs 搬进内存，随后把控制权交给内核入口。"
        },
        {
          title: "4. 内核自解压 & start_kernel()",
          mode: "64-bit Long Mode · Ring 0",
          actor: "Linux Kernel (PID 0)",
          mem: "建立内核页表 · 初始化 IDT / 调度器",
          detail: "内核把自己解压到高地址空间，初始化页表、伙伴系统、中断向量表 IDT、定时器与 CFS 调度器。随后由 PID 0 (swapper) 创建出 PID 1 (kernel_init) 和 PID 2 (kthreadd)。"
        },
        {
          title: "5. initramfs 过渡根文件系统",
          mode: "Ring 0 → Ring 3 临时 init",
          actor: "内存中的微型根文件系统",
          mem: "tmpfs 内存盘",
          detail: "因为真正根分区可能在 NVMe/LVM/LUKS 加密盘上，内核自身没把所有驱动编译进去。initramfs 先加载存储驱动、解锁磁盘并挂载真正的 ext4/xfs 根分区，然后执行 switch_root。"
        },
        {
          title: "6. PID 1 systemd 启动用户世界",
          mode: "64-bit Long Mode · Ring 3",
          actor: "/sbin/init (systemd)",
          mem: "完整虚拟地址空间",
          detail: "kernel_init 通过 execve 变身为 /sbin/init（PID 1），并行拉起 journald、网络、sshd、容器运行时与终端登录界面，系统彻底就绪！"
        }
      ];
      let idx = 0;

      function render() {
        const s = steps[idx];
        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：单步追踪 Linux 启动控制权移交</h4>
              <div class="sim-controls">
                <button class="btn btn-sm btn-ghost" data-act="prev" ${idx === 0 ? "disabled" : ""}>← 上一步</button>
                <button class="btn btn-sm btn-primary" data-act="next">${idx === steps.length - 1 ? "重新上电 ↻" : "下一步 →"}</button>
              </div>
            </div>
            <div class="sim-stage">
              <div class="sim-grid">
                ${steps.map((st, i) => `
                  <div class="sim-node ${i === idx ? "active" : i < idx ? "user" : ""}" data-jump="${i}" style="cursor:pointer">
                    <div class="sim-node-title">${st.title.split(" ")[0]} ${st.title.split(" ")[1]}</div>
                    <div class="sim-node-desc">${i < idx ? "✓ 已移交" : i === idx ? "▶ 当前执行" : "待执行"}</div>
                  </div>
                `).join("")}
              </div>
              <div class="sim-log">
                <div><strong>当前阶段：</strong>${s.title}</div>
                <div><strong>CPU 模式：</strong><code>${s.mode}</code> &nbsp;|&nbsp; <strong>主控方：</strong><code>${s.actor}</code> &nbsp;|&nbsp; <strong>内存状态：</strong><code>${s.mem}</code></div>
                <div style="margin-top:6px">${s.detail}</div>
              </div>
            </div>
          </div>`;
        root.querySelector('[data-act="prev"]').onclick = () => { if (idx > 0) { idx--; render(); } };
        root.querySelector('[data-act="next"]').onclick = () => { idx = (idx + 1) % steps.length; render(); };
        root.querySelectorAll("[data-jump]").forEach(el => {
          el.onclick = () => { idx = Number(el.dataset.jump); render(); };
        });
      }
      render();
    },

    // 2. Ring 0 / Ring 3 Privilege Switcher (Day 2)
    "ring-switcher": (root) => {
      let state = {
        cpl: 3,
        stack: "User Stack (0x7ffd...)",
        status: "ready",
        log: "CPU 当前处于 <strong>Ring 3（用户态）</strong>。尝试下方 3 种不同指令，观察 CPU 硬件如何校验特权级！"
      };

      function render() {
        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：CPU 特权级硬件校验模拟器</h4>
              <div class="sim-controls">
                <button class="btn btn-sm btn-secondary" data-op="user">执行普通运算 ADD</button>
                <button class="btn btn-sm btn-secondary" data-op="illegal">强行执行特权指令 CLI</button>
                <button class="btn btn-sm btn-primary" data-op="syscall">通过 syscall 请求内核</button>
              </div>
            </div>
            <div class="sim-stage">
              <div class="sim-grid">
                <div class="sim-node ${state.cpl === 3 ? "user" : ""}">
                  <div class="sim-node-title">当前特权级 CPL</div>
                  <div class="sim-node-desc"><strong>Ring ${state.cpl}</strong> (${state.cpl === 0 ? "内核态 · 最高权限" : "用户态 · 受限"})</div>
                </div>
                <div class="sim-node ${state.cpl === 0 ? "warm" : ""}">
                  <div class="sim-node-title">当前活动栈指针 RSP</div>
                  <div class="sim-node-desc"><code>${state.stack}</code></div>
                </div>
                <div class="sim-node ${state.status === "fault" ? "danger" : state.status === "ok" ? "active" : ""}">
                  <div class="sim-node-title">硬件检查结果</div>
                  <div class="sim-node-desc">${state.status === "fault" ? "❌ #GP 通用保护异常 → SIGSEGV" : state.status === "ok" ? "✅ 合法通过" : "等待指令"}</div>
                </div>
              </div>
              <div class="sim-log">${state.log}</div>
            </div>
          </div>`;
        root.querySelector('[data-op="user"]').onclick = () => {
          state = {
            cpl: 3,
            stack: "User Stack (0x7ffd8a20)",
            status: "ok",
            log: "✅ <strong>ADD RAX, RBX</strong> 属于非特权指令，在 Ring 3 直接以纳秒级完成，完全不惊动操作系统内核。"
          };
          render();
        };
        root.querySelector('[data-op="illegal"]').onclick = () => {
          state = {
            cpl: 0,
            stack: "Kernel Exception Stack (陷入内核异常处理)",
            status: "fault",
            log: "🚨 用户态试图直接执行 <strong>CLI（关闭硬件中断）</strong>！CPU 硬件发现 <code>CPL(3) &gt; 要求特权级(0)</code>，立刻拦截并触发 <strong>#GP（General Protection Fault）</strong> 异常，强制切换进 Ring 0 内核异常处理函数，最终向该恶意/越界进程发送 <code>SIGSEGV</code> 终止它！"
          };
          render();
        };
        root.querySelector('[data-op="syscall"]').onclick = () => {
          state = {
            cpl: 0,
            stack: "Kernel Stack (0xffff8880...)",
            status: "ok",
            log: "🔐 进程执行 <strong>syscall</strong> 门指令：CPU 硬件原子化地把用户 RIP 存入 RCX、切 <code>CPL=0</code>、跳转到内核预设的 <code>MSR_LSTAR</code> 入口，并切换到当前进程的独立内核栈保存现场。服务完毕后再经 <code>sysretq</code> 安全降回 Ring 3。"
          };
          render();
        };
      }
      render();
    },

    // 3. Syscall Tracer (Day 3)
    "syscall-tracer": (root) => {
      const stages = [
        { name: "1. glibc read()", ring: "Ring 3", regs: "RAX=0, RDI=3(fd), RSI=0x7f..buf, RDX=4096", note: "C 标准库把 Linux x86_64 的 read 系统调用号 0 放入 RAX，参数依次放入 RDI/RSI/RDX。" },
        { name: "2. syscall 指令", ring: "Ring 3 → 0", regs: "RCX←原RIP, R11←RFLAGS, RIP←MSR_LSTAR", note: "硬件极速陷入：不经过传统中断向量表 IDT，直接读取开机时内核写好的 MSR_LSTAR 寄存器地址。" },
        { name: "3. entry_SYSCALL_64", ring: "Ring 0", regs: "swapgs · RSP←KernelStack · push pt_regs", note: "切换每 CPU 内核数据结构 GS 基址，切换到当前进程的内核栈，并把用户态寄存器打包成 struct pt_regs 压栈保护。" },
        { name: "4. sys_call_table[0]", ring: "Ring 0", regs: "call sys_call_table[RAX] → __x64_sys_read", note: "内核检查调用号合法性（防止越界），从系统调用分发表第 0 项找到 __x64_sys_read() 并调用。" },
        { name: "5. VFS → Page Cache", ring: "Ring 0", regs: "fd=3 → struct file → copy_to_user()", note: "通过当前进程 files_struct 找到 fd=3 对应的 struct file，命中 Page Cache 后用 copy_to_user() 安全写入用户缓冲区（顺便校验用户指针未指向内核空间！）。" },
        { name: "6. sysretq 返回", ring: "Ring 0 → 3", regs: "RAX=4096(已读字节), RIP←RCX, RSP←UserStack", note: "恢复用户寄存器与用户栈，将返回值放入 RAX，执行 sysretq 降权回 Ring 3，用户代码仿佛只是调用了一个普通函数！" }
      ];
      let step = 0;

      function render() {
        const cur = stages[step];
        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：单步穿层追踪 read(3, buf, 4096)</h4>
              <div class="sim-controls">
                <button class="btn btn-sm btn-ghost" data-act="reset">重置</button>
                <button class="btn btn-sm btn-primary" data-act="step">${step === stages.length - 1 ? "再跑一次 ↻" : "推进到下一层 →"}</button>
              </div>
            </div>
            <div class="sim-stage">
              <div class="sim-grid">
                ${stages.map((st, i) => `
                  <div class="sim-node ${i === step ? "active" : i < step ? "user" : ""}" data-pick="${i}" style="cursor:pointer">
                    <div class="sim-node-title">${st.name}</div>
                    <div class="sim-node-desc">${st.ring}</div>
                  </div>
                `).join("")}
              </div>
              <div class="sim-log">
                <div><strong>寄存器 / 关键动作：</strong><code>${cur.regs}</code></div>
                <div style="margin-top:6px">${cur.note}</div>
              </div>
            </div>
          </div>`;
        root.querySelector('[data-act="reset"]').onclick = () => { step = 0; render(); };
        root.querySelector('[data-act="step"]').onclick = () => { step = (step + 1) % stages.length; render(); };
        root.querySelectorAll("[data-pick]").forEach(el => {
          el.onclick = () => { step = Number(el.dataset.pick); render(); };
        });
      }
      render();
    },

    // 4. task_struct Explorer (Day 4)
    "task-struct-explorer": (root) => {
      let mode = "thread"; // "thread" vs "process"
      const fields = [
        { key: "pid / tgid", title: "PID & TGID", thread: "PID 不同 (1042 vs 1043)，但 TGID 相同 (均为 1042)", proc: "PID 与 TGID 均独立 (1042 vs 1088)" },
        { key: "mm", title: "mm_struct (虚拟内存)", thread: "🔗 共享同一指针（CLONE_VM）· 切换线程不冲刷 TLB", proc: "🧩 独立拷贝页表（COW 写时复制）" },
        { key: "files", title: "files_struct (打开文件表)", thread: "🔗 共享同一指针（CLONE_FILES）· 共享所有 FD", proc: "🧩 独立 FD 表（但底层 struct file 可共用偏移）" },
        { key: "stack", title: "内核栈 & 用户栈", thread: "🛡️ 严格私有！每个线程必须有自己的调用栈与寄存器现场", proc: "🛡️ 严格私有！" },
        { key: "se", title: "sched_entity (调度实体)", thread: "🛡️ 严格私有！CFS 调度器把每个线程当作独立任务排队", proc: "🛡️ 严格私有！" },
        { key: "sighand", title: "sighand_struct (信号处理)", thread: "🔗 共享信号处理函数表（CLONE_SIGHAND），但信号屏蔽字私有", proc: "🧩 独立信号处理结构" }
      ];
      let selected = 0;

      function render() {
        const f = fields[selected];
        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：拆解 task_struct —— 进程 vs 线程本质对比</h4>
              <div class="sim-controls">
                <button class="btn btn-sm ${mode === "thread" ? "btn-primary" : "btn-ghost"}" data-mode="thread">同进程两个线程 (pthread_create)</button>
                <button class="btn btn-sm ${mode === "process" ? "btn-primary" : "btn-ghost"}" data-mode="process">父子两个进程 (fork)</button>
              </div>
            </div>
            <div class="sim-stage">
              <div class="sim-grid">
                ${fields.map((item, i) => `
                  <div class="sim-node ${i === selected ? "active" : ""}" data-idx="${i}" style="cursor:pointer">
                    <div class="sim-node-title">${item.key}</div>
                    <div class="sim-node-desc">${item.title}</div>
                  </div>
                `).join("")}
              </div>
              <div class="sim-log">
                <div><strong>字段 <code>task_struct->${f.key}</code> 在「${mode === "thread" ? "多线程" : "多进程"}」模式下：</strong></div>
                <div style="margin-top:6px">${mode === "thread" ? f.thread : f.proc}</div>
              </div>
            </div>
          </div>`;
        root.querySelectorAll("[data-mode]").forEach(btn => {
          btn.onclick = () => { mode = btn.dataset.mode; render(); };
        });
        root.querySelectorAll("[data-idx]").forEach(el => {
          el.onclick = () => { selected = Number(el.dataset.idx); render(); };
        });
      }
      render();
    },

    // 5. COW Simulator (Day 5)
    "cow-simulator": (root) => {
      let phase = "init"; // init | forked | childRead | childWrite

      function render() {
        const pages = {
          init: {
            parent: ["Page A (RW → #10)", "Page B (RW → #11, val=100)"],
            child: ["尚未创建"],
            phys: ["#10 (ref=1)", "#11 val=100 (ref=1)"],
            log: "初始状态：只有父进程，拥有 2 个可读写物理页框 #10 和 #11。"
          },
          forked: {
            parent: ["Page A (RO/COW → #10)", "Page B (RO/COW → #11)"],
            child: ["Page A (RO/COW → #10)", "Page B (RO/COW → #11)"],
            phys: ["#10 (ref=2 共享)", "#11 val=100 (ref=2 共享)"],
            log: "⚡ <strong>执行 fork()</strong>：内核只拷贝了父进程的页表，并把父子双方的 PTE 全部改为<strong>只读（RO）</strong>！0 字节物理数据拷贝，微秒级返回！"
          },
          childRead: {
            parent: ["Page A (RO/COW → #10)", "Page B (RO/COW → #11)"],
            child: ["Page A (RO/COW → #10)", "Page B (RO/COW → #11)"],
            phys: ["#10 (ref=2 共享)", "#11 val=100 (ref=2 共享)"],
            log: "📖 <strong>子进程读取 Page B</strong>：因为读操作符合 RO 权限，MMU 直接命中物理页 #11 读到 <code>100</code>，完全不触发缺页，也不发生任何内存拷贝！"
          },
          childWrite: {
            parent: ["Page A (RO/COW → #10)", "Page B (RW → #11, val=100)"],
            child: ["Page A (RO/COW → #10)", "Page B (RW → #29, val=999)"],
            phys: ["#10 (ref=2 仍共享)", "#11 val=100 (ref=1 父独享)", "#29 val=999 (ref=1 子新页)"],
            log: "✍️ <strong>子进程写入 Page B = 999</strong>：MMU 发现页表为只读 → 触发 <strong>Page Fault</strong> → 内核检查 VMA 确认本可写且 ref=2 → 申请新物理页 <strong>#29</strong> → 复制 4KB → 更新子进程 PTE 指向 #29 并恢复 RW！父进程的 #11 纹丝不动！"
          }
        }[phase];

        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：fork() 与写时复制（COW）动态演示</h4>
              <div class="sim-controls">
                <button class="btn btn-sm ${phase === "init" ? "btn-primary" : "btn-ghost"}" data-p="init">0. 初始状态</button>
                <button class="btn btn-sm ${phase === "forked" ? "btn-primary" : "btn-ghost"}" data-p="forked">1. 执行 fork()</button>
                <button class="btn btn-sm ${phase === "childRead" ? "btn-primary" : "btn-ghost"}" data-p="childRead">2. 子进程读 Page B</button>
                <button class="btn btn-sm ${phase === "childWrite" ? "btn-primary" : "btn-ghost"}" data-p="childWrite">3. 子进程写 Page B</button>
              </div>
            </div>
            <div class="sim-stage">
              <div class="sim-grid">
                <div class="sim-node user">
                  <div class="sim-node-title">父进程页表</div>
                  <div class="sim-node-desc">${pages.parent.join("<br>")}</div>
                </div>
                <div class="sim-node ${phase === "init" ? "" : "active"}">
                  <div class="sim-node-title">子进程页表</div>
                  <div class="sim-node-desc">${pages.child.join("<br>")}</div>
                </div>
                <div class="sim-node warm">
                  <div class="sim-node-title">物理内存页框</div>
                  <div class="sim-node-desc">${pages.phys.join("<br>")}</div>
                </div>
              </div>
              <div class="sim-log">${pages.log}</div>
            </div>
          </div>`;
        root.querySelectorAll("[data-p]").forEach(btn => {
          btn.onclick = () => { phase = btn.dataset.p; render(); };
        });
      }
      render();
    },

    // 6. CFS Red-Black Tree Simulator (Day 6)
    "cfs-simulator": (root) => {
      const initTasks = () => [
        { id: "DB-Core", nice: -5, weight: 3121, vruntime: 10.0, execMs: 0 },
        { id: "Web-API", nice: 0, weight: 1024, vruntime: 10.0, execMs: 0 },
        { id: "Log-Zip", nice: 5, weight: 335, vruntime: 10.0, execMs: 0 }
      ];
      let tasks = initTasks();
      let lastLog = "3 个进程起点相同（vruntime = 10.0）。点击“推进 4ms 时间片”，观察高优先级（nice=-5）如何因为 vruntime 涨得慢而天然获得更多 CPU 时间！";

      function render() {
        const sorted = [...tasks].sort((a, b) => a.vruntime - b.vruntime);
        const leftmost = sorted[0];
        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：CFS 红黑树 vruntime 实时调度器</h4>
              <div class="sim-controls">
                <button class="btn btn-sm btn-primary" data-act="tick">▶ 推进 4ms 时间片</button>
                <button class="btn btn-sm btn-secondary" data-act="wake">⚡ 唤醒休眠 I/O 任务</button>
                <button class="btn btn-sm btn-ghost" data-act="reset">重置</button>
              </div>
            </div>
            <div class="sim-stage">
              <div class="sim-grid">
                ${sorted.map((t, i) => `
                  <div class="sim-node ${i === 0 ? "active" : ""}">
                    <div class="sim-node-title">${i === 0 ? "★ [rb_leftmost] " : ""}${t.id} (nice ${t.nice >= 0 ? "+" + t.nice : t.nice})</div>
                    <div class="sim-node-desc">
                      weight: <code>${t.weight}</code><br>
                      vruntime: <strong>${t.vruntime.toFixed(2)} ms</strong><br>
                      累计实跑 CPU: <code>${t.execMs} ms</code>
                    </div>
                  </div>
                `).join("")}
              </div>
              <div class="sim-log">${lastLog}</div>
            </div>
          </div>`;
        root.querySelector('[data-act="tick"]').onclick = () => {
          const delta = 4;
          const inc = delta * (1024 / leftmost.weight);
          leftmost.vruntime += inc;
          leftmost.execMs += delta;
          lastLog = `CPU 选择最左节点 <strong>${leftmost.id}</strong> 运行 4ms → <code>Δvruntime = 4 × (1024 / ${leftmost.weight}) = +${inc.toFixed(2)} ms</code>，新 vruntime = <strong>${leftmost.vruntime.toFixed(2)} ms</strong>，重新插入红黑树！`;
          render();
        };
        root.querySelector('[data-act="wake"]').onclick = () => {
          const minVr = sorted[0].vruntime;
          const existing = tasks.find(t => t.id === "SSH-Interactive");
          if (existing) {
            existing.vruntime = Math.max(0, minVr - 1.5);
          } else {
            tasks.push({ id: "SSH-Interactive", nice: 0, weight: 1024, vruntime: Math.max(0, minVr - 1.5), execMs: 0 });
          }
          lastLog = `⚡ 交互式任务 <strong>SSH-Interactive</strong> 等待键盘 I/O 刚醒来！内核给它设置接近 <code>min_vruntime</code> 的略小值（防止睡太久垄断 CPU，又保证交互低延迟），它立刻跃升到红黑树最左侧被优先调度！`;
          render();
        };
        root.querySelector('[data-act="reset"]').onclick = () => {
          tasks = initTasks();
          lastLog = "已重置红黑树调度队列。";
          render();
        };
      }
      render();
    },

    // 7. IRQ Top Half / Bottom Half Simulator (Day 7)
    "irq-timeline": (root) => {
      let mode = "idle";
      const views = {
        idle: {
          top: "空闲",
          bottom: "空闲",
          user: "正在全速执行 Nginx 业务逻辑",
          log: "点击按钮模拟单包到达或网络洪峰，观察硬中断（上半部）与软中断（下半部 / ksoftirqd）如何分工合作。"
        },
        single: {
          top: "耗时 2µs：确认网卡 DMA 环形缓冲有新帧，关闭网卡中断（NAPI），触发 NET_RX_SOFTIRQ",
          bottom: "耗时 35µs：开硬件中断状态下，从 Ring Buffer 取出 sk_buff，走完 IP/TCP 协议栈送入 Socket 队列",
          user: "仅被暂停 37µs 后立即恢复运行",
          log: "✅ <strong>拆分上下半部的意义</strong>：最敏感的“关中断”阶段被压缩到仅 2 微秒，确保鼠标、时钟、磁盘等其他硬件中断不会丢失！"
        },
        burst: {
          top: "仅触发 1 次硬中断即切换为 NAPI 轮询模式，避免中断风暴！",
          bottom: "连续处理超过预算（默认 64 包或 2ms）→ 主动让出并唤醒每核 ksoftirqd/N 内核线程接力处理",
          user: "仍可获得调度机会，避免系统彻底卡死（top 中可见 %si 升高）",
          log: "🔥 <strong>高频网络突发场景</strong>：如果全塞在硬中断里，CPU 会被中断风暴彻底锁死；有了 NAPI + ksoftirqd，既保障吞吐又防止用户进程饿死！"
        }
      };

      function render() {
        const v = views[mode];
        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：网卡收包与上下半部协作模拟</h4>
              <div class="sim-controls">
                <button class="btn btn-sm ${mode === "single" ? "btn-primary" : "btn-secondary"}" data-m="single">模拟单数据包到达</button>
                <button class="btn btn-sm ${mode === "burst" ? "btn-primary" : "btn-secondary"}" data-m="burst">模拟 10 万 QPS 网络突发</button>
                <button class="btn btn-sm btn-ghost" data-m="idle">清空</button>
              </div>
            </div>
            <div class="sim-stage">
              <div class="sim-grid">
                <div class="sim-node ${mode !== "idle" ? "danger" : ""}">
                  <div class="sim-node-title">上半部 HardIRQ</div>
                  <div class="sim-node-desc">${v.top}</div>
                </div>
                <div class="sim-node ${mode !== "idle" ? "active" : ""}">
                  <div class="sim-node-title">下半部 Softirq / ksoftirqd</div>
                  <div class="sim-node-desc">${v.bottom}</div>
                </div>
                <div class="sim-node user">
                  <div class="sim-node-title">用户态进程影响</div>
                  <div class="sim-node-desc">${v.user}</div>
                </div>
              </div>
              <div class="sim-log">${v.log}</div>
            </div>
          </div>`;
        root.querySelectorAll("[data-m]").forEach(b => { b.onclick = () => { mode = b.dataset.m; render(); }; });
      }
      render();
    },

    // 8. Process FSM Simulator (Day 8)
    "process-fsm": (root) => {
      let cur = "R";
      let msg = "当前进程处于 <strong>R (TASK_RUNNING)</strong>。点击下方系统事件，亲手验证为什么 <code>kill -9</code> 杀不死 D 状态和 Z 状态！";

      const meta = {
        R: { label: "R · 运行/就绪", cls: "active" },
        S: { label: "S · 可中断睡眠", cls: "user" },
        D: { label: "D · 不可中断睡眠", cls: "danger" },
        T: { label: "T · 暂停/追踪", cls: "warm" },
        Z: { label: "Z · 僵尸进程", cls: "warm" },
        X: { label: "X · 已彻底销毁", cls: "" }
      };

      function act(ev) {
        if (ev === "reset") {
          cur = "R";
          msg = "进程已重新创建并处于 <strong>R (TASK_RUNNING)</strong>。";
        } else if (ev === "wait_net") {
          if (cur === "R") { cur = "S"; msg = "进程调用 <code>epoll_wait()</code> 等待网络包，进入 <strong>S 状态</strong>（不占 CPU，不计入 Load Average，随时可响应信号）。"; }
          else msg = "当前不在 R 状态，无法主动发起网络等待。";
        } else if (ev === "disk_io") {
          if (cur === "R") { cur = "D"; msg = "进程发起同步磁盘/NFS 读取，进入内核临界 I/O 路径 → 状态变为 <strong>D (TASK_UNINTERRUPTIBLE)</strong>！注意：它会被计入系统 Load Average。"; }
          else msg = "请先让进程回到 R 状态再发起磁盘 I/O。";
        } else if (ev === "io_done") {
          if (cur === "S" || cur === "D") { cur = "R"; msg = "硬件事件完成，内核唤醒等待队列中的该进程，重回 <strong>R 状态</strong>（如果之前挂着 SIGKILL，此刻才会立刻死亡）。"; }
          else msg = "当前进程未在等待 I/O。";
        } else if (ev === "sigstop") {
          if (cur === "R" || cur === "S") { cur = "T"; msg = "收到 <code>SIGSTOP</code>（或 Ctrl+Z），进程暂停在 <strong>T 状态</strong>，等待 <code>SIGCONT</code> 恢复。"; }
          else msg = `当前为 ${cur} 状态，无法响应 SIGSTOP。`;
        } else if (ev === "sigkill") {
          if (cur === "D") {
            msg = "⚠️ <strong>kill -9 发送了，但进程依然停在 D 状态！</strong> 原因：D 状态正在执行不可打断的内核硬件交互，如果中途强杀会导致磁盘/内核数据结构损坏。信号只是挂在 pending 位图上，必须等底层 I/O 返回或超时才会生效！";
          } else if (cur === "Z") {
            msg = "⚠️ <strong>kill -9 对僵尸进程 Z 完全无效！</strong> 因为它早就死了，内存已释放，只是一个记录退出码的空壳 task_struct。要消除它，必须让父进程调用 <code>waitpid()</code>，或终止父进程让 PID 1 领养回收！";
          } else if (cur === "X") {
            msg = "进程早已彻底销毁。";
          } else {
            cur = "Z";
            msg = "💥 进程被 <code>SIGKILL</code> 立即终止，释放所有内存与文件，进入 <strong>Z (Zombie)</strong> 等待父进程收尸。";
          }
        } else if (ev === "waitpid") {
          if (cur === "Z") {
            cur = "X";
            msg = "🧹 父进程执行 <code>waitpid()</code> 取走子进程退出码，内核释放最后的 <code>task_struct</code> 与 PID，状态变为 <strong>X (EXIT_DEAD)</strong>，彻底消失！";
          } else {
            msg = "只有进入 Z（僵尸）状态后，父进程的 waitpid() 才会回收它。";
          }
        }
        render();
      }

      function render() {
        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：Linux 进程状态机 &amp; kill -9 试金石</h4>
              <div class="sim-controls">
                <button class="btn btn-sm btn-ghost" data-ev="wait_net">等网络 (→S)</button>
                <button class="btn btn-sm btn-ghost" data-ev="disk_io">慢磁盘/NFS I/O (→D)</button>
                <button class="btn btn-sm btn-ghost" data-ev="io_done">I/O 完成唤醒 (→R)</button>
                <button class="btn btn-sm btn-ghost" data-ev="sigstop">SIGSTOP (→T)</button>
                <button class="btn btn-sm btn-primary" data-ev="sigkill">发送 kill -9</button>
                <button class="btn btn-sm btn-secondary" data-ev="waitpid">父 waitpid()</button>
                <button class="btn btn-sm btn-ghost" data-ev="reset">重置</button>
              </div>
            </div>
            <div class="sim-stage">
              <div class="sim-grid">
                ${Object.entries(meta).map(([k, info]) => `
                  <div class="sim-node ${cur === k ? (info.cls || "active") : ""}">
                    <div class="sim-node-title">${info.label}</div>
                    <div class="sim-node-desc">${cur === k ? "▶ 当前所处状态" : "—"}</div>
                  </div>
                `).join("")}
              </div>
              <div class="sim-log">${msg}</div>
            </div>
          </div>`;
        root.querySelectorAll("[data-ev]").forEach(b => { b.onclick = () => act(b.dataset.ev); });
      }
      render();
    },

    // 9. 4-Level Page Table + TLB Calculator (Day 9)
    "pagetable-walker": (root) => {
      const presets = [
        { label: "用户堆地址 0x000055555575a3f0", hex: "0x000055555575a3f0" },
        { label: "用户栈地址 0x00007ffd42a01bc8", hex: "0x00007ffd42a01bc8" },
        { label: "共享库地址 0x00007f9a1204c010", hex: "0x00007f9a1204c010" }
      ];
      let hex = presets[0].hex;
      let tlbHit = false;

      function split48(hexStr) {
        const val = BigInt(hexStr);
        const offset = Number(val & 0xfffn);
        const pte = Number((val >> 12n) & 0x1ffn);
        const pmd = Number((val >> 21n) & 0x1ffn);
        const pud = Number((val >> 30n) & 0x1ffn);
        const pgd = Number((val >> 39n) & 0x1ffn);
        const fakePfn = ((pgd * 31 + pud * 17 + pmd * 7 + pte) % 0x1ffff) + 0x10000;
        const phys = (BigInt(fakePfn) << 12n) | BigInt(offset);
        return { pgd, pud, pmd, pte, offset, fakePfn, phys: "0x" + phys.toString(16) };
      }

      function render() {
        const r = split48(hex);
        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：x86_64 48 位虚拟地址四级页表拆解器</h4>
              <div class="sim-controls">
                ${presets.map(p => `<button class="btn btn-sm ${hex === p.hex ? "btn-primary" : "btn-ghost"}" data-hex="${p.hex}">${p.label.split(" ")[0]}</button>`).join("")}
                <button class="btn btn-sm btn-secondary" data-tlb="1">${tlbHit ? "⚡ 当前：TLB 命中 (1次访存)" : "🐢 当前：TLB 未命中 (5次访存)"}</button>
              </div>
            </div>
            <div class="sim-stage">
              <div style="margin-bottom:12px;font-family:var(--font-mono);font-size:0.9rem">
                输入虚拟地址 VA = <code>${hex}</code> → 模拟物理地址 PA = <code>${r.phys}</code> (PFN=<code>0x${r.fakePfn.toString(16)}</code>)
              </div>
              <div class="sim-grid">
                <div class="sim-node ${tlbHit ? "" : "active"}">
                  <div class="sim-node-title">PGD 索引 [47:39]</div>
                  <div class="sim-node-desc">第 <strong>${r.pgd}</strong> 项 (0~511)</div>
                </div>
                <div class="sim-node ${tlbHit ? "" : "active"}">
                  <div class="sim-node-title">PUD 索引 [38:30]</div>
                  <div class="sim-node-desc">第 <strong>${r.pud}</strong> 项 (0~511)</div>
                </div>
                <div class="sim-node ${tlbHit ? "" : "active"}">
                  <div class="sim-node-title">PMD 索引 [29:21]</div>
                  <div class="sim-node-desc">第 <strong>${r.pmd}</strong> 项 (0~511)</div>
                </div>
                <div class="sim-node ${tlbHit ? "" : "active"}">
                  <div class="sim-node-title">PTE 索引 [20:12]</div>
                  <div class="sim-node-desc">第 <strong>${r.pte}</strong> 项 (0~511)</div>
                </div>
                <div class="sim-node warm">
                  <div class="sim-node-title">页内偏移 [11:0]</div>
                  <div class="sim-node-desc"><code>0x${r.offset.toString(16).padStart(3, "0")}</code> (${r.offset} B)</div>
                </div>
              </div>
              <div class="sim-log">
                ${tlbHit
                  ? "⚡ <strong>TLB Hit！</strong>MMU 直接从 CPU 片内高速 TLB 缓存拿到物理页框号 <code>0x" + r.fakePfn.toString(16) + "</code>，拼上页内偏移 <code>0x" + r.offset.toString(16).padStart(3, "0") + "</code>，仅耗时 ~1 纳秒即定位数据！"
                  : "🐢 <strong>TLB Miss！</strong>硬件页表遍历器从 <code>CR3</code> 出发，依次查 PGD[" + r.pgd + "] → PUD[" + r.pud + "] → PMD[" + r.pmd + "] → PTE[" + r.pte + "]（共 4 次内存访问），再访问目标物理地址（第 5 次），最后将映射写入 TLB 加速后续访问。"}
              </div>
            </div>
          </div>`;
        root.querySelectorAll("[data-hex]").forEach(b => { b.onclick = () => { hex = b.dataset.hex; render(); }; });
        root.querySelector("[data-tlb]").onclick = () => { tlbHit = !tlbHit; render(); };
      }
      render();
    },

    // 10. Buddy System Allocator Simulator (Day 10)
    "buddy-allocator": (root) => {
      // 16 pages pool: array of blocks { start, size, used, label }
      let blocks = [{ start: 0, size: 16, used: false, label: "空闲 (Order 4)" }];
      let nextId = 1;
      let log = "当前有 1 块完整的 16 页连续内存（Order 4 = 64KB）。点击申请 1/2/4 页观察<strong>折半分裂</strong>，点击已分配块进行释放观察<strong>伙伴合并</strong>！";

      function alloc(need) {
        // Find smallest free block >= need
        let bestIdx = -1;
        for (let i = 0; i < blocks.length; i++) {
          if (!blocks[i].used && blocks[i].size >= need) {
            if (bestIdx === -1 || blocks[i].size < blocks[bestIdx].size) bestIdx = i;
          }
        }
        if (bestIdx === -1) {
          log = `❌ 内存不足：当前没有连续的 ${need} 页空闲块！试着点击下方已分配块来释放内存。`;
          render();
          return;
        }
        let splits = 0;
        while (blocks[bestIdx].size > need) {
          const b = blocks[bestIdx];
          const half = b.size / 2;
          const ord = Math.log2(half);
          blocks.splice(
            bestIdx,
            1,
            { start: b.start, size: half, used: false, label: `空闲 (Order ${ord})` },
            { start: b.start + half, size: half, used: false, label: `空闲 (Order ${ord})` }
          );
          splits++;
        }
        const tag = `#${nextId++}`;
        blocks[bestIdx].used = true;
        blocks[bestIdx].label = `已分配 ${tag} (${need}页)`;
        log = `✅ 申请 <strong>${need} 页 (Order ${Math.log2(need)})</strong> 成功 → 分配块 <strong>${tag}</strong>（起始页 ${blocks[bestIdx].start}），过程中执行了 <strong>${splits} 次折半分裂</strong>。`;
        render();
      }

      function freeBlock(idx) {
        const target = blocks[idx];
        if (!target || !target.used) return;
        const oldLabel = target.label;
        target.used = false;
        target.label = `空闲 (Order ${Math.log2(target.size)})`;
        let merges = 0;
        let changed = true;
        while (changed) {
          changed = false;
          for (let i = 0; i < blocks.length - 1; i++) {
            const a = blocks[i];
            const b = blocks[i + 1];
            // True binary buddy condition: same size, both free, start aligned to 2*size
            if (!a.used && !b.used && a.size === b.size && (a.start % (a.size * 2) === 0)) {
              const newSize = a.size * 2;
              blocks.splice(i, 2, {
                start: a.start,
                size: newSize,
                used: false,
                label: `空闲 (Order ${Math.log2(newSize)})`
              });
              merges++;
              changed = true;
              break;
            }
          }
        }
        log = `♻️ 释放 <strong>${oldLabel}</strong> 完成！触发了 <strong>${merges} 次伙伴自动合并</strong>${merges > 0 ? "（成功消除外部碎片！）" : "（其二进制伙伴仍被占用，暂不合并）"}。`;
        render();
      }

      function render() {
        root.innerHTML = `
          <div class="sim-box">
            <div class="sim-header">
              <h4>🧪 交互实验室：伙伴系统（Buddy Allocator）分裂与合并</h4>
              <div class="sim-controls">
                <button class="btn btn-sm btn-primary" data-alloc="1">申请 1页 (4KB)</button>
                <button class="btn btn-sm btn-primary" data-alloc="2">申请 2页 (8KB)</button>
                <button class="btn btn-sm btn-primary" data-alloc="4">申请 4页 (16KB)</button>
                <button class="btn btn-sm btn-ghost" data-reset="1">全部清空</button>
              </div>
            </div>
            <div class="sim-stage">
              <div style="display:flex;gap:6px;flex-wrap:nowrap;overflow-x:auto;padding-bottom:6px">
                ${blocks.map((b, i) => `
                  <div class="sim-node ${b.used ? "warm" : "active"}" data-free="${i}"
                       style="flex:${b.size} 0 ${b.size * 34}px;cursor:${b.used ? "pointer" : "default"};text-align:center"
                       title="${b.used ? "点击释放该块" : "空闲块"}">
                    <div class="sim-node-title">${b.label}</div>
                    <div class="sim-node-desc">页 ${b.start}~${b.start + b.size - 1}${b.used ? " · 点击释放" : ""}</div>
                  </div>
                `).join("")}
              </div>
              <div class="sim-log">${log}</div>
            </div>
          </div>`;
        root.querySelectorAll("[data-alloc]").forEach(b => { b.onclick = () => alloc(Number(b.dataset.alloc)); });
        root.querySelectorAll("[data-free]").forEach(el => { el.onclick = () => freeBlock(Number(el.dataset.free)); });
        root.querySelector("[data-reset]").onclick = () => {
          blocks = [{ start: 0, size: 16, used: false, label: "空闲 (Order 4)" }];
          nextId = 1;
          log = "已重置 16 页连续物理内存池。";
          render();
        };
      }
      render();
    }
  };

  window.LinuxMastery.mountSimulator = mountSimulator;
})();
