// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readGeminiPrompts, startGeminiNavigator } from '@/platforms/gemini/navigator';

function addPrompt(text: string): HTMLElement {
  const turn = document.createElement('user-query');
  turn.innerHTML = '<div class="user-query-container"><user-query-content><div class="query-text"></div></user-query-content></div>';
  turn.querySelector('.query-text')!.textContent = text;
  document.body.append(turn);
  return turn;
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
    const first = addPrompt('First question\nmore detail');
    addPrompt('Second question');
    addPrompt('  ');
    first.scrollIntoView = vi.fn();
    dispose = startGeminiNavigator();
    const sidebar = document.getElementById('luna-toc-gemini')!;
    const dock = document.querySelector<HTMLElement>('.luna-gemini-dock')!;
    expect(readGeminiPrompts()).toHaveLength(2);
    expect(sidebar.classList.contains('luna-gemini-hidden')).toBe(true);
    dock.querySelector('button')!.dispatchEvent(new Event('pointerenter'));
    expect(sidebar.classList.contains('luna-gemini-hidden')).toBe(false);
    const rows = document.querySelectorAll<HTMLButtonElement>('.luna-gemini-item');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toBe('1.First question more detail');
    rows[0].click();
    expect(first.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(rows[0].classList.contains('luna-gemini-item-active')).toBe(true);
    document.querySelector<HTMLButtonElement>('.luna-gemini-pin')!.click();
    expect(window.sessionStorage.getItem('lunatoc:sidebarPinned:v1')).toBe('true');
  });

  it('filters prompts and resets the directory from the title', () => {
    addPrompt('Alpha'); addPrompt('Beta');
    dispose = startGeminiNavigator();
    const toggle = document.querySelector<HTMLButtonElement>('.luna-gemini-search-toggle')!;
    toggle.click();
    const search = document.querySelector<HTMLInputElement>('.luna-gemini-search')!;
    search.value = 'beta';
    search.dispatchEvent(new Event('input'));
    expect(document.querySelectorAll('.luna-gemini-item')).toHaveLength(1);
    expect(document.querySelector('.luna-gemini-item')?.textContent).toContain('Beta');
    document.querySelector<HTMLButtonElement>('.luna-gemini-title')!.click();
    expect(search.value).toBe('');
    expect(document.querySelectorAll('.luna-gemini-item')).toHaveLength(2);
  });

  it('updates changed turns and hides away from chat routes', async () => {
    addPrompt('Original');
    dispose = startGeminiNavigator();
    const second = addPrompt('New');
    await vi.advanceTimersByTimeAsync(150);
    expect(document.querySelectorAll('.luna-gemini-item')).toHaveLength(2);
    second.querySelector('.query-text')!.textContent = 'Edited';
    await vi.advanceTimersByTimeAsync(150);
    expect(document.querySelectorAll('.luna-gemini-item')[1].textContent).toContain('Edited');
    window.history.pushState(null, '', '/settings');
    await vi.advanceTimersByTimeAsync(650);
    expect(document.getElementById('luna-toc-gemini')?.hidden).toBe(true);
    expect(document.querySelector<HTMLElement>('.luna-gemini-dock')?.hidden).toBe(true);
  });
});

