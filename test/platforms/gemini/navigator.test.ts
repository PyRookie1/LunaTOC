// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findGeminiAnswer, readGeminiHeadings, readGeminiPrompts, startGeminiNavigator } from '@/platforms/gemini/navigator';

function addPrompt(text: string): HTMLElement {
  const turn = document.createElement('user-query');
  turn.innerHTML = '<div class="user-query-container"><user-query-content><div class="query-text"></div></user-query-content></div>';
  turn.querySelector('.query-text')!.textContent = text;
  document.body.append(turn);
  return turn;
}

function addAnswer(html: string): HTMLElement {
  const response = document.createElement('model-response');
  response.innerHTML = `<div id="model-response-message-content-test">${html}</div>`;
  document.body.append(response);
  return response;
}

describe('Gemini directory follows LunaTOC interaction', () => {
  let dispose: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.replaceChildren();
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/app/first');
    dispose = () => {};
  });
  afterEach(() => { dispose(); vi.useRealTimers(); });

  it('uses edge reveal, pinning and full prompt rows', () => {
    const first = addPrompt('你说 First question\nmore detail');
    addPrompt('Second question');
    addPrompt('  ');
    first.scrollIntoView = vi.fn();
    dispose = startGeminiNavigator();
    const sidebar = document.getElementById('luna-toc-sidebar')!;
    const dock = document.getElementById('luna-toc-floating-dock')!;
    expect(readGeminiPrompts()).toHaveLength(2);
    expect(readGeminiPrompts()[0].text).toBe('First question\nmore detail');
    expect(sidebar.classList.contains('luna-toc-navigator-hidden')).toBe(true);
    dock.querySelector('button')!.dispatchEvent(new Event('pointerenter'));
    expect(sidebar.classList.contains('luna-toc-navigator-hidden')).toBe(false);
    const rows = document.querySelectorAll<HTMLElement>('.navigator-item');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toBe('1.First question more detail');
    rows[0].click();
    expect(first.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(document.querySelectorAll('.navigator-item')[0].classList.contains('navigator-item-active')).toBe(true);
    document.querySelector<HTMLButtonElement>('#luna-toc-sidebar-pin-btn')!.click();
    expect(window.sessionStorage.getItem('lunatoc:sidebarPinned:v1')).toBe('true');
  });

  it('pairs each answer with its own prompt and exposes up to three heading levels', () => {
    const first = addPrompt('你说 First');
    addAnswer('<h2>Top</h2><h4>Middle</h4><h6>Deep</h6><pre><h1>Code</h1></pre><h3 hidden>Hidden</h3>');
    const second = addPrompt('Second');
    addAnswer('<h1>Other answer</h1>');
    expect(findGeminiAnswer(first)?.id).toBe('model-response-message-content-test');
    expect(readGeminiHeadings(first).map(({ level, text }) => [level, text])).toEqual([
      [1, 'Top'], [2, 'Middle'], [3, 'Deep'],
    ]);
    expect(readGeminiHeadings(second).map(({ text }) => text)).toEqual(['Other answer']);
    const middle = document.querySelectorAll<HTMLElement>('h4')[0];
    middle.scrollIntoView = vi.fn();
    first.scrollIntoView = vi.fn();
    dispose = startGeminiNavigator();
    document.querySelectorAll<HTMLElement>('.navigator-item')[0].click();
    const headings = document.querySelectorAll<HTMLElement>('.navigator-outline-item');
    expect(headings).toHaveLength(3);
    expect([...headings].map((heading) => heading.dataset.level)).toEqual(['1', '2', '3']);
    headings[1].click();
    expect(middle.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    document.querySelectorAll<HTMLElement>('.navigator-item')[0].click();
    expect(document.querySelectorAll('.navigator-outline-item')).toHaveLength(0);
  });

  it('shows headings that arrive after the answer starts streaming', async () => {
    const prompt = addPrompt('Question');
    const response = addAnswer('<p>Starting answer</p>');
    prompt.scrollIntoView = vi.fn();
    dispose = startGeminiNavigator();
    document.querySelector<HTMLElement>('.navigator-item')!.click();
    expect(document.querySelectorAll('.navigator-outline-item')).toHaveLength(0);
    response.querySelector('[id^="model-response-message-content"]')!.innerHTML += '<h2>New section</h2>';
    await vi.advanceTimersByTimeAsync(150);
    expect(document.querySelector('.navigator-outline-item')?.textContent).toBe('New section');
  });

  it('filters prompts and resets the directory from the title', () => {
    addPrompt('Alpha'); addPrompt('Beta');
    dispose = startGeminiNavigator();
    const toggle = document.querySelector<HTMLButtonElement>('#search-toggle-btn')!;
    toggle.click();
    const search = document.querySelector<HTMLInputElement>('#navigator-search')!;
    search.value = 'beta';
    search.dispatchEvent(new Event('input'));
    expect(document.querySelectorAll('.navigator-item')).toHaveLength(1);
    expect(document.querySelector('.navigator-item')?.textContent).toContain('Beta');
    document.querySelector<HTMLButtonElement>('#navigator-title')!.click();
    expect(search.value).toBe('');
    expect(document.querySelectorAll('.navigator-item')).toHaveLength(2);
  });

  it('updates changed turns and hides away from chat routes', async () => {
    addPrompt('Original');
    dispose = startGeminiNavigator();
    const second = addPrompt('New');
    await vi.advanceTimersByTimeAsync(150);
    expect(document.querySelectorAll('.navigator-item')).toHaveLength(2);
    second.querySelector('.query-text')!.textContent = 'Edited';
    await vi.advanceTimersByTimeAsync(150);
    expect(document.querySelectorAll('.navigator-item')[1].textContent).toContain('Edited');
    window.history.pushState(null, '', '/settings');
    await vi.advanceTimersByTimeAsync(650);
    expect(document.getElementById('luna-toc-sidebar')?.hidden).toBe(true);
    expect(document.getElementById('luna-toc-floating-dock')?.hidden).toBe(true);
  });
});

