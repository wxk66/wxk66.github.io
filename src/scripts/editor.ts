/**
 * 彩蛋「本地草稿箱」的编辑器逻辑。
 *
 * 使用方式：连点左上角 logo 5 次 → 输入口令（app.ts 校验）→ 本模块被动态加载。
 * 能力：浏览已发布文章、新建/编辑本地草稿（Markdown + 实时预览）、
 *       导出 .md（提交仓库后正式发布）、JSON 备份/导入。
 *
 * 边界：这是纯静态站点，没有后端，草稿只保存在当前浏览器的 localStorage；
 *       预览渲染使用 marked，内容为站点作者本人所写，不做额外消毒。
 */
import { downloadText, escapeHtml, showToast } from './ui';

interface PostMeta {
  slug: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  tags: string[];
  body: string;
}

const DRAFTS_KEY = 'wxk66-drafts';
const UNLOCK_KEY = 'wxk66-edit';

/* ------------------------------------------------------------------ */
/* 存取                                                              */
/* ------------------------------------------------------------------ */

function loadDrafts(): Record<string, PostMeta> {
  try {
    const raw = JSON.parse(localStorage.getItem(DRAFTS_KEY) ?? '{}');
    return raw && typeof raw === 'object' ? (raw as Record<string, PostMeta>) : {};
  } catch {
    return {};
  }
}

function persistDrafts(map: Record<string, PostMeta>): void {
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(map));
  } catch {
    showToast('保存失败：浏览器存储不可用');
  }
}

export function isUnlocked(): boolean {
  try {
    return sessionStorage.getItem(UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* 已发布文章源码（/posts-source.json，构建时生成）                    */
/* ------------------------------------------------------------------ */

let sourcesPromise: Promise<PostMeta[]> | null = null;
let publishedSlugs = new Set<string>();

function loadSources(): Promise<PostMeta[]> {
  sourcesPromise ??= fetch(`${import.meta.env.BASE_URL}posts-source.json`)
    .then((r) => (r.ok ? r.json() : { posts: [] }))
    .then((d: { posts: PostMeta[] }) => {
      publishedSlugs = new Set(d.posts.map((p) => p.slug));
      return d.posts;
    })
    .catch(() => [] as PostMeta[]);
  return sourcesPromise;
}

/* ------------------------------------------------------------------ */
/* Markdown 预览（marked 按需加载，独立分包）                          */
/* ------------------------------------------------------------------ */

let markedFn: ((md: string) => string) | null = null;
async function ensureMarked(): Promise<(md: string) => string> {
  if (markedFn) return markedFn;
  const mod = await import('marked');
  markedFn = (md: string) => mod.marked.parse(md, { async: false }) as string;
  return markedFn;
}

/* ------------------------------------------------------------------ */
/* 元素获取（View Transitions 会换掉 DOM，每次都重新查询）              */
/* ------------------------------------------------------------------ */

const q = <T extends Element>(selector: string): T | null =>
  document.querySelector<T>(selector);

function overlay(): HTMLDialogElement | null {
  return q<HTMLDialogElement>('#edit-overlay');
}
function paneList(): HTMLElement | null {
  return q<HTMLElement>('.edit-pane-list');
}
function paneEditor(): HTMLElement | null {
  return q<HTMLElement>('.edit-pane-editor');
}

/* ------------------------------------------------------------------ */
/* 编辑器状态                                                        */
/* ------------------------------------------------------------------ */

/** 当前编辑中的文章（null = 未进入编辑） */
let current: PostMeta | null = null;
/** 当前文章是纯本地草稿（不在已发布列表里） */
let currentIsLocalOnly = false;
/** 当前文章是否存在于已发布列表 */
let currentIsPublished = false;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function fillForm(post: PostMeta): void {
  const form = q<HTMLFormElement>('[data-edit-form]');
  if (!form) return;
  (form.querySelector('[data-f-title]') as HTMLInputElement).value = post.title;
  (form.querySelector('[data-f-slug]') as HTMLInputElement).value = post.slug;
  (form.querySelector('[data-f-date]') as HTMLInputElement).value = post.date;
  (form.querySelector('[data-f-tags]') as HTMLInputElement).value = post.tags.join(', ');
  (form.querySelector('[data-f-description]') as HTMLTextAreaElement).value =
    post.description;
  (form.querySelector('[data-f-body]') as HTMLTextAreaElement).value = post.body;
}

function readForm(): PostMeta | null {
  const form = q<HTMLFormElement>('[data-edit-form]');
  if (!form || !current) return null;
  const title = (form.querySelector('[data-f-title]') as HTMLInputElement).value.trim();
  const slugInput = (form.querySelector('[data-f-slug]') as HTMLInputElement)
    .value.trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return {
    slug: slugInput || current.slug || 'post',
    title,
    description: (
      form.querySelector('[data-f-description]') as HTMLTextAreaElement
    ).value.trim(),
    date: (form.querySelector('[data-f-date]') as HTMLInputElement).value || today(),
    tags: (form.querySelector('[data-f-tags]') as HTMLInputElement)
      .value.split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean),
    body: (form.querySelector('[data-f-body]') as HTMLTextAreaElement).value,
  };
}

function buildMarkdown(post: PostMeta): string {
  return [
    '---',
    `title: ${post.title}`,
    `description: ${post.description}`,
    `date: ${post.date}`,
    `tags: [${post.tags.join(', ')}]`,
    '---',
    '',
    post.body,
    '',
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* 视图切换                                                          */
/* ------------------------------------------------------------------ */

function showEmpty(): void {
  current = null;
  currentIsLocalOnly = false;
  currentIsPublished = false;
  q<HTMLElement>('[data-edit-empty]')?.classList.remove('hidden');
  const form = q<HTMLFormElement>('[data-edit-form]');
  form?.classList.add('hidden');
  form?.classList.remove('flex');
  // 移动端：回到列表窗格
  paneList()?.classList.remove('max-md:hidden');
  paneEditor()?.classList.add('max-md:hidden');
}

function showEditor(): void {
  q<HTMLElement>('[data-edit-empty]')?.classList.add('hidden');
  const form = q<HTMLFormElement>('[data-edit-form]');
  form?.classList.remove('hidden');
  form?.classList.add('flex');
  // 移动端：进入编辑窗格
  paneList()?.classList.add('max-md:hidden');
  paneEditor()?.classList.remove('max-md:hidden');
  void switchTab('write');
}

async function switchTab(tab: 'write' | 'preview'): Promise<void> {
  const body = q<HTMLTextAreaElement>('[data-f-body]');
  const preview = q<HTMLElement>('[data-edit-preview]');
  const writeBtn = q<HTMLButtonElement>('[data-tab-write]');
  const previewBtn = q<HTMLButtonElement>('[data-tab-preview]');
  if (!body || !preview || !writeBtn || !previewBtn) return;

  const active = 'bg-bg-soft font-medium';
  const inactive = 'text-muted';
  if (tab === 'preview') {
    const render = await ensureMarked();
    preview.innerHTML = render(body.value) || '<p class="text-muted">（空）</p>';
    body.classList.add('hidden');
    preview.classList.remove('hidden');
    writeBtn.className = `rounded-md px-3 py-1 ${inactive}`;
    previewBtn.className = `rounded-md px-3 py-1 ${active}`;
  } else {
    body.classList.remove('hidden');
    preview.classList.add('hidden');
    writeBtn.className = `rounded-md px-3 py-1 ${active}`;
    previewBtn.className = `rounded-md px-3 py-1 ${inactive}`;
  }
}

/* ------------------------------------------------------------------ */
/* 列表渲染                                                          */
/* ------------------------------------------------------------------ */

function badge(text: string, accent = false): string {
  return `<span class="shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] ${
    accent ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line text-muted'
  }">${text}</span>`;
}

function renderList(published: PostMeta[]): void {
  const list = q<HTMLElement>('[data-edit-list]');
  if (!list) return;
  const drafts = loadDrafts();

  type Row = { post: PostMeta; kind: 'published' | 'draft'; modified: boolean };
  const rows: Row[] = [];
  for (const post of published) {
    rows.push({ post, kind: 'published', modified: Boolean(drafts[post.slug]) });
  }
  for (const draft of Object.values(drafts)) {
    if (!published.some((p) => p.slug === draft.slug)) {
      rows.push({ post: draft, kind: 'draft', modified: false });
    }
  }
  rows.sort((a, b) => b.post.date.localeCompare(a.post.date));

  if (rows.length === 0) {
    list.innerHTML =
      '<p class="px-3 py-6 text-center text-xs text-muted">还没有文章。</p>';
    return;
  }

  list.innerHTML = rows
    .map(({ post, kind, modified }) => {
      const badges =
        kind === 'draft'
          ? badge('本地草稿', true)
          : modified
            ? badge('已有本地修改', true) + badge('已发布')
            : badge('已发布');
      return `
      <div data-edit-item data-slug="${escapeHtml(post.slug)}" role="button" tabindex="0"
           class="cursor-pointer rounded-lg border border-transparent px-3 py-2.5 transition-colors duration-150 hover:border-line hover:bg-bg-soft">
        <div class="flex items-center gap-2">
          <p class="truncate text-sm font-medium">${escapeHtml(post.title) || '(无标题)'}</p>
          ${badges}
        </div>
        <p class="mt-0.5 truncate font-mono text-[11px] text-muted">${post.date} · ${escapeHtml(post.slug)}</p>
      </div>`;
    })
    .join('');

  list.querySelectorAll<HTMLElement>('[data-edit-item]').forEach((item) => {
    const open = () => void editPost(item.dataset.slug ?? '');
    item.addEventListener('click', open);
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  });
}

/* ------------------------------------------------------------------ */
/* 动作                                                              */
/* ------------------------------------------------------------------ */

async function editPost(slug: string): Promise<void> {
  const drafts = loadDrafts();
  const published = await loadSources();
  const publishedPost = published.find((p) => p.slug === slug);
  const local = drafts[slug];
  const source = local ?? publishedPost;
  if (!source) {
    showToast('找不到这篇文章');
    return;
  }
  current = structuredClone(source);
  currentIsLocalOnly = !publishedPost;
  currentIsPublished = Boolean(publishedPost);

  fillForm(current);
  syncActionButtons();
  showEditor();
}

function newPost(): void {
  current = { slug: '', title: '', description: '', date: today(), tags: [], body: '' };
  currentIsLocalOnly = true;
  currentIsPublished = false;
  fillForm(current);
  syncActionButtons();
  showEditor();
  q<HTMLInputElement>('[data-f-title]')?.focus();
}

/** 根据当前文章状态显示/隐藏「还原」「删除」按钮 */
function syncActionButtons(): void {
  const hasOverride = current !== null && Boolean(loadDrafts()[current.slug]);
  const reset = q<HTMLButtonElement>('[data-edit-reset]');
  const del = q<HTMLButtonElement>('[data-edit-delete]');
  // 已发布文章有本地修改 → 显示「还原为线上版本」
  if (reset) reset.classList.toggle('hidden', !(currentIsPublished && hasOverride));
  // 纯本地草稿 → 显示「删除」
  if (del) del.classList.toggle('hidden', !(currentIsLocalOnly && !currentIsPublished));
}

function saveCurrent(): void {
  const post = readForm();
  if (!post) return;
  if (!post.title) {
    showToast('请先填写标题');
    return;
  }
  const drafts = loadDrafts();
  drafts[post.slug] = post;
  persistDrafts(drafts);
  current = structuredClone(post);
  syncActionButtons();
  void loadSources().then(renderList);
  showToast('已保存到本地浏览器（导出 .md 提交仓库后正式发布）');
}

function deleteCurrent(): void {
  if (!current) return;
  const drafts = loadDrafts();
  delete drafts[current.slug];
  persistDrafts(drafts);
  void loadSources().then((published) => {
    renderList(published);
    showEmpty();
  });
  showToast('草稿已删除');
}

function resetCurrent(): void {
  if (!current) return;
  const drafts = loadDrafts();
  delete drafts[current.slug];
  persistDrafts(drafts);
  const slug = current.slug;
  showToast('已还原为线上版本');
  void editPost(slug);
}

function exportCurrent(): void {
  const post = readForm() ?? current;
  if (!post) return;
  downloadText(`${post.slug || 'post'}.md`, buildMarkdown(post), 'text/markdown');
}

function backupAll(): void {
  downloadText(
    `wxk66-drafts-${today()}.json`,
    JSON.stringify(loadDrafts(), null, 2),
    'application/json',
  );
}

function importBackup(file: File): void {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const incoming = JSON.parse(String(reader.result)) as Record<string, PostMeta>;
      const drafts = loadDrafts();
      let count = 0;
      for (const [slug, post] of Object.entries(incoming)) {
        if (post && typeof post.title === 'string' && typeof post.body === 'string') {
          drafts[slug] = { ...post, slug };
          count++;
        }
      }
      persistDrafts(drafts);
      void loadSources().then(renderList);
      showToast(`已导入 ${count} 篇草稿`);
    } catch {
      showToast('导入失败：文件不是有效的备份 JSON');
    }
  };
  reader.readAsText(file);
}

/* ------------------------------------------------------------------ */
/* 弹窗开关与事件绑定                                                */
/* ------------------------------------------------------------------ */

export async function openOverlay(): Promise<void> {
  const dlg = overlay();
  if (!dlg) return;
  bindOnce();
  renderList(await loadSources());
  if (!dlg.open) {
    dlg.showModal();
    showEmpty();
  }
}

function bindOnce(): void {
  const dlg = overlay();
  if (!dlg || dlg.dataset.editorBound) return;
  dlg.dataset.editorBound = '1';

  q<HTMLButtonElement>('[data-edit-close]')?.addEventListener('click', () => dlg.close());
  q<HTMLButtonElement>('[data-edit-exit]')?.addEventListener('click', () => disableEditor());
  q<HTMLButtonElement>('[data-edit-new]')?.addEventListener('click', newPost);
  q<HTMLButtonElement>('[data-edit-backup]')?.addEventListener('click', backupAll);
  q<HTMLButtonElement>('[data-edit-import]')?.addEventListener('click', () => {
    q<HTMLInputElement>('[data-edit-import-file]')?.click();
  });
  q<HTMLInputElement>('[data-edit-import-file]')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) importBackup(file);
    (e.target as HTMLInputElement).value = '';
  });
  q<HTMLButtonElement>('[data-edit-back]')?.addEventListener('click', () => {
    paneList()?.classList.remove('max-md:hidden');
    paneEditor()?.classList.add('max-md:hidden');
  });
  q<HTMLButtonElement>('[data-tab-write]')?.addEventListener('click', () =>
    void switchTab('write'),
  );
  q<HTMLButtonElement>('[data-tab-preview]')?.addEventListener('click', () =>
    void switchTab('preview'),
  );
  q<HTMLButtonElement>('[data-edit-delete]')?.addEventListener('click', deleteCurrent);
  q<HTMLButtonElement>('[data-edit-reset]')?.addEventListener('click', resetCurrent);
  q<HTMLButtonElement>('[data-edit-export]')?.addEventListener('click', exportCurrent);

  const form = q<HTMLFormElement>('[data-edit-form]');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    saveCurrent();
  });
  // 编辑器里 Ctrl / Cmd + S 快速保存
  form?.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 's' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      saveCurrent();
    }
  });

  dlg.addEventListener('close', () => showEmpty());
}

/** 显示悬浮按钮并绑定事件（幂等，可在每次页面加载后调用） */
export function enableEditor(): void {
  const fab = q<HTMLButtonElement>('#edit-fab');
  if (!fab) return;
  fab.classList.remove('hidden');
  fab.classList.add('inline-flex');
  if (!fab.dataset.bound) {
    fab.dataset.bound = '1';
    fab.addEventListener('click', () => void openOverlay());
  }
}

/** 退出编辑模式 */
export function disableEditor(): void {
  try {
    sessionStorage.removeItem(UNLOCK_KEY);
  } catch {
    /* 忽略 */
  }
  overlay()?.close();
  const fab = q<HTMLButtonElement>('#edit-fab');
  fab?.classList.add('hidden');
  fab?.classList.remove('inline-flex');
  showToast('已退出编辑模式');
}

/**
 * 编辑模式下增强博客列表页：顶部插入本地草稿横幅与可点击的草稿条目。
 * 由 app.ts 在每次页面加载（含 View Transitions 导航）后调用。
 */
export function enhanceBlogPage(): void {
  const container = q<HTMLElement>('[data-blog-list]');
  if (!container || container.dataset.draftEnhanced) return;

  const drafts = Object.values(loadDrafts()).sort((a, b) => b.date.localeCompare(a.date));
  if (drafts.length === 0) return;
  container.dataset.draftEnhanced = '1';

  const banner = document.createElement('div');
  banner.className = 'mb-4 rounded-lg border border-accent/30 bg-accent/5 px-4 py-3 text-sm';
  banner.innerHTML =
    '<span class="font-medium text-accent">编辑模式已开启</span>' +
    `<span class="text-muted"> · 本地草稿 ${drafts.length} 篇（仅保存在此浏览器，点击草稿可直接编辑）</span>`;
  container.prepend(banner);

  const draftRows: HTMLElement[] = [];
  for (const draft of drafts) {
    const row = document.createElement('div');
    row.className = 'reveal in-view cursor-pointer py-6';
    row.setAttribute('role', 'button');
    row.innerHTML =
      `<div class="flex items-center gap-3 text-xs text-muted">` +
      `<time class="font-mono tabular-nums">${escapeHtml(draft.date)}</time>` +
      badge('本地草稿 · 未发布', true) +
      `</div>` +
      `<h3 class="mt-2 text-lg font-semibold tracking-tight">${escapeHtml(draft.title) || '(无标题)'}</h3>` +
      `<p class="mt-1.5 line-clamp-2 text-sm text-muted">${escapeHtml(draft.description)}</p>`;
    row.addEventListener('click', () => {
      void openOverlay().then(() => editPost(draft.slug));
    });
    draftRows.push(row);
  }
  // 先插草稿行、最后插横幅（prepend 顺序），保证横幅在最上方
  for (const row of draftRows) container.prepend(row);
  container.prepend(banner);
}
