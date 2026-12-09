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

async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(150);
}

describe('Gemini prompt directory', () => {
  let dispose: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.replaceChildren();
    window.history.replaceState(null, '', '/app/first');
    dispose = () => {};
  });

  afterEach(() => {
    dispose();
    vi.useRealTimers();
  });

  it('recognizes only nonempty user turns and jumps to their actual DOM nodes', () => {
    const first = addPrompt('First question\nmore detail');
    addPrompt('Second question');
    addPrompt('  ');
    const scroll = vi.fn();
    first.scrollIntoView = scroll;
    dispose = startGeminiNavigator();

    expect(readGeminiPrompts()).toHaveLength(2);
    const buttons = document.querySelectorAll<HTMLButtonElement>('.luna-gemini-list button');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].textContent).toBe('1.First question');
    buttons[0].click();
    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(first.querySelector('.user-query-container')?.classList.contains('luna-gemini-highlight')).toBe(true);
  });

  it('refreshes after prompts are added, edited, or removed without duplicate entries', async () => {
    const first = addPrompt('Original');
    dispose = startGeminiNavigator();
    expect(document.querySelectorAll('.luna-gemini-list li')).toHaveLength(1);

    const second = addPrompt('New question');
    await settle();
    expect(document.querySelectorAll('.luna-gemini-list li')).toHaveLength(2);
    second.querySelector('.query-text')!.textContent = 'Edited question';
    await settle();
    expect(document.querySelectorAll('.luna-gemini-list li')[1].textContent).toContain('Edited question');
    first.remove();
    await settle();
    expect(document.querySelectorAll('.luna-gemini-list li')).toHaveLength(1);
  });

  it('resets on Gemini route changes and hides outside chat routes', async () => {
    addPrompt('Old chat');
    dispose = startGeminiNavigator();
    window.history.pushState(null, '', '/app/second');
    document.querySelector('user-query')!.remove();
    addPrompt('New chat');
    await settle();
    expect(document.querySelector('.luna-gemini-list')?.textContent).toContain('New chat');
    expect(document.querySelector('.luna-gemini-list')?.textContent).not.toContain('Old chat');

    window.history.pushState(null, '', '/settings');
    await vi.advanceTimersByTimeAsync(650);
    expect((document.getElementById('luna-toc-gemini') as HTMLElement).hidden).toBe(true);
  });
});
