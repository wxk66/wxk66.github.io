/** 全站脚本共享的小工具 */

/** HTML 转义（用于拼插用户输入的内容） */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!
  );
}

/** 底部居中的轻提示，2 秒左右自动消失 */
export function showToast(message: string): void {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);
  window.setTimeout(() => {
    el.style.transition = 'opacity 300ms ease-out';
    el.style.opacity = '0';
  }, 1800);
  window.setTimeout(() => el.remove(), 2200);
}

/** 触发浏览器下载一个文本文件 */
export function downloadText(filename: string, content: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
