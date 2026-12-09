/** A focused Gemini TOC based on the user-query DOM used by Gemini Chat Navigator. */
const PROMPT_SELECTOR = 'user-query-content .query-text';
const ROOT_ID = 'luna-toc-gemini';
const REFRESH_DELAY_MS = 120;

interface Prompt {
  element: HTMLElement;
  text: string;
}

function isGeminiChat(pathname: string): boolean {
  return pathname === '/app' || pathname.startsWith('/app/');
}

/** Read only user prompts, retaining the actual turn element as the jump target. */
export function readGeminiPrompts(root: ParentNode = document): Prompt[] {
  const seen = new Set<HTMLElement>();
  const prompts: Prompt[] = [];
  for (const node of root.querySelectorAll<HTMLElement>(PROMPT_SELECTOR)) {
    const turn = node.closest<HTMLElement>('user-query');
    if (!turn || seen.has(turn)) continue;
    const text = node.textContent?.trim() ?? '';
    if (!text) continue;
    seen.add(turn);
    prompts.push({ element: turn, text });
  }
  return prompts;
}

function titleFor(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0].trim();
  return firstLine.length > 50 ? `${firstLine.slice(0, 50)}…` : firstLine;
}

/** Starts the Gemini-only sidebar and returns a disposer for tests or teardown. */
export function startGeminiNavigator(doc: Document = document, win: Window = window): () => void {
  if (!doc.body || doc.getElementById(ROOT_ID)) return () => {};

  const sidebar = doc.createElement('aside');
  sidebar.id = ROOT_ID;
  sidebar.setAttribute('aria-label', 'LunaTOC Gemini 目录');
  const header = doc.createElement('div');
  header.className = 'luna-gemini-header';
  const title = doc.createElement('strong');
  title.textContent = 'LunaTOC';
  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.className = 'luna-gemini-toggle';
  toggle.setAttribute('aria-label', '收起目录');
  toggle.setAttribute('aria-expanded', 'true');
  toggle.textContent = '›';
  header.append(title, toggle);
  const list = doc.createElement('ol');
  list.className = 'luna-gemini-list';
  header.addEventListener('click', (event) => {
    if (event.target !== toggle) return;
    const collapsed = sidebar.classList.toggle('luna-gemini-collapsed');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.setAttribute('aria-label', collapsed ? '展开目录' : '收起目录');
    toggle.textContent = collapsed ? '‹' : '›';
  });
  sidebar.append(header, list);
  doc.body.append(sidebar);

  let currentPath = '';
  let previous: Prompt[] = [];
  let timer: number | undefined;
  let highlightTimer: number | undefined;
  let highlighted: HTMLElement | null = null;

  function refresh(): void {
    timer = undefined;
    const path = win.location.pathname;
    const routeChanged = path !== currentPath;
    if (routeChanged) {
      currentPath = path;
      previous = [];
    }
    sidebar.hidden = !isGeminiChat(path);
    if (sidebar.hidden) return;

    const prompts = readGeminiPrompts(doc);
    if (!routeChanged && prompts.length === previous.length &&
      prompts.every((prompt, i) => prompt.element === previous[i].element && prompt.text === previous[i].text)) {
      return;
    }
    previous = prompts;
    list.replaceChildren();
    for (const [index, prompt] of prompts.entries()) {
      const item = doc.createElement('li');
      const button = doc.createElement('button');
      button.type = 'button';
      button.title = prompt.text;
      button.setAttribute('aria-label', `跳转到第 ${index + 1} 条提问：${titleFor(prompt.text)}`);
      const number = doc.createElement('span');
      number.className = 'luna-gemini-number';
      number.textContent = `${index + 1}.`;
      const label = doc.createElement('span');
      label.className = 'luna-gemini-text';
      label.textContent = titleFor(prompt.text);
      button.append(number, label);
      button.addEventListener('click', () => {
        if (!prompt.element.isConnected) return;
        prompt.element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        highlighted?.classList.remove('luna-gemini-highlight');
        if (highlightTimer !== undefined) win.clearTimeout(highlightTimer);
        highlighted = prompt.element.querySelector<HTMLElement>('.user-query-container') ?? prompt.element;
        highlighted.classList.add('luna-gemini-highlight');
        highlightTimer = win.setTimeout(() => {
          highlighted?.classList.remove('luna-gemini-highlight');
          highlighted = null;
        }, 1500);
      });
      item.append(button);
      list.append(item);
    }
  }

  function scheduleRefresh(): void {
    if (timer !== undefined) win.clearTimeout(timer);
    timer = win.setTimeout(refresh, REFRESH_DELAY_MS);
  }

  const observer = new MutationObserver((mutations) => {
    if (win.location.pathname !== currentPath) {
      scheduleRefresh();
      return;
    }
    for (const mutation of mutations) {
      if (sidebar.contains(mutation.target)) continue;
      if (mutation.type === 'characterData') {
        if (mutation.target.parentElement?.closest('user-query-content')) {
          scheduleRefresh();
          return;
        }
      } else if (mutation.target instanceof Element && mutation.target.closest('user-query')) {
        scheduleRefresh();
        return;
      } else if ([...mutation.addedNodes, ...mutation.removedNodes].some((node) =>
        node instanceof Element && (node.matches('user-query, user-query-content') ||
          Boolean(node.querySelector('user-query, user-query-content')))
      )) {
        scheduleRefresh();
        return;
      }
    }
  });
  observer.observe(doc.body, { childList: true, characterData: true, subtree: true });
  win.addEventListener('popstate', scheduleRefresh);
  const routeTimer = win.setInterval(() => {
    if (win.location.pathname !== currentPath) scheduleRefresh();
  }, 500);
  refresh();

  return () => {
    observer.disconnect();
    win.removeEventListener('popstate', scheduleRefresh);
    win.clearInterval(routeTimer);
    if (timer !== undefined) win.clearTimeout(timer);
    if (highlightTimer !== undefined) win.clearTimeout(highlightTimer);
    highlighted?.classList.remove('luna-gemini-highlight');
    sidebar.remove();
  };
}
