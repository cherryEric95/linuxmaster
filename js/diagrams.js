/* ==========================================================================
   diagrams.js — Crisp, Theme-Aware Inline SVG Architecture Diagrams
   Uses CSS custom properties (--accent, --accent-warm, --accent-user, --svg-*)
   so every diagram adapts seamlessly to Light & Dark reading modes.
   ========================================================================== */

(function () {
  function defs() {
    return `
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)"/>
        </marker>
        <marker id="arr-warm" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-warm)"/>
        </marker>
        <marker id="arr-user" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-user)"/>
        </marker>
        <marker id="arr-muted" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-muted)"/>
        </marker>
      </defs>`;
  }

  const DIAGRAMS = {
    // ================= DAY 1: Linux Boot Pipeline =================
    "day1-boot-chain": () => `
      <svg viewBox="0 0 820 260" width="820" height="260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Linux 启动全链路架构图">
        ${defs()}
        <!-- Phase bands -->
        <rect x="10" y="14" width="250" height="232" rx="12" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-dasharray="4 3"/>
        <text x="24" y="36" fill="var(--accent-warm)" font-size="12" font-weight="700">硬件与固件阶段</text>

        <rect x="276" y="14" width="276" height="232" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-dasharray="4 3"/>
        <text x="290" y="36" fill="var(--accent)" font-size="12" font-weight="700">引导与内核初始化阶段（Ring 0）</text>

        <rect x="568" y="14" width="242" height="232" rx="12" fill="var(--accent-user-soft)" stroke="var(--accent-user)" stroke-dasharray="4 3"/>
        <text x="582" y="36" fill="var(--accent-user)" font-size="12" font-weight="700">用户空间就绪阶段（Ring 3）</text>

        <!-- Boxes -->
        <g font-family="var(--font-sans)">
          <rect x="24" y="54" width="104" height="72" rx="9" fill="var(--svg-box)" stroke="var(--accent-warm)" stroke-width="1.6"/>
          <text x="76" y="78" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">1. CPU 复位</text>
          <text x="76" y="96" text-anchor="middle" fill="var(--svg-muted)" font-size="10">Reset Vector</text>
          <text x="76" y="112" text-anchor="middle" fill="var(--svg-muted)" font-size="10">0xFFFFFFF0</text>

          <rect x="144" y="54" width="104" height="72" rx="9" fill="var(--svg-box)" stroke="var(--accent-warm)" stroke-width="1.6"/>
          <text x="196" y="78" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">2. UEFI / BIOS</text>
          <text x="196" y="96" text-anchor="middle" fill="var(--svg-muted)" font-size="10">POST 硬件自检</text>
          <text x="196" y="112" text-anchor="middle" fill="var(--svg-muted)" font-size="10">读取 ESP / MBR</text>

          <rect x="290" y="54" width="114" height="72" rx="9" fill="var(--svg-box)" stroke="var(--accent)" stroke-width="1.6"/>
          <text x="347" y="78" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">3. GRUB2</text>
          <text x="347" y="96" text-anchor="middle" fill="var(--svg-muted)" font-size="10">加载 vmlinuz</text>
          <text x="347" y="112" text-anchor="middle" fill="var(--svg-muted)" font-size="10">&amp; initramfs</text>

          <rect x="424" y="54" width="114" height="72" rx="9" fill="var(--svg-box)" stroke="var(--accent)" stroke-width="1.6"/>
          <text x="481" y="78" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">4. Linux 内核</text>
          <text x="481" y="96" text-anchor="middle" fill="var(--svg-muted)" font-size="10">解压 · 长模式</text>
          <text x="481" y="112" text-anchor="middle" fill="var(--svg-muted)" font-size="10">start_kernel()</text>

          <rect x="582" y="54" width="102" height="72" rx="9" fill="var(--svg-box)" stroke="var(--accent-user)" stroke-width="1.6"/>
          <text x="633" y="78" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">5. initramfs</text>
          <text x="633" y="96" text-anchor="middle" fill="var(--svg-muted)" font-size="10">加载磁盘驱动</text>
          <text x="633" y="112" text-anchor="middle" fill="var(--svg-muted)" font-size="10">挂载真根分区</text>

          <rect x="698" y="54" width="100" height="72" rx="9" fill="var(--svg-box)" stroke="var(--accent-user)" stroke-width="1.6"/>
          <text x="748" y="78" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">6. PID 1</text>
          <text x="748" y="96" text-anchor="middle" fill="var(--svg-muted)" font-size="10">systemd</text>
          <text x="748" y="112" text-anchor="middle" fill="var(--svg-muted)" font-size="10">拉起全部服务</text>
        </g>

        <!-- Arrows -->
        <line x1="128" y1="90" x2="142" y2="90" stroke="var(--accent-warm)" stroke-width="2" marker-end="url(#arr-warm)"/>
        <line x1="248" y1="90" x2="288" y2="90" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="404" y1="90" x2="422" y2="90" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="538" y1="90" x2="580" y2="90" stroke="var(--accent-user)" stroke-width="2" marker-end="url(#arr-user)"/>
        <line x1="684" y1="90" x2="696" y2="90" stroke="var(--accent-user)" stroke-width="2" marker-end="url(#arr-user)"/>

        <!-- Bottom timeline notes -->
        <rect x="24" y="150" width="224" height="76" rx="8" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="36" y="172" fill="var(--svg-text)" font-size="11" font-weight="700">关键状态变化：</text>
        <text x="36" y="191" fill="var(--svg-muted)" font-size="10.5">• 传统 BIOS 从 16 位实模式起步</text>
        <text x="36" y="209" fill="var(--svg-muted)" font-size="10.5">• 现代 UEFI 原生 64 位并支持 GPT</text>

        <rect x="290" y="150" width="248" height="76" rx="8" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="302" y="172" fill="var(--svg-text)" font-size="11" font-weight="700">start_kernel() 核心初始化：</text>
        <text x="302" y="191" fill="var(--svg-muted)" font-size="10.5">• 页表与内存管理、中断表 IDT、调度器</text>
        <text x="302" y="209" fill="var(--svg-muted)" font-size="10.5">• 诞生 PID 0 (idle) → PID 1 &amp; PID 2 (kthreadd)</text>

        <rect x="582" y="150" width="216" height="76" rx="8" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="594" y="172" fill="var(--svg-text)" font-size="11" font-weight="700">从内核态到用户态：</text>
        <text x="594" y="191" fill="var(--svg-muted)" font-size="10.5">• switch_root 释放临时内存盘</text>
        <text x="594" y="209" fill="var(--svg-muted)" font-size="10.5">• execve("/sbin/init") 成为用户祖先</text>
      </svg>`,

    // ================= DAY 2: Ring 0/3 & Privilege =================
    "day2-cpu-rings": () => `
      <svg viewBox="0 0 820 290" width="820" height="290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="x86 CPU 特权环与 Linux 地址空间划分">
        ${defs()}
        <!-- Left: Concentric Rings -->
        <g transform="translate(185,148)">
          <circle r="122" fill="var(--accent-user-soft)" stroke="var(--accent-user)" stroke-width="2"/>
          <circle r="90" fill="var(--svg-bg)" stroke="var(--svg-stroke)" stroke-dasharray="4 3"/>
          <circle r="64" fill="var(--svg-bg)" stroke="var(--svg-stroke)" stroke-dasharray="4 3"/>
          <circle r="42" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-width="2.2"/>
          <text y="-100" text-anchor="middle" fill="var(--accent-user)" font-size="12" font-weight="700">Ring 3 · 用户态（Linux 应用程序）</text>
          <text y="-71" text-anchor="middle" fill="var(--svg-muted)" font-size="10">Ring 2（Linux 未使用）</text>
          <text y="-47" text-anchor="middle" fill="var(--svg-muted)" font-size="10">Ring 1（Linux 未使用）</text>
          <text y="-4" text-anchor="middle" fill="var(--accent-warm)" font-size="12" font-weight="700">Ring 0</text>
          <text y="14" text-anchor="middle" fill="var(--svg-text)" font-size="10.5">Linux 内核</text>
          <text y="106" text-anchor="middle" fill="var(--svg-muted)" font-size="10">CPL = CS 寄存器低 2 位</text>
        </g>

        <!-- Right: Privilege Boundary & Gate -->
        <rect x="356" y="24" width="444" height="104" rx="12" fill="var(--accent-user-soft)" stroke="var(--accent-user)" stroke-width="1.5"/>
        <text x="374" y="48" fill="var(--accent-user)" font-size="13" font-weight="700">用户空间（User Space · CPL = 3）</text>
        <rect x="374" y="60" width="126" height="52" rx="8" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="437" y="82" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="600">普通计算指令</text>
        <text x="437" y="100" text-anchor="middle" fill="var(--svg-muted)" font-size="10">ADD / MOV / JMP</text>

        <rect x="514" y="60" width="126" height="52" rx="8" fill="var(--svg-box)" stroke="var(--accent-danger)"/>
        <text x="577" y="82" text-anchor="middle" fill="var(--accent-danger)" font-size="11.5" font-weight="600">直接执行特权指令</text>
        <text x="577" y="100" text-anchor="middle" fill="var(--svg-muted)" font-size="10">CLI / HLT → #GP 崩溃</text>

        <rect x="654" y="60" width="130" height="52" rx="8" fill="var(--svg-box)" stroke="var(--accent)"/>
        <text x="719" y="82" text-anchor="middle" fill="var(--accent)" font-size="11.5" font-weight="600">合法受控入口</text>
        <text x="719" y="100" text-anchor="middle" fill="var(--svg-muted)" font-size="10">syscall / 中断 / 异常</text>

        <!-- Hardware boundary -->
        <line x1="356" y1="148" x2="800" y2="148" stroke="var(--accent-warm)" stroke-width="2.5" stroke-dasharray="7 5"/>
        <rect x="492" y="135" width="176" height="26" rx="13" fill="var(--svg-box)" stroke="var(--accent-warm)"/>
        <text x="580" y="152" text-anchor="middle" fill="var(--accent-warm)" font-size="11" font-weight="700">硬件特权边界（CPU MMU 强制）</text>

        <rect x="356" y="168" width="444" height="104" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.5"/>
        <text x="374" y="192" fill="var(--accent)" font-size="13" font-weight="700">内核空间（Kernel Space · CPL = 0）</text>
        <rect x="374" y="204" width="194" height="52" rx="8" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="471" y="226" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="600">独享当前进程的内核栈</text>
        <text x="471" y="244" text-anchor="middle" fill="var(--svg-muted)" font-size="10">保存 pt_regs 寄存器现场</text>

        <rect x="584" y="204" width="200" height="52" rx="8" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="684" y="226" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="600">操作全部硬件与页表</text>
        <text x="684" y="244" text-anchor="middle" fill="var(--svg-muted)" font-size="10">修改 CR3 / 控制磁盘网卡 / 调度</text>

        <!-- Down & Up arrows across gate -->
        <path d="M 702 114 L 702 200" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <path d="M 738 200 L 738 114" stroke="var(--accent-user)" stroke-width="2" marker-end="url(#arr-user)"/>
      </svg>`,

    // ================= DAY 3: Syscall Lifecycle =================
    "day3-syscall-flow": () => `
      <svg viewBox="0 0 820 280" width="820" height="280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="x86_64 read 系统调用全生命周期图">
        ${defs()}
        <!-- User band -->
        <rect x="14" y="16" width="792" height="106" rx="12" fill="var(--accent-user-soft)" stroke="var(--accent-user)"/>
        <text x="28" y="38" fill="var(--accent-user)" font-size="12" font-weight="700">用户态（Ring 3）</text>

        <rect x="28" y="50" width="166" height="58" rx="8" fill="var(--svg-box)" stroke="var(--accent-user)"/>
        <text x="111" y="73" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">1. 业务代码调用</text>
        <text x="111" y="93" text-anchor="middle" fill="var(--svg-muted)" font-size="10.5">read(fd, buf, 4096)</text>

        <rect x="224" y="50" width="212" height="58" rx="8" fill="var(--svg-box)" stroke="var(--accent-user)"/>
        <text x="330" y="73" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">2. glibc 装填寄存器</text>
        <text x="330" y="93" text-anchor="middle" fill="var(--svg-muted)" font-size="10">RAX=0 · RDI=fd · RSI=buf · RDX=4096</text>

        <rect x="466" y="50" width="142" height="58" rx="8" fill="var(--svg-box)" stroke="var(--accent-warm)" stroke-width="1.8"/>
        <text x="537" y="73" text-anchor="middle" fill="var(--accent-warm)" font-size="12" font-weight="700">3. 执行 syscall</text>
        <text x="537" y="93" text-anchor="middle" fill="var(--svg-muted)" font-size="10">RIP→RCX · 跳 MSR_LSTAR</text>

        <rect x="638" y="50" width="154" height="58" rx="8" fill="var(--svg-box)" stroke="var(--accent-ok)" stroke-width="1.6"/>
        <text x="715" y="73" text-anchor="middle" fill="var(--accent-ok)" font-size="12" font-weight="700">8. 返回用户态</text>
        <text x="715" y="93" text-anchor="middle" fill="var(--svg-muted)" font-size="10">RAX = 实际读取字节数</text>

        <!-- Kernel band -->
        <rect x="14" y="148" width="792" height="116" rx="12" fill="var(--accent-soft)" stroke="var(--accent)"/>
        <text x="28" y="170" fill="var(--accent)" font-size="12" font-weight="700">内核态（Ring 0 · 当前进程内核栈）</text>

        <rect x="28" y="184" width="176" height="64" rx="8" fill="var(--svg-box)" stroke="var(--accent)"/>
        <text x="116" y="208" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">4. entry_SYSCALL_64</text>
        <text x="116" y="226" text-anchor="middle" fill="var(--svg-muted)" font-size="10">swapgs · 切内核栈</text>
        <text x="116" y="240" text-anchor="middle" fill="var(--svg-muted)" font-size="10">压栈保存 pt_regs</text>

        <rect x="232" y="184" width="176" height="64" rx="8" fill="var(--svg-box)" stroke="var(--accent)"/>
        <text x="320" y="208" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">5. sys_call_table[0]</text>
        <text x="320" y="226" text-anchor="middle" fill="var(--svg-muted)" font-size="10">查表路由至</text>
        <text x="320" y="240" text-anchor="middle" fill="var(--svg-muted)" font-size="10">__x64_sys_read()</text>

        <rect x="436" y="184" width="182" height="64" rx="8" fill="var(--svg-box)" stroke="var(--accent)"/>
        <text x="527" y="208" text-anchor="middle" fill="var(--svg-text)" font-size="12" font-weight="700">6. VFS &amp; Page Cache</text>
        <text x="527" y="226" text-anchor="middle" fill="var(--svg-muted)" font-size="10">vfs_read() 命中缓存或读盘</text>
        <text x="527" y="240" text-anchor="middle" fill="var(--svg-muted)" font-size="10">copy_to_user() 拷贝数据</text>

        <rect x="646" y="184" width="146" height="64" rx="8" fill="var(--svg-box)" stroke="var(--accent-warm)"/>
        <text x="719" y="208" text-anchor="middle" fill="var(--accent-warm)" font-size="12" font-weight="700">7. sysretq 返回</text>
        <text x="719" y="226" text-anchor="middle" fill="var(--svg-muted)" font-size="10">恢复寄存器 &amp; 用户栈</text>
        <text x="719" y="240" text-anchor="middle" fill="var(--svg-muted)" font-size="10">CPL 0 → 3</text>

        <!-- Connectors -->
        <line x1="194" y1="79" x2="222" y2="79" stroke="var(--accent-user)" stroke-width="2" marker-end="url(#arr-user)"/>
        <line x1="436" y1="79" x2="464" y2="79" stroke="var(--accent-warm)" stroke-width="2" marker-end="url(#arr-warm)"/>
        <path d="M 537 108 L 537 134 L 116 134 L 116 182" fill="none" stroke="var(--accent-warm)" stroke-width="2" marker-end="url(#arr-warm)"/>
        <line x1="204" y1="216" x2="230" y2="216" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="408" y1="216" x2="434" y2="216" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="618" y1="216" x2="644" y2="216" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="719" y1="184" x2="719" y2="110" stroke="var(--accent-ok)" stroke-width="2" marker-end="url(#arr)"/>
      </svg>`,

    // ================= DAY 4: task_struct & Threads =================
    "day4-task-struct": () => `
      <svg viewBox="0 0 820 295" width="820" height="295" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Linux task_struct 进程与线程共享结构图">
        ${defs()}
        <!-- Thread 1 -->
        <rect x="24" y="24" width="230" height="114" rx="11" fill="var(--svg-box)" stroke="var(--accent)" stroke-width="2"/>
        <text x="40" y="48" fill="var(--accent)" font-size="13" font-weight="700">task_struct（主线程）</text>
        <text x="40" y="68" fill="var(--svg-text)" font-size="11" font-family="var(--font-mono)">pid = 1042 | tgid = 1042</text>
        <text x="40" y="88" fill="var(--svg-muted)" font-size="11">• 私有：内核栈、寄存器、vruntime</text>
        <text x="40" y="106" fill="var(--svg-muted)" font-size="11">• 指向共享资源：mm / files / sighand</text>
        <text x="40" y="124" fill="var(--accent-warm)" font-size="10.5">独立调度实体 (sched_entity)</text>

        <!-- Thread 2 -->
        <rect x="24" y="160" width="230" height="114" rx="11" fill="var(--svg-box)" stroke="var(--accent-user)" stroke-width="2"/>
        <text x="40" y="184" fill="var(--accent-user)" font-size="13" font-weight="700">task_struct（工作线程）</text>
        <text x="40" y="204" fill="var(--svg-text)" font-size="11" font-family="var(--font-mono)">pid = 1043 | tgid = 1042</text>
        <text x="40" y="224" fill="var(--svg-muted)" font-size="11">• 私有：内核栈、寄存器、vruntime</text>
        <text x="40" y="242" fill="var(--svg-muted)" font-size="11">• 由 clone(CLONE_VM|CLONE_FILES|...)</text>
        <text x="40" y="260" fill="var(--accent-warm)" font-size="10.5">独立调度实体 (sched_entity)</text>

        <!-- Shared resources column -->
        <rect x="336" y="24" width="224" height="72" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
        <text x="448" y="48" text-anchor="middle" fill="var(--accent)" font-size="12.5" font-weight="700">mm_struct（共享虚拟内存）</text>
        <text x="448" y="68" text-anchor="middle" fill="var(--svg-muted)" font-size="10.5">同一份页表 pgd · 代码段 · 堆 · mmap</text>
        <text x="448" y="84" text-anchor="middle" fill="var(--svg-muted)" font-size="10">切换同进程线程无需刷新 TLB！</text>

        <rect x="336" y="112" width="224" height="72" rx="10" fill="var(--accent-user-soft)" stroke="var(--accent-user)" stroke-width="1.6"/>
        <text x="448" y="136" text-anchor="middle" fill="var(--accent-user)" font-size="12.5" font-weight="700">files_struct（共享打开文件表）</text>
        <text x="448" y="156" text-anchor="middle" fill="var(--svg-muted)" font-size="10.5">FD 0/1/2、Socket、普通文件句柄</text>
        <text x="448" y="172" text-anchor="middle" fill="var(--svg-muted)" font-size="10">线程 A 打开的 fd，线程 B 可直接读写</text>

        <rect x="336" y="200" width="224" height="74" rx="10" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-width="1.6"/>
        <text x="448" y="224" text-anchor="middle" fill="var(--accent-warm)" font-size="12.5" font-weight="700">sighand_struct &amp; fs_struct</text>
        <text x="448" y="244" text-anchor="middle" fill="var(--svg-muted)" font-size="10.5">信号处理函数表、当前工作目录 cwd</text>
        <text x="448" y="260" text-anchor="middle" fill="var(--svg-muted)" font-size="10">（信号掩码 blocked 仍为每线程私有）</text>

        <!-- Private stacks callout -->
        <rect x="596" y="24" width="204" height="250" rx="12" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="698" y="50" text-anchor="middle" fill="var(--svg-text)" font-size="12.5" font-weight="700">对外视角 vs 内核视角</text>
        <line x1="612" y1="62" x2="784" y2="62" stroke="var(--svg-stroke)"/>
        <text x="612" y="86" fill="var(--accent)" font-size="11" font-weight="700">POSIX 用户视角：</text>
        <text x="612" y="106" fill="var(--svg-muted)" font-size="10.5">• getpid() 返回 TGID (1042)</text>
        <text x="612" y="124" fill="var(--svg-muted)" font-size="10.5">• 看起来是 1 个进程 2 个线程</text>
        <text x="612" y="156" fill="var(--accent-warm)" font-size="11" font-weight="700">Linux 内核视角：</text>
        <text x="612" y="176" fill="var(--svg-muted)" font-size="10.5">• 都是普通 task_struct！</text>
        <text x="612" y="194" fill="var(--svg-muted)" font-size="10.5">• 唯一区别只是共享标志位</text>
        <text x="612" y="212" fill="var(--svg-muted)" font-size="10.5">• 调度器按 task 粒度调度</text>
        <text x="612" y="246" fill="var(--accent-user)" font-size="10.5" font-family="var(--font-mono)">ps -eLf 可见 LWP(TID)</text>

        <!-- Arrows -->
        <path d="M 254 64 L 334 56" stroke="var(--accent)" stroke-width="1.8" marker-end="url(#arr)"/>
        <path d="M 254 88 L 334 140" stroke="var(--accent)" stroke-width="1.8" marker-end="url(#arr)"/>
        <path d="M 254 112 L 334 224" stroke="var(--accent)" stroke-width="1.4" stroke-dasharray="4 3" marker-end="url(#arr)"/>

        <path d="M 254 188 L 334 72" stroke="var(--accent-user)" stroke-width="1.8" marker-end="url(#arr-user)"/>
        <path d="M 254 212 L 334 156" stroke="var(--accent-user)" stroke-width="1.8" marker-end="url(#arr-user)"/>
        <path d="M 254 240 L 334 242" stroke="var(--accent-user)" stroke-width="1.4" stroke-dasharray="4 3" marker-end="url(#arr-user)"/>
      </svg>`,

    // ================= DAY 5: fork & COW =================
    "day5-cow-flow": () => `
      <svg viewBox="0 0 820 270" width="820" height="270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="fork 与写时复制 COW 页表原理图">
        ${defs()}
        <!-- Stage A: Immediately after fork -->
        <rect x="14" y="16" width="380" height="238" rx="12" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="30" y="40" fill="var(--accent)" font-size="13" font-weight="700">阶段 A：fork() 刚返回（零物理页复制）</text>

        <rect x="30" y="58" width="110" height="72" rx="8" fill="var(--accent-user-soft)" stroke="var(--accent-user)"/>
        <text x="85" y="80" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">父进程页表</text>
        <text x="85" y="99" text-anchor="middle" fill="var(--accent-warm)" font-size="10" font-family="var(--font-mono)">PTE0: RO (COW)</text>
        <text x="85" y="116" text-anchor="middle" fill="var(--accent-warm)" font-size="10" font-family="var(--font-mono)">PTE1: RO (COW)</text>

        <rect x="30" y="150" width="110" height="72" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
        <text x="85" y="172" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">子进程页表</text>
        <text x="85" y="191" text-anchor="middle" fill="var(--accent-warm)" font-size="10" font-family="var(--font-mono)">PTE0: RO (COW)</text>
        <text x="85" y="208" text-anchor="middle" fill="var(--accent-warm)" font-size="10" font-family="var(--font-mono)">PTE1: RO (COW)</text>

        <rect x="236" y="68" width="140" height="58" rx="8" fill="var(--bg-subtle)" stroke="var(--accent-warm)" stroke-width="1.6"/>
        <text x="306" y="92" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">物理页框 #A</text>
        <text x="306" y="111" text-anchor="middle" fill="var(--svg-muted)" font-size="10">_mapcount = 2（共享）</text>

        <rect x="236" y="154" width="140" height="58" rx="8" fill="var(--bg-subtle)" stroke="var(--accent-warm)" stroke-width="1.6"/>
        <text x="306" y="178" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">物理页框 #B</text>
        <text x="306" y="197" text-anchor="middle" fill="var(--svg-muted)" font-size="10">_mapcount = 2（共享）</text>

        <line x1="140" y1="92" x2="234" y2="92" stroke="var(--accent-user)" stroke-width="1.8" marker-end="url(#arr-user)"/>
        <line x1="140" y1="112" x2="234" y2="174" stroke="var(--accent-user)" stroke-width="1.5" stroke-dasharray="3 2" marker-end="url(#arr-user)"/>
        <line x1="140" y1="184" x2="234" y2="104" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="3 2" marker-end="url(#arr)"/>
        <line x1="140" y1="202" x2="234" y2="190" stroke="var(--accent)" stroke-width="1.8" marker-end="url(#arr)"/>

        <!-- Stage B: Child writes Page B -->
        <rect x="414" y="16" width="392" height="238" rx="12" fill="var(--svg-box)" stroke="var(--accent-warm)" stroke-width="1.5"/>
        <text x="430" y="40" fill="var(--accent-warm)" font-size="13" font-weight="700">阶段 B：子进程写入 Page #B（触发缺页分裂）</text>

        <rect x="430" y="58" width="116" height="72" rx="8" fill="var(--accent-user-soft)" stroke="var(--accent-user)"/>
        <text x="488" y="80" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">父进程页表</text>
        <text x="488" y="99" text-anchor="middle" fill="var(--svg-muted)" font-size="10" font-family="var(--font-mono)">PTE0: RO (共享)</text>
        <text x="488" y="116" text-anchor="middle" fill="var(--accent-ok)" font-size="10" font-family="var(--font-mono)">PTE1: RW → #B</text>

        <rect x="430" y="150" width="116" height="72" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
        <text x="488" y="172" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">子进程页表</text>
        <text x="488" y="191" text-anchor="middle" fill="var(--svg-muted)" font-size="10" font-family="var(--font-mono)">PTE0: RO (共享)</text>
        <text x="488" y="208" text-anchor="middle" fill="var(--accent-ok)" font-size="10" font-family="var(--font-mono)">PTE1: RW → #B'</text>

        <rect x="636" y="54" width="154" height="48" rx="8" fill="var(--bg-subtle)" stroke="var(--svg-stroke)"/>
        <text x="713" y="75" text-anchor="middle" fill="var(--svg-text)" font-size="11" font-weight="700">物理页框 #A (未动)</text>
        <text x="713" y="92" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">继续共享 · 省内存</text>

        <rect x="636" y="118" width="154" height="50" rx="8" fill="var(--bg-subtle)" stroke="var(--accent-user)"/>
        <text x="713" y="140" text-anchor="middle" fill="var(--svg-text)" font-size="11" font-weight="700">物理页框 #B (父独享)</text>
        <text x="713" y="157" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">原数据完好无损</text>

        <rect x="636" y="184" width="154" height="54" rx="8" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="1.8"/>
        <text x="713" y="206" text-anchor="middle" fill="var(--accent-ok)" font-size="11" font-weight="700">新物理页 #B' (子独享)</text>
        <text x="713" y="224" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">拷贝 4KB 后写入新值</text>

        <line x1="546" y1="95" x2="634" y2="78" stroke="var(--svg-muted)" stroke-width="1.4" marker-end="url(#arr-muted)"/>
        <line x1="546" y1="114" x2="634" y2="140" stroke="var(--accent-user)" stroke-width="1.8" marker-end="url(#arr-user)"/>
        <line x1="546" y1="186" x2="634" y2="86" stroke="var(--svg-muted)" stroke-width="1.4" stroke-dasharray="3 2" marker-end="url(#arr-muted)"/>
        <line x1="546" y1="208" x2="634" y2="210" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
      </svg>`,

    // ================= DAY 6: CFS Red-Black Tree =================
    "day6-cfs-rbtree": () => `
      <svg viewBox="0 0 820 275" width="820" height="275" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="CFS 红黑树与 vruntime 调度原理图">
        ${defs()}
        <!-- Left: Formula & Weight -->
        <rect x="16" y="20" width="290" height="236" rx="12" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="32" y="46" fill="var(--accent)" font-size="13" font-weight="700">CFS 核心公式：虚拟运行时间</text>
        <rect x="32" y="60" width="258" height="44" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
        <text x="161" y="87" text-anchor="middle" fill="var(--accent)" font-size="12.5" font-family="var(--font-mono)" font-weight="700">Δvruntime = Δexec × (1024 / weight)</text>

        <text x="32" y="130" fill="var(--svg-text)" font-size="11.5" font-weight="700">不同 nice 值的权重对比：</text>
        <text x="32" y="154" fill="var(--accent-ok)" font-size="11" font-family="var(--font-mono)">nice = -5  → weight = 3121（涨得慢）</text>
        <text x="32" y="176" fill="var(--svg-text)" font-size="11" font-family="var(--font-mono)">nice =  0  → weight = 1024（基准 1x）</text>
        <text x="32" y="198" fill="var(--accent-danger)" font-size="11" font-family="var(--font-mono)">nice = +5  → weight =  335（涨得快）</text>
        <text x="32" y="232" fill="var(--svg-muted)" font-size="10.5">核心思想：谁的 vruntime 最小，CPU 就先给谁！</text>

        <!-- Right: Red-Black Tree -->
        <rect x="328" y="20" width="476" height="236" rx="12" fill="var(--svg-box)" stroke="var(--svg-stroke)"/>
        <text x="346" y="46" fill="var(--svg-text)" font-size="13" font-weight="700">每核运行队列 cfs_rq · 红黑树（按 vruntime 排序）</text>

        <!-- Tree edges -->
        <line x1="566" y1="88" x2="472" y2="146" stroke="var(--svg-stroke)" stroke-width="2"/>
        <line x1="566" y1="88" x2="660" y2="146" stroke="var(--svg-stroke)" stroke-width="2"/>
        <line x1="472" y1="146" x2="412" y2="206" stroke="var(--accent)" stroke-width="2.4"/>
        <line x1="472" y1="146" x2="526" y2="206" stroke="var(--svg-stroke)" stroke-width="2"/>
        <line x1="660" y1="146" x2="720" y2="206" stroke="var(--svg-stroke)" stroke-width="2"/>

        <!-- Root -->
        <circle cx="566" cy="88" r="24" fill="var(--bg-subtle)" stroke="var(--svg-text)" stroke-width="2"/>
        <text x="566" y="85" text-anchor="middle" fill="var(--svg-text)" font-size="10.5" font-weight="700">P3</text>
        <text x="566" y="99" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">vr=42</text>

        <!-- Level 1 -->
        <circle cx="472" cy="146" r="24" fill="var(--accent-danger-soft)" stroke="var(--accent-danger)" stroke-width="2"/>
        <text x="472" y="143" text-anchor="middle" fill="var(--svg-text)" font-size="10.5" font-weight="700">P2</text>
        <text x="472" y="157" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">vr=28</text>

        <circle cx="660" cy="146" r="24" fill="var(--accent-danger-soft)" stroke="var(--accent-danger)" stroke-width="2"/>
        <text x="660" y="143" text-anchor="middle" fill="var(--svg-text)" font-size="10.5" font-weight="700">P5</text>
        <text x="660" y="157" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">vr=65</text>

        <!-- Leftmost (O(1) cached!) -->
        <circle cx="412" cy="206" r="26" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.6"/>
        <text x="412" y="203" text-anchor="middle" fill="var(--accent)" font-size="11" font-weight="700">P1 ★</text>
        <text x="412" y="217" text-anchor="middle" fill="var(--accent)" font-size="9.5">vr=12</text>

        <circle cx="526" cy="206" r="22" fill="var(--bg-subtle)" stroke="var(--svg-text)" stroke-width="1.6"/>
        <text x="526" y="203" text-anchor="middle" fill="var(--svg-text)" font-size="10">P4</text>
        <text x="526" y="216" text-anchor="middle" fill="var(--svg-muted)" font-size="9">vr=35</text>

        <circle cx="720" cy="206" r="22" fill="var(--bg-subtle)" stroke="var(--svg-text)" stroke-width="1.6"/>
        <text x="720" y="203" text-anchor="middle" fill="var(--svg-text)" font-size="10">P6</text>
        <text x="720" y="216" text-anchor="middle" fill="var(--svg-muted)" font-size="9">vr=88</text>

        <!-- rb_leftmost pointer -->
        <rect x="342" y="102" width="96" height="34" rx="7" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)"/>
        <text x="390" y="117" text-anchor="middle" fill="var(--accent-warm)" font-size="10" font-weight="700">rb_leftmost</text>
        <text x="390" y="130" text-anchor="middle" fill="var(--svg-muted)" font-size="9">O(1) 直接命中</text>
        <path d="M 380 136 L 398 180" stroke="var(--accent-warm)" stroke-width="2" marker-end="url(#arr-warm)"/>
      </svg>`,

    // ================= DAY 7: Interrupt Top & Bottom Half =================
    "day7-irq-halves": () => `
      <svg viewBox="0 0 820 250" width="820" height="250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Linux 中断上半部与下半部时间轴架构图">
        ${defs()}
        <!-- Timeline axis -->
        <line x1="36" y1="196" x2="790" y2="196" stroke="var(--svg-stroke)" stroke-width="2" marker-end="url(#arr-muted)"/>
        <text x="772" y="218" text-anchor="end" fill="var(--svg-muted)" font-size="11">时间轴 →</text>

        <!-- Normal execution -->
        <rect x="36" y="128" width="120" height="52" rx="8" fill="var(--accent-user-soft)" stroke="var(--accent-user)"/>
        <text x="96" y="150" text-anchor="middle" fill="var(--accent-user)" font-size="11.5" font-weight="700">用户进程运行</text>
        <text x="96" y="168" text-anchor="middle" fill="var(--svg-muted)" font-size="10">Ring 3</text>

        <!-- NIC Hardware IRQ trigger -->
        <rect x="148" y="22" width="144" height="44" rx="8" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)"/>
        <text x="220" y="42" text-anchor="middle" fill="var(--accent-warm)" font-size="11" font-weight="700">网卡 DMA 收到包</text>
        <text x="220" y="58" text-anchor="middle" fill="var(--svg-muted)" font-size="10">经 APIC 发送硬中断</text>
        <line x1="196" y1="66" x2="196" y2="108" stroke="var(--accent-warm)" stroke-width="2" marker-end="url(#arr-warm)"/>

        <!-- Top Half -->
        <rect x="166" y="112" width="140" height="68" rx="8" fill="var(--accent-danger-soft)" stroke="var(--accent-danger)" stroke-width="2"/>
        <text x="236" y="134" text-anchor="middle" fill="var(--accent-danger)" font-size="11.5" font-weight="700">上半部 HardIRQ</text>
        <text x="236" y="152" text-anchor="middle" fill="var(--svg-text)" font-size="10">极速（微秒级）· 禁睡眠</text>
        <text x="236" y="168" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">登记事件 + 置位 Softirq</text>

        <!-- Bottom Half -->
        <rect x="318" y="112" width="218" height="68" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
        <text x="427" y="134" text-anchor="middle" fill="var(--accent)" font-size="11.5" font-weight="700">下半部 Softirq（开中断运行）</text>
        <text x="427" y="152" text-anchor="middle" fill="var(--svg-text)" font-size="10">NET_RX_SOFTIRQ / NAPI 批量收包</text>
        <text x="427" y="168" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">耗时过长则交给 ksoftirqd/N 线程</text>

        <!-- Workqueue note -->
        <rect x="548" y="34" width="234" height="58" rx="8" fill="var(--svg-box)" stroke="var(--accent-user)"/>
        <text x="665" y="56" text-anchor="middle" fill="var(--accent-user)" font-size="11" font-weight="700">需要睡眠/互斥锁的重活？</text>
        <text x="665" y="75" text-anchor="middle" fill="var(--svg-muted)" font-size="10">交给 Workqueue（kworker 内核线程）</text>
        <path d="M 502 112 L 548 76" stroke="var(--accent-user)" stroke-width="1.6" stroke-dasharray="4 3" marker-end="url(#arr-user)"/>

        <!-- Resume user -->
        <rect x="550" y="128" width="218" height="52" rx="8" fill="var(--accent-user-soft)" stroke="var(--accent-user)"/>
        <text x="659" y="150" text-anchor="middle" fill="var(--accent-user)" font-size="11.5" font-weight="700">恢复被中断的用户进程</text>
        <text x="659" y="168" text-anchor="middle" fill="var(--svg-muted)" font-size="10">从 iret 返回原断点继续执行</text>

        <text x="236" y="218" text-anchor="middle" fill="var(--accent-danger)" font-size="10.5">关当前中断 · 不允许丢其他 IRQ</text>
        <text x="427" y="218" text-anchor="middle" fill="var(--accent)" font-size="10.5">允许响应新硬中断 · 不允许睡眠</text>
      </svg>`,

    // ================= DAY 8: Process State Machine =================
    "day8-process-fsm": () => `
      <svg viewBox="0 0 820 270" width="820" height="270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Linux 进程状态机转换图">
        ${defs()}
        <!-- R State -->
        <rect x="310" y="96" width="184" height="72" rx="12" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="2.2"/>
        <text x="402" y="124" text-anchor="middle" fill="var(--accent-ok)" font-size="14" font-weight="700">R · TASK_RUNNING</text>
        <text x="402" y="146" text-anchor="middle" fill="var(--svg-muted)" font-size="10.5">正在 CPU 运行 或 在就绪队列排队</text>

        <!-- S State -->
        <rect x="34" y="26" width="196" height="68" rx="11" fill="var(--accent-user-soft)" stroke="var(--accent-user)" stroke-width="1.8"/>
        <text x="132" y="52" text-anchor="middle" fill="var(--accent-user)" font-size="13" font-weight="700">S · 可中断睡眠</text>
        <text x="132" y="72" text-anchor="middle" fill="var(--svg-muted)" font-size="10">等事件或信号（可被 kill -9 唤醒）</text>

        <!-- D State -->
        <rect x="34" y="172" width="196" height="72" rx="11" fill="var(--accent-danger-soft)" stroke="var(--accent-danger)" stroke-width="2"/>
        <text x="132" y="198" text-anchor="middle" fill="var(--accent-danger)" font-size="13" font-weight="700">D · 不可中断睡眠</text>
        <text x="132" y="218" text-anchor="middle" fill="var(--svg-muted)" font-size="10">等关键硬件/磁盘 I/O · 忽略信号</text>
        <text x="132" y="234" text-anchor="middle" fill="var(--accent-danger)" font-size="9.5">计入 Load Average！</text>

        <!-- T State -->
        <rect x="322" y="14" width="160" height="52" rx="10" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-width="1.6"/>
        <text x="402" y="38" text-anchor="middle" fill="var(--accent-warm)" font-size="12" font-weight="700">T · STOPPED / TRACED</text>
        <text x="402" y="55" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">SIGSTOP 或 gdb 断点</text>

        <!-- Z State -->
        <rect x="576" y="42" width="214" height="72" rx="11" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-width="2"/>
        <text x="683" y="68" text-anchor="middle" fill="var(--accent-warm)" font-size="13" font-weight="700">Z · EXIT_ZOMBIE（僵尸）</text>
        <text x="683" y="88" text-anchor="middle" fill="var(--svg-muted)" font-size="10">内存已释 · 仅留 task_struct 退出码</text>
        <text x="683" y="104" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">已死亡，kill -9 无效！需父 wait()</text>

        <!-- X State -->
        <rect x="576" y="164" width="214" height="64" rx="11" fill="var(--bg-subtle)" stroke="var(--svg-stroke)" stroke-width="1.8"/>
        <text x="683" y="192" text-anchor="middle" fill="var(--svg-text)" font-size="13" font-weight="700">X · EXIT_DEAD（彻底销毁）</text>
        <text x="683" y="212" text-anchor="middle" fill="var(--svg-muted)" font-size="10">父进程 waitpid() 回收后释放 PID</text>

        <!-- Transitions -->
        <path d="M 310 112 L 232 70" stroke="var(--accent-user)" stroke-width="1.8" marker-end="url(#arr-user)"/>
        <path d="M 232 82 L 308 124" stroke="var(--accent)" stroke-width="1.8" marker-end="url(#arr)"/>
        <path d="M 310 154 L 232 192" stroke="var(--accent-danger)" stroke-width="1.8" marker-end="url(#arr-warm)"/>
        <path d="M 232 206 L 308 166" stroke="var(--accent)" stroke-width="1.8" marker-end="url(#arr)"/>
        <line x1="388" y1="96" x2="388" y2="68" stroke="var(--accent-warm)" stroke-width="1.6" marker-end="url(#arr-warm)"/>
        <line x1="416" y1="68" x2="416" y2="94" stroke="var(--accent)" stroke-width="1.6" marker-end="url(#arr)"/>
        <path d="M 494 114 L 574 82" stroke="var(--accent-warm)" stroke-width="2" marker-end="url(#arr-warm)"/>
        <text x="530" y="88" text-anchor="middle" fill="var(--svg-muted)" font-size="10">exit()</text>
        <line x1="683" y1="114" x2="683" y2="162" stroke="var(--svg-muted)" stroke-width="2" marker-end="url(#arr-muted)"/>
        <text x="738" y="142" text-anchor="middle" fill="var(--svg-muted)" font-size="10">父 waitpid()</text>
      </svg>`,

    // ================= DAY 9: 4-Level Page Table & TLB =================
    "day9-pagetable": () => `
      <svg viewBox="0 0 820 290" width="820" height="290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="x86_64 48位虚拟地址四级页表与 TLB 翻译图">
        ${defs()}
        <!-- Virtual Address Bit Bar -->
        <text x="20" y="26" fill="var(--svg-text)" font-size="12" font-weight="700">64 位虚拟地址（实际使用低 48 位，高 16 位做符号扩展）：</text>
        <g font-family="var(--font-mono)" font-size="11">
          <rect x="20" y="36" width="110" height="36" rx="4" fill="var(--bg-subtle)" stroke="var(--svg-stroke)"/>
          <text x="75" y="58" text-anchor="middle" fill="var(--svg-muted)">[63:48] 符号扩展</text>

          <rect x="132" y="36" width="122" height="36" rx="4" fill="var(--accent-soft)" stroke="var(--accent)"/>
          <text x="193" y="58" text-anchor="middle" fill="var(--accent)" font-weight="700">PGD [47:39] 9b</text>

          <rect x="256" y="36" width="122" height="36" rx="4" fill="var(--accent-soft)" stroke="var(--accent)"/>
          <text x="317" y="58" text-anchor="middle" fill="var(--accent)" font-weight="700">PUD [38:30] 9b</text>

          <rect x="380" y="36" width="122" height="36" rx="4" fill="var(--accent-soft)" stroke="var(--accent)"/>
          <text x="441" y="58" text-anchor="middle" fill="var(--accent)" font-weight="700">PMD [29:21] 9b</text>

          <rect x="504" y="36" width="122" height="36" rx="4" fill="var(--accent-soft)" stroke="var(--accent)"/>
          <text x="565" y="58" text-anchor="middle" fill="var(--accent)" font-weight="700">PTE [20:12] 9b</text>

          <rect x="628" y="36" width="172" height="36" rx="4" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)"/>
          <text x="714" y="58" text-anchor="middle" fill="var(--accent-warm)" font-weight="700">页内偏移 [11:0] 12b (4KB)</text>
        </g>

        <!-- TLB Fast Path -->
        <rect x="20" y="92" width="780" height="44" rx="9" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)"/>
        <text x="38" y="119" fill="var(--accent-ok)" font-size="12" font-weight="700">⚡ 快路径：MMU 先查 CPU 内置 TLB 缓存 → 命中（~99%）直接 1 周期得到物理页框号 PFN！</text>

        <!-- Slow Path: 4-level walk -->
        <text x="20" y="160" fill="var(--svg-muted)" font-size="11.5" font-weight="700">🐢 慢路径（TLB Miss）：硬件页表遍历器从 CR3 寄存器出发，依次 4 次访存：</text>

        <rect x="20" y="176" width="88" height="84" rx="8" fill="var(--accent-user-soft)" stroke="var(--accent-user)"/>
        <text x="64" y="206" text-anchor="middle" fill="var(--accent-user)" font-size="12" font-weight="700">CR3</text>
        <text x="64" y="226" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">进程 PGD</text>
        <text x="64" y="242" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">物理基址</text>

        <rect x="132" y="176" width="108" height="84" rx="8" fill="var(--svg-box)" stroke="var(--accent)"/>
        <text x="186" y="202" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">1. PGD 表</text>
        <text x="186" y="222" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">512 项 × 8B</text>
        <text x="186" y="240" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">每项管 512GB</text>

        <rect x="264" y="176" width="108" height="84" rx="8" fill="var(--svg-box)" stroke="var(--accent)"/>
        <text x="318" y="202" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">2. PUD 表</text>
        <text x="318" y="222" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">512 项 × 8B</text>
        <text x="318" y="240" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">每项管 1GB</text>

        <rect x="396" y="176" width="108" height="84" rx="8" fill="var(--svg-box)" stroke="var(--accent)"/>
        <text x="450" y="202" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">3. PMD 表</text>
        <text x="450" y="222" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">512 项 × 8B</text>
        <text x="450" y="240" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">每项管 2MB</text>

        <rect x="528" y="176" width="108" height="84" rx="8" fill="var(--svg-box)" stroke="var(--accent)"/>
        <text x="582" y="202" text-anchor="middle" fill="var(--svg-text)" font-size="11.5" font-weight="700">4. PTE 表</text>
        <text x="582" y="222" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">得物理页框 PFN</text>
        <text x="582" y="240" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">+ RW/NX/U 权限</text>

        <rect x="660" y="176" width="140" height="84" rx="8" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-width="1.8"/>
        <text x="730" y="204" text-anchor="middle" fill="var(--accent-warm)" font-size="12" font-weight="700">最终物理地址</text>
        <text x="730" y="224" text-anchor="middle" fill="var(--svg-text)" font-size="10" font-family="var(--font-mono)">PFN &lt;&lt; 12 | Offset</text>
        <text x="730" y="242" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">并回填进 TLB</text>

        <line x1="108" y1="218" x2="130" y2="218" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="240" y1="218" x2="262" y2="218" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="372" y1="218" x2="394" y2="218" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="504" y1="218" x2="526" y2="218" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="636" y1="218" x2="658" y2="218" stroke="var(--accent-warm)" stroke-width="2" marker-end="url(#arr-warm)"/>
      </svg>`,

    // ================= DAY 10: Buddy + Slab + Page Cache =================
    "day10-phys-mem": () => `
      <svg viewBox="0 0 820 275" width="820" height="275" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Linux 物理内存分层管理：伙伴系统、SLUB 与 Page Cache">
        ${defs()}
        <!-- Layer 1: Physical RAM & Zones -->
        <rect x="20" y="196" width="780" height="62" rx="10" fill="var(--bg-subtle)" stroke="var(--svg-stroke)" stroke-width="1.6"/>
        <text x="410" y="221" text-anchor="middle" fill="var(--svg-text)" font-size="13" font-weight="700">物理内存页框数组（struct page[] · 每页 4KB）</text>
        <text x="410" y="243" text-anchor="middle" fill="var(--svg-muted)" font-size="11">按 NUMA 节点（pglist_data）与管理区（ZONE_DMA / ZONE_DMA32 / ZONE_NORMAL）划分</text>

        <!-- Layer 2: Buddy Allocator -->
        <rect x="20" y="114" width="780" height="64" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
        <text x="38" y="138" fill="var(--accent)" font-size="13" font-weight="700">伙伴系统（Buddy Allocator）—— 页级分配器（消灭外部碎片）</text>
        <text x="38" y="160" fill="var(--svg-muted)" font-size="11">维护 11 条空闲链表：Order 0 (4KB) · Order 1 (8KB) · Order 2 (16KB) · ... · Order 10 (4MB) · 申请不足则折半分裂，释放则找伙伴合并</text>

        <!-- Layer 3: Consumers -->
        <rect x="20" y="20" width="244" height="74" rx="10" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-width="1.6"/>
        <text x="142" y="44" text-anchor="middle" fill="var(--accent-warm)" font-size="12.5" font-weight="700">SLUB / Slab 分配器</text>
        <text x="142" y="64" text-anchor="middle" fill="var(--svg-text)" font-size="10.5">小对象缓存（消灭内部碎片）</text>
        <text x="142" y="81" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">task_struct · inode · dentry · kmalloc</text>

        <rect x="288" y="20" width="244" height="74" rx="10" fill="var(--accent-user-soft)" stroke="var(--accent-user)" stroke-width="1.6"/>
        <text x="410" y="44" text-anchor="middle" fill="var(--accent-user)" font-size="12.5" font-weight="700">用户进程匿名页（Anon）</text>
        <text x="410" y="64" text-anchor="middle" fill="var(--svg-text)" font-size="10.5">按需缺页向伙伴系统领 4KB 页</text>
        <text x="410" y="81" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">进程堆（malloc）、栈、匿名 mmap</text>

        <rect x="556" y="20" width="244" height="74" rx="10" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="1.6"/>
        <text x="678" y="44" text-anchor="middle" fill="var(--accent-ok)" font-size="12.5" font-weight="700">Page Cache（文件页缓存）</text>
        <text x="678" y="64" text-anchor="middle" fill="var(--svg-text)" font-size="10.5">“空闲内存就是浪费”哲学</text>
        <text x="678" y="81" text-anchor="middle" fill="var(--svg-muted)" font-size="9.5">缓存磁盘文件 · 内存紧张可随时回收</text>

        <!-- Vertical connectors -->
        <line x1="142" y1="94" x2="142" y2="112" stroke="var(--accent-warm)" stroke-width="2" marker-end="url(#arr-warm)"/>
        <line x1="410" y1="94" x2="410" y2="112" stroke="var(--accent-user)" stroke-width="2" marker-end="url(#arr-user)"/>
        <line x1="678" y1="94" x2="678" y2="112" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
        <line x1="410" y1="178" x2="410" y2="194" stroke="var(--accent)" stroke-width="2" marker-end="url(#arr)"/>
      </svg>`
  };

  window.LinuxMastery.renderDiagram = function (id, caption) {
    const fn = DIAGRAMS[id];
    if (!fn) return "";
    return `
      <figure class="diagram-figure">
        <div class="diagram-canvas">${fn()}</div>
        ${caption ? `<figcaption class="diagram-caption">${caption}</figcaption>` : ""}
      </figure>`;
  };
})();
