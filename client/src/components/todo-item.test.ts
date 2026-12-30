import { fixture, html } from '@open-wc/testing';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import type { TodoItem } from './todo-item';
import './todo-item';

vi.mock('@woofer-kit/core', () => ({
  platform: { isInApp: vi.fn() },
  BridgeClient: vi.fn().mockImplementation(() => ({ call: vi.fn() })),
}));

const { platform, BridgeClient } = await import('@woofer-kit/core');
const mockBridgeCall = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  mockBridgeCall.mockResolvedValue(undefined);
  (BridgeClient as ReturnType<typeof vi.fn>).mockImplementation(() => ({
    call: mockBridgeCall,
  }));
});

const todo = { id: 1, title: '할일', date: '2026-12-21', priority: 'MEDIUM', done: false };

describe('TodoItem', () => {
  it('WebView 환경에서 완료 체크하면 햅틱이 호출되어야 한다', async () => {
    (platform.isInApp as ReturnType<typeof vi.fn>).mockReturnValue(true);
    const el = await fixture<TodoItem>(
      html`<todo-item .todo=${todo}></todo-item>`,
    );
    await el.updateComplete;

    const checkbox = el.shadowRoot!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    checkbox.click();
    await el.updateComplete;

    // 햅틱은 동적 import 뒤에 호출되므로 다음 틱까지 기다려요
    await vi.waitFor(() => expect(mockBridgeCall).toHaveBeenCalledWith('haptic', 'light'));
  });

  it('브라우저 환경에서 완료 체크하면 햅틱이 호출되지 않아야 한다', async () => {
    (platform.isInApp as ReturnType<typeof vi.fn>).mockReturnValue(false);
    const el = await fixture<TodoItem>(
      html`<todo-item .todo=${todo}></todo-item>`,
    );
    await el.updateComplete;

    const checkbox = el.shadowRoot!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    checkbox.click();
    await el.updateComplete;

    expect(mockBridgeCall).not.toHaveBeenCalled();
  });
});
