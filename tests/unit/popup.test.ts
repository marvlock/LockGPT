// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let send: ReturnType<typeof vi.fn>;
let phase: string;
async function open() {
  await act(async () => { await import('../../src/popup/main'); });
}
const field = (label: string) => {
  const element = [...document.querySelectorAll('label')].find(node => node.textContent === label)!;
  return document.getElementById(element.htmlFor) as HTMLInputElement;
};
const type = (label: string, value: string) => act(async () => {
  const input = field(label);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
const click = (text: string) => act(async () => { [...document.querySelectorAll('button')].find(node => node.textContent === text)!.click(); });
const alerts = () => [...document.querySelectorAll('[role="alert"]')].map(node => node.textContent);
const sent = (type: string) => send.mock.calls.map(([message]) => message).filter(message => message.type === type);

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  document.body.innerHTML = '<div id="root"></div>';
  phase = 'UNCONFIGURED';
  send = vi.fn(async (message: { type: string }) => {
    if (message.type === 'UNLOCK' || message.type === 'CHANGE_PIN') return { ok: false, error: 'Incorrect PIN.' };
    if (message.type === 'SET_PIN') phase = 'UNLOCKED';
    return { ok: true, state: { phase, revision: 1 } };
  });
  vi.stubGlobal('chrome', { runtime: { sendMessage: send } });
});
afterEach(() => vi.unstubAllGlobals());

describe('popup PIN errors', () => {
  it('shows one error under the field and clears it as soon as the PIN is edited', async () => {
    await open();
    await type('New PIN', '12345'); await type('Confirm PIN', '12345'); await click('Create PIN');
    expect(alerts()).toEqual(['Use at least 6 digits.']);
    expect(document.body.textContent!.match(/Use at least/g)).toHaveLength(1);
    expect(field('New PIN').getAttribute('aria-invalid')).toBe('true');
    await type('New PIN', '123456');
    expect(alerts()).toEqual([]);
    await click('Create PIN');
    expect(alerts()).toEqual(['PINs do not match.']);
    expect(field('Confirm PIN').getAttribute('aria-invalid')).toBe('true');
    expect(sent('SET_PIN')).toHaveLength(0);
    await type('Confirm PIN', '123456'); await click('Create PIN');
    expect(sent('SET_PIN')).toEqual([{ type: 'SET_PIN', pin: '123456' }]);
  });
  it('accepts only digits in PIN fields', async () => {
    await open();
    await type('New PIN', '12ab 34');
    expect(field('New PIN').value).toBe('1234');
  });
  it('shows a wrong unlock PIN under the field until it is edited', async () => {
    phase = 'LOCKED';
    await open();
    await type('PIN', '000000'); await click('Unlock');
    expect(alerts()).toEqual(['Incorrect PIN.']);
    await type('PIN', '00000');
    expect(alerts()).toEqual([]);
  });
  it('shows a wrong current PIN under that field when changing the PIN', async () => {
    phase = 'UNLOCKED';
    await open();
    await click('Change PIN');
    await type('Current PIN', '000000'); await type('New PIN', '654321'); await type('Confirm new PIN', '654321'); await click('Save new PIN');
    expect(alerts()).toEqual(['Incorrect PIN.']);
    expect(field('Current PIN').getAttribute('aria-invalid')).toBe('true');
  });
});
