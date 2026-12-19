/**
 * 全站客户端交互脚本。
 *
 * 结构说明：
 * - 深色模式的「初始化」在 BaseHead 的内联脚本里（必须在渲染前执行），
 *   这里只负责切换按钮的行为；
 * - 页面级逻辑都挂在 Astro 的 astro:page-load 事件上：首次加载和每次
 *   View Transitions 导航后都会触发，各函数自身幂等；
 * - 彩蛋编辑模式的重量级逻辑在 src/scripts/editor.ts，按需动态加载；
 * - 不使用任何框架运行时，全部是原生 DOM 操作。
 */

import { escapeHtml, showToast } from './ui';

/* ------------------------------------------------------------------ */
/* 深浅色切换（委托监听，注册一次，跨页面导航持续有效）                  */
/* ------------------------------------------------------------------ */
document.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest('[data-theme-toggle]');
  if (!button) return;

  const dark = document.documentElement.classList.toggle('dark');
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {
    /* localStorage 不可用（如隐私模式）时忽略，仅本次会话生效 */
  }
});

/* ------------------------------------------------------------------ */
/* 首页打字机                                                        */
/* ------------------------------------------------------------------ */
function initTypewriter() {
  const el = document.getElementById('typewriter');
  if (!el || el.dataset.ready) return;
  el.dataset.ready = '1';

  let phrases: string[];
  try {
    phrases = JSON.parse(el.dataset.phrases ?? '[]') as string[];
  } catch {
    return;
  }
  if (phrases.length === 0) return;

  // 尊重「减少动态效果」：直接显示第一句
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = phrases[0]!;
    return;
  }

  let phraseIndex = 0;
  let charIndex = 0;
  let deleting = false;

  const tick = () => {
    // 页面已离开（View Transitions 换走了 DOM）就停止循环
    if (!el.isConnected) return;

    const current = phrases[phraseIndex]!;
    charIndex += deleting ? -1 : 1;
    el.textContent = current.slice(0, charIndex);

    let wait = deleting ? 40 : 100;
    if (!deleting && charIndex === current.length) {
      wait = 2200; // 打完停留
      deleting = true;
    } else if (deleting && charIndex === 0) {
      deleting = false;
      phraseIndex = (phraseIndex + 1) % phrases.length;
      wait = 450; // 换句前的空隙
    }
    window.setTimeout(tick, wait);
  };
  tick();
}

/* ------------------------------------------------------------------ */
/* 滚动渐显：.reveal 元素进入视口时加 .in-view                        */
/* ------------------------------------------------------------------ */
let revealObserver: IntersectionObserver | null = null;

function initReveal() {
  const els = document.querySelectorAll<HTMLElement>('.reveal');
  if (els.length === 0) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('in-view'));
    return;
  }

  revealObserver ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          revealObserver?.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -48px 0px' },
  );

  els.forEach((el) => {
    if (el.dataset.revealInit) return;
    el.dataset.revealInit = '1';
    revealObserver!.observe(el);
  });
}

/* ------------------------------------------------------------------ */
/* 项目卡片：鼠标聚光（--mx/--my 驱动 ::before 光晕）+ 轻微 3D 倾斜     */
/* 仅精确指针（鼠标）设备启用；触屏与「减少动态效果」自动跳过            */
/* ------------------------------------------------------------------ */
function initTilt() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((card) => {
    if (card.dataset.tiltInit) return;
    card.dataset.tiltInit = '1';
    if (reduced) return; // 仍保留 ::before 聚光（纯透明度，无位移动画）

    let raf = 0;
    let evt: MouseEvent | null = null;

    const apply = () => {
      raf = 0;
      if (!evt) return;
      const rect = card.getBoundingClientRect();
      const px = (evt.clientX - rect.left) / rect.width;
      const py = (evt.clientY - rect.top) / rect.height;
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      card.style.transform = `perspective(900px) rotateX(${((0.5 - py) * 4).toFixed(2)}deg) rotateY(${((px - 0.5) * 4).toFixed(2)}deg) translateY(-2px)`;
    };

    card.addEventListener('mousemove', (e) => {
      evt = e as MouseEvent;
      if (!raf) raf = requestAnimationFrame(apply);
    });
    card.addEventListener('mouseleave', () => {
      evt = null;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      card.style.transform = '';
    });
  });
}

/* ------------------------------------------------------------------ */
/* Hero 鼠标追随微光（--gx/--gy 驱动 .hero-glow 径向光晕）             */
/* ------------------------------------------------------------------ */
function initHeroGlow() {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (!hero || hero.dataset.glowInit) return;
  hero.dataset.glowInit = '1';
  if (!window.matchMedia('(pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let raf = 0;
  hero.addEventListener('mousemove', (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const rect = hero.getBoundingClientRect();
      hero.style.setProperty(
        '--gx',
        `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`,
      );
      hero.style.setProperty(
        '--gy',
        `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`,
      );
      hero.classList.add('glow-on');
    });
  });
  hero.addEventListener('mouseleave', () => hero.classList.remove('glow-on'));
}

/* ------------------------------------------------------------------ */
/* 列表筛选：项目页按语言、博客页按标签（纯前端，无请求）               */
/* ------------------------------------------------------------------ */
function initFilters() {
  for (const bar of document.querySelectorAll<HTMLElement>('[data-filter-bar]')) {
    if (bar.dataset.ready) continue;
    bar.dataset.ready = '1';

    const target = bar.dataset.filterTarget; // 项目页 'language'，博客页 'tags'
    const mode = bar.dataset.filterMode ?? 'exact'; // exact：相等；includes：逗号列表包含
    const container = document.querySelector('[data-filter-items]');
    const emptyNote = document.querySelector('[data-filter-empty]');
    if (!target || !container) continue;

    const items = [...container.querySelectorAll<HTMLElement>(`[data-${target}]`)];
    const buttons = [...bar.querySelectorAll<HTMLButtonElement>('button[data-value]')];
    if (items.length === 0 || buttons.length === 0) continue;

    bar.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        'button[data-value]',
      );
      if (!button) return;

      // 再次点击已选中的标签 = 取消筛选（恢复全部）
      const wasActive = button.classList.contains('is-active');
      const requested = button.dataset.value ?? '全部';
      const value = requested === '全部' || wasActive ? '全部' : requested;

      for (const b of buttons) b.classList.toggle('is-active', b === button && value !== '全部');

      let visible = 0;
      for (const item of items) {
        const itemValue = item.getAttribute(`data-${target}`) ?? '';
        const show =
          value === '全部' ||
          (mode === 'exact' ? itemValue === value : itemValue.split(',').includes(value));
        item.classList.toggle('hidden', !show);
        if (show) visible++;
      }
      emptyNote?.classList.toggle('hidden', visible > 0);
    });
  }
}

/* ------------------------------------------------------------------ */
/* 代码块一键复制                                                    */
/* ------------------------------------------------------------------ */
function initCodeCopy() {
  for (const pre of document.querySelectorAll<HTMLPreElement>('pre.astro-code')) {
    if (pre.closest('.code-block-wrap')) continue; // 幂等：已包过壳就跳过

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'code-copy-btn';
    button.textContent = '复制';
    button.setAttribute('aria-label', '复制代码');

    button.addEventListener('click', async () => {
      const code = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
      let ok = true;
      try {
        await navigator.clipboard.writeText(code);
      } catch {
        // 非安全上下文（http）或旧浏览器的回退方案
        const textarea = document.createElement('textarea');
        textarea.value = code;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        ok = document.execCommand('copy');
        textarea.remove();
      }

      button.textContent = ok ? '已复制' : '复制失败';
      button.classList.add('is-copied');
      window.setTimeout(() => {
        button.textContent = '复制';
        button.classList.remove('is-copied');
      }, 1600);
    });

    // 包一层以便按钮绝对定位在右上角（直接放进 pre 会跟着横向滚动）
    const wrap = document.createElement('div');
    wrap.className = 'code-block-wrap';
    pre.replaceWith(wrap);
    wrap.append(pre, button);
  }
}

/* ------------------------------------------------------------------ */
/* 全局搜索（Ctrl / Cmd + K）                                        */
/* ------------------------------------------------------------------ */
interface SearchIndex {
  posts: { title: string; description: string; tags: string[]; url: string; date: string }[];
  projects: { name: string; description: string; topics: string[]; url: string }[];
}

/** 懒加载：第一次打开弹窗才请求，之后复用 */
let indexPromise: Promise<SearchIndex> | null = null;
function loadIndex(): Promise<SearchIndex> {
  indexPromise ??= fetch(`${import.meta.env.BASE_URL}search-index.json`)
    .then((response) => response.json() as Promise<SearchIndex>)
    .catch(() => ({ posts: [], projects: [] }));
  return indexPromise;
}

function getDialog(): HTMLDialogElement | null {
  return document.getElementById('search-dialog') as HTMLDialogElement | null;
}

function resultItem(href: string, kind: string, title: string, subtitle: string): string {
  return `
    <a href="${href}" data-result
       class="block rounded-lg px-3 py-2.5 transition-colors duration-150 hover:bg-bg-soft">
      <span class="flex items-center gap-2 text-sm font-medium">
        <span class="shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] font-normal text-muted">${kind}</span>
        <span class="truncate">${escapeHtml(title)}</span>
      </span>
      <span class="mt-0.5 block truncate text-xs text-muted">${escapeHtml(subtitle)}</span>
    </a>`;
}

function resultLinks(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('a[data-result]')];
}

function setActive(container: HTMLElement, index: number): void {
  const list = resultLinks(container);
  list.forEach((el, i) => el.classList.toggle('bg-bg-soft', i === index));
  list[index]?.scrollIntoView({ block: 'nearest' });
  container.dataset.activeIndex = String(index);
}

async function renderResults(query: string, container: HTMLElement): Promise<void> {
  const index = await loadIndex();
  if (!container.isConnected) return; // 弹窗已随页面切换被换掉

  const q = query.trim().toLowerCase();
  const posts = index.posts
    .filter(
      (p) =>
        q === '' ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((tag) => tag.toLowerCase().includes(q)),
    )
    .slice(0, 5);
  const projects = index.projects
    .filter(
      (p) =>
        q === '' ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.topics.some((topic) => topic.toLowerCase().includes(q)),
    )
    .slice(0, 5);

  if (posts.length === 0 && projects.length === 0) {
    container.innerHTML = `<p class="px-3 py-8 text-center text-sm text-muted">没有找到「${escapeHtml(query)}」相关内容。</p>`;
    return;
  }

  let html = '';
  if (posts.length > 0) {
    html += '<p class="px-3 pb-1 pt-2 text-xs text-muted">文章</p>';
    html += posts
      .map((p) => resultItem(p.url, '文章', p.title, `${p.date} · ${p.description}`))
      .join('');
  }
  if (projects.length > 0) {
    html += '<p class="px-3 pb-1 pt-2 text-xs text-muted">项目</p>';
    html += projects
      .map((p) => resultItem(p.url, '项目', p.name, p.description || p.topics.join(' / ')))
      .join('');
  }
  container.innerHTML = html;
  setActive(container, 0);
}

function openSearch(): void {
  const dlg = getDialog();
  if (!dlg || dlg.open) return;
  dlg.showModal();

  const input = dlg.querySelector<HTMLInputElement>('[data-search-input]');
  const container = dlg.querySelector<HTMLElement>('[data-search-results]');
  if (input) input.value = '';
  if (container) renderResults('', container);
  input?.focus();
}

function closeSearch(): void {
  getDialog()?.close();
}

// 快捷键：Ctrl / Cmd + K 开关（document 级监听，跨导航有效）
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    const dlg = getDialog();
    if (!dlg) return;
    if (dlg.open) closeSearch();
    else openSearch();
  }
});

// 导航栏放大镜 + 点击遮罩关闭（委托监听）
document.addEventListener('click', (event) => {
  if ((event.target as HTMLElement).closest('[data-search-open]')) {
    openSearch();
    return;
  }
  const dlg = getDialog();
  if (dlg?.open && event.target === dlg) closeSearch();
});

/** 绑定当前文档里搜索弹窗的内部事件（换页后元素是新的，需要重新绑定） */
function initSearchDialog(): void {
  const dlg = getDialog();
  if (!dlg || dlg.dataset.ready) return;
  dlg.dataset.ready = '1';

  const input = dlg.querySelector<HTMLInputElement>('[data-search-input]');
  const container = dlg.querySelector<HTMLElement>('[data-search-results]');
  if (!input || !container) return;

  input.addEventListener('input', () => {
    renderResults(input.value, container);
  });

  input.addEventListener('keydown', (event) => {
    const list = resultLinks(container);
    if (list.length === 0) return;
    const current = Number(container.dataset.activeIndex ?? '0');

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(container, (current + 1) % list.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(container, (current - 1 + list.length) % list.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      list[current]?.click();
    }
  });

  // 选中结果跳转后关闭弹窗
  dlg.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('a[data-result]')) closeSearch();
  });
}

/* ------------------------------------------------------------------ */
/* 彩蛋：连点 logo 5 次 → 口令 → 本地草稿箱（编辑逻辑在 editor.ts）      */
/* ------------------------------------------------------------------ */
const EDIT_UNLOCK_KEY = 'wxk66-edit'; // 与 editor.ts 保持一致

let logoClicks = 0;
let logoTimer = 0;

function openPasscode(): void {
  const dlg = document.getElementById('edit-passcode') as HTMLDialogElement | null;
  if (!dlg) return;
  const input = dlg.querySelector<HTMLInputElement>('[data-passcode-input]');
  dlg.querySelector<HTMLElement>('[data-passcode-error]')?.classList.add('hidden');
  if (input) input.value = '';
  dlg.showModal();
  input?.focus();
}

function tryUnlock(): void {
  const dlg = document.getElementById('edit-passcode') as HTMLDialogElement | null;
  const input = dlg?.querySelector<HTMLInputElement>('[data-passcode-input]');
  const error = dlg?.querySelector<HTMLElement>('[data-passcode-error]');
  if (!dlg || !input) return;

  const expected = dlg.dataset.passcode ?? '';
  if (input.value === expected) {
    dlg.close();
    try {
      sessionStorage.setItem(EDIT_UNLOCK_KEY, '1');
    } catch {
      /* 忽略 */
    }
    showToast('编辑模式已开启：右下角「草稿箱」');
    void import('./editor').then((m) => {
      m.enableEditor();
      m.enhanceBlogPage();
    });
  } else {
    error?.classList.remove('hidden');
    input.select();
  }
}

function unlocked(): boolean {
  try {
    return sessionStorage.getItem(EDIT_UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

/** 彩蛋相关的常驻 UI：提升到 <html> 直下后不受 View Transitions 换页影响 */
const EDIT_UI_IDS = ['edit-fab', 'edit-passcode', 'edit-overlay'] as const;

/** 把彩蛋 UI 移到 <html> 下：VT 只替换 head/body，这些元素与其事件绑定得以存活 */
function hoistEditUi(): void {
  for (const id of EDIT_UI_IDS) {
    const el = document.getElementById(id);
    if (el && el.parentElement && el.parentElement !== document.documentElement) {
      document.documentElement.appendChild(el);
    }
  }
}

/** VT 换页会带来服务器渲染的新副本，删掉 body 里的副本，保留常驻版本 */
function removeSwappedEditUi(): void {
  for (const id of EDIT_UI_IDS) {
    document.querySelectorAll(`body #${id}`).forEach((el) => el.remove());
  }
}

/** 彩蛋监听全部用 document 级委托：只注册一次，跨 View Transitions 有效 */
function initEasterEgg(): void {
  if (document.documentElement.dataset.eggInit) return;
  document.documentElement.dataset.eggInit = '1';
  hoistEditUi();
  document.addEventListener('astro:after-swap', removeSwappedEditUi);

  // 连点 logo 计数（1.8 秒无后续点击则清零）。
  // capture 阶段执行：抢在 Astro 路由（冒泡阶段）之前拦截默认导航，
  // 避免每次点击都触发一次同页 View Transitions 重渲染。
  document.addEventListener(
    'click',
    (event) => {
      if (!(event.target as HTMLElement).closest('[data-logo]')) return;
      window.clearTimeout(logoTimer);
      logoClicks += 1;
      // 连点是彩蛋操作而不是导航：从第 2 次起阻止默认跳转
      if (logoClicks >= 2) event.preventDefault();
      logoTimer = window.setTimeout(() => {
        logoClicks = 0;
      }, 1800);
      if (logoClicks >= 5) {
        logoClicks = 0;
        if (unlocked()) {
          void import('./editor').then((m) => m.openOverlay());
        } else {
          openPasscode();
        }
      }
    },
    true,
  );

  // 口令弹窗按钮（委托，跨导航有效）
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const dlg = document.getElementById('edit-passcode') as HTMLDialogElement | null;
    if (!dlg) return;
    if (target.closest('[data-passcode-cancel]')) dlg.close();
    if (target.closest('[data-passcode-submit]')) tryUnlock();
    if (dlg.open && event.target === dlg) dlg.close(); // 点击遮罩关闭
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const dlg = document.getElementById('edit-passcode');
    if (!dlg?.open) return;
    if (event.target === dlg.querySelector('[data-passcode-input]')) {
      event.preventDefault();
      tryUnlock();
    }
  });
}

/** 已解锁时恢复编辑模式（每次页面加载后调用） */
function resumeEditor(): void {
  if (!unlocked()) return;
  void import('./editor').then((m) => {
    m.enableEditor();
    m.enhanceBlogPage();
  });
}

/* ------------------------------------------------------------------ */
/* 入口：立即执行一次 + 每次页面加载（含 View Transitions 导航）执行    */
/* ------------------------------------------------------------------ */
function initAll(): void {
  initTypewriter();
  initCodeCopy();
  initFilters();
  initSearchDialog();
  initReveal();
  initTilt();
  initHeroGlow();
  initEasterEgg();
  resumeEditor();
}

initAll();
document.addEventListener('astro:page-load', initAll);
