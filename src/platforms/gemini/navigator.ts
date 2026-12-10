/** Gemini prompt navigation in LunaTOC's right-edge sidebar. */
const PROMPT_SELECTOR = 'user-query-content .query-text';
const PIN_KEY = 'lunatoc:sidebarPinned:v1';
interface Prompt { element: HTMLElement; text: string }

export function readGeminiPrompts(root: ParentNode = document): Prompt[] {
  const seen = new Set<HTMLElement>();
  const prompts: Prompt[] = [];
  for (const node of root.querySelectorAll<HTMLElement>(PROMPT_SELECTOR)) {
    const element = node.closest<HTMLElement>('user-query');
    const text = node.textContent?.trim() ?? '';
    if (!element || seen.has(element) || !text) continue;
    seen.add(element);
    prompts.push({ element, text });
  }
  return prompts;
}

export function startGeminiNavigator(doc: Document = document, win: Window = window): () => void {
  if (!doc.body || doc.getElementById('luna-toc-sidebar')) return () => {};
  const sidebar = doc.createElement('aside');
  sidebar.id = 'luna-toc-sidebar';
  sidebar.className = 'luna-toc-navigator-hidden luna-toc-navigator-ready';
  sidebar.style.setProperty('--navigator-width', '300px');
  sidebar.style.setProperty('--navigator-min-width', '240px');
  sidebar.style.setProperty('--navigator-max-width', '520px');
  sidebar.setAttribute('aria-label', 'LunaTOC Gemini 目录');
  const dock = doc.createElement('div');
  dock.id = 'luna-toc-floating-dock';
  const reveal = doc.createElement('button');
  reveal.type = 'button';
  reveal.id = 'luna-toc-toggle-btn';
  reveal.className = 'luna-toc-sidebar-hidden';
  reveal.setAttribute('aria-label', '展开目录');
  dock.append(reveal);
  const topbar = doc.createElement('div');
  topbar.className = 'navigator-topbar';
  const header = doc.createElement('div');
  header.className = 'navigator-header';
  const pin = doc.createElement('button');
  pin.type = 'button';
  pin.id = 'luna-toc-sidebar-pin-btn';
  pin.className = 'navigator-icon-btn navigator-header-icon-btn luna-toc-sidebar-pin-btn';
  pin.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 17v5M7 3h10l-1 8 4 4v2H4v-2l4-4-1-8Z"/></svg>';
  const title = doc.createElement('button');
  title.type = 'button';
  title.id = 'navigator-title';
  title.setAttribute('aria-label', '重置目录视图');
  const searchToggle = doc.createElement('button');
  searchToggle.type = 'button';
  searchToggle.id = 'search-toggle-btn';
  searchToggle.className = 'navigator-icon-btn navigator-header-icon-btn';
  searchToggle.setAttribute('aria-label', '显示或隐藏搜索框');
  searchToggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-5.35-5.35"/></svg>';
  header.append(pin, title, searchToggle);
  const search = doc.createElement('input');
  search.type = 'search';
  search.id = 'navigator-search';
  search.placeholder = '搜索提示词...';
  topbar.append(header, search);
  const list = doc.createElement('div');
  list.id = 'navigator-list';
  const hint = doc.createElement('div');
  hint.className = 'navigator-hint';
  hint.style.cssText = 'padding:12px;text-align:center;color:var(--ct-text-muted)';
  sidebar.append(topbar, list, hint);
  doc.body.append(sidebar, dock);
  const resizer = doc.createElement('div');
  resizer.id = 'navigator-resizer';
  sidebar.prepend(resizer);
  resizer.addEventListener('mousedown', (event) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = sidebar.getBoundingClientRect().width;
    const move = (next: MouseEvent): void => {
      sidebar.style.setProperty('--navigator-width', `${Math.min(520, Math.max(240, startWidth + startX - next.clientX))}px`);
    };
    const stop = (): void => {
      doc.removeEventListener('mousemove', move);
      doc.removeEventListener('mouseup', stop);
    };
    doc.addEventListener('mousemove', move);
    doc.addEventListener('mouseup', stop);
  });

  let path = '';
  let prompts: Prompt[] = [];
  let active: HTMLElement | null = null;
  let pinned = false;
  let hidden = true;
  let refreshTimer: number | undefined;
  let hideTimer: number | undefined;
  let activeFrame: number | undefined;
  const normalize = (text: string): string => text.replace(/\s+/g, ' ').trim();

  function setHidden(next: boolean): void {
    hidden = next;
    sidebar.classList.toggle('luna-toc-navigator-hidden', next);
    sidebar.setAttribute('aria-hidden', String(next));
    sidebar.inert = next;
    dock.classList.toggle('luna-toc-floating-dock-hidden', !next);
    dock.inert = !next;
    reveal.setAttribute('aria-expanded', String(!next));
    reveal.classList.toggle('luna-toc-sidebar-hidden', next);
    reveal.classList.toggle('luna-toc-sidebar-visible', !next);
    if (!next) updateActive();
  }
  function clearHide(): void {
    if (hideTimer !== undefined) win.clearTimeout(hideTimer);
    hideTimer = undefined;
  }
  function open(): void { if (!sidebar.hidden) { clearHide(); setHidden(false); } }
  function scheduleHide(): void {
    if (pinned) return;
    clearHide();
    hideTimer = win.setTimeout(() => {
      if (!sidebar.matches(':hover') && !dock.matches(':hover') && !sidebar.contains(doc.activeElement)) setHidden(true);
    }, 60);
  }
  function setPinned(next: boolean): void {
    pinned = next;
    pin.classList.toggle('luna-toc-sidebar-pin-active', next);
    pin.setAttribute('aria-pressed', String(next));
    pin.setAttribute('aria-label', next ? '启用侧边栏自动隐藏' : '固定侧边栏');
    clearHide();
    setHidden(!next && !sidebar.matches(':hover') && !dock.matches(':hover'));
    try { win.sessionStorage.setItem(PIN_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  }
  function updateActive(): void {
    if (hidden || sidebar.hidden) return;
    const threshold = win.innerHeight * 0.35;
    let index = 0;
    prompts.forEach((prompt, i) => {
      if (prompt.element.getBoundingClientRect().top <= threshold) index = i;
    });
    const next = list.querySelector<HTMLElement>(`[data-prompt-index="${index}"]`);
    if (next === active) return;
    active?.classList.remove('navigator-item-active');
    active = next;
    active?.classList.add('navigator-item-active');
  }
  function scheduleActive(): void {
    if (activeFrame !== undefined) return;
    activeFrame = win.requestAnimationFrame(() => { activeFrame = undefined; updateActive(); });
  }
  function render(): void {
    const query = normalize(search.value).toLowerCase();
    list.replaceChildren();
    prompts.forEach((prompt, index) => {
      if (query && !normalize(prompt.text).toLowerCase().includes(query)) return;
      const item = doc.createElement('div');
      item.className = 'navigator-item';
      item.tabIndex = 0;
      item.setAttribute('role', 'button');
      item.dataset.promptIndex = String(index);
      item.title = prompt.text;
      item.setAttribute('aria-label', `跳转到第 ${index + 1} 条提问：${normalize(prompt.text)}`);
      const main = doc.createElement('span');
      main.className = 'navigator-item-main';
      const number = doc.createElement('span');
      number.className = 'navigator-item-index';
      number.textContent = `${index + 1}.`;
      const label = doc.createElement('span');
      label.className = 'navigator-item-text';
      label.textContent = normalize(prompt.text);
      main.append(number, label);
      item.append(main);
      const jump = (): void => {
        if (!prompt.element.isConnected) return;
        prompt.element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        active?.classList.remove('navigator-item-active');
        active = item;
        item.classList.add('navigator-item-active');
      };
      item.addEventListener('click', jump);
      item.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        jump();
      });
      list.append(item);
    });
    hint.hidden = list.childElementCount > 0;
    hint.textContent = query ? '没有匹配的提示词。' : '等待提示词...';
    searchToggle.disabled = prompts.length === 0;
    if (searchToggle.disabled) { search.value = ''; search.style.display = 'none'; }
    active = null;
    updateActive();
  }
  function refresh(): void {
    refreshTimer = undefined;
    const nextPath = win.location.pathname;
    const routeChanged = path !== nextPath;
    if (routeChanged) {
      path = nextPath;
      prompts = [];
      search.value = '';
      search.style.display = 'none';
      title.textContent = doc.title.replace(/\s*[-–]\s*(Google )?Gemini$/i, '').trim() || 'Gemini';
      title.title = title.textContent;
    }
    const chat = nextPath === '/app' || nextPath.startsWith('/app/');
    sidebar.hidden = !chat;
    dock.hidden = !chat;
    if (!chat) return;
    const next = readGeminiPrompts(doc);
    if (!routeChanged && next.length === prompts.length &&
      next.every((prompt, i) => prompt.element === prompts[i].element && prompt.text === prompts[i].text)) return;
    prompts = next;
    render();
  }
  function scheduleRefresh(): void {
    if (refreshTimer !== undefined) win.clearTimeout(refreshTimer);
    refreshTimer = win.setTimeout(refresh, 120);
  }
  reveal.addEventListener('pointerenter', open);
  reveal.addEventListener('focus', open);
  reveal.addEventListener('click', open);
  dock.addEventListener('pointerleave', scheduleHide);
  sidebar.addEventListener('pointerenter', clearHide);
  sidebar.addEventListener('pointerleave', scheduleHide);
  sidebar.addEventListener('focusout', scheduleHide);
  pin.addEventListener('click', () => setPinned(!pinned));
  searchToggle.addEventListener('click', () => {
    const opening = search.style.display !== 'block';
    search.style.display = opening ? 'block' : 'none';
    if (opening) search.focus(); else { search.value = ''; render(); }
  });
  search.addEventListener('input', render);
  title.addEventListener('click', () => {
    search.value = '';
    render();
    list.scrollTop = 0;
  });
  const onScroll = (): void => scheduleActive();
  doc.addEventListener('scroll', onScroll, true);
  win.addEventListener('resize', onScroll);
  const observer = new MutationObserver((mutations) => {
    if (win.location.pathname !== path) { scheduleRefresh(); return; }
    for (const mutation of mutations) {
      if (sidebar.contains(mutation.target) || dock.contains(mutation.target)) continue;
      if ((mutation.type === 'characterData' && !!mutation.target.parentElement?.closest('user-query-content')) ||
          (mutation.target instanceof Element && !!mutation.target.closest('user-query')) ||
          [...mutation.addedNodes, ...mutation.removedNodes].some((node) => node instanceof Element &&
            (node.matches('user-query, user-query-content') || !!node.querySelector('user-query, user-query-content')))) {
        scheduleRefresh(); return;
      }
    }
  });
  observer.observe(doc.body, { childList: true, characterData: true, subtree: true });
  win.addEventListener('popstate', scheduleRefresh);
  const routeTimer = win.setInterval(() => { if (win.location.pathname !== path) scheduleRefresh(); }, 500);
  try { pinned = JSON.parse(win.sessionStorage.getItem(PIN_KEY) ?? 'false') === true; } catch { pinned = false; }
  pin.classList.toggle('luna-toc-sidebar-pin-active', pinned);
  pin.setAttribute('aria-pressed', String(pinned));
  pin.setAttribute('aria-label', pinned ? '启用侧边栏自动隐藏' : '固定侧边栏');
  setHidden(!pinned);
  refresh();
  return () => {
    observer.disconnect();
    win.removeEventListener('popstate', scheduleRefresh);
    win.removeEventListener('resize', onScroll);
    doc.removeEventListener('scroll', onScroll, true);
    win.clearInterval(routeTimer);
    if (refreshTimer !== undefined) win.clearTimeout(refreshTimer);
    if (activeFrame !== undefined) win.cancelAnimationFrame(activeFrame);
    clearHide();
    sidebar.remove(); dock.remove();
  };
}

