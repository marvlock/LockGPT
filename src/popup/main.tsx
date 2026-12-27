import { useEffect, useId, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { Response } from '../shared/messages';
import type { LockState, Provider } from '../shared/types';
import logoUrl from '../assets/lockgpt-logo.svg';
import './popup.css';

const request = (message: object) => chrome.runtime.sendMessage(message) as Promise<Response>;
type ReviewChat = { id: string; title?: string; cleanupStatus: string; cleanupError?: string };
type PinField = 'current' | 'pin' | 'confirm';
type PinError = { field: PinField; message: string };
function newPinError(pin: string, confirm: string): PinError | undefined {
  if (pin.length < 6) return { field: 'pin', message: 'Use at least 6 digits.' };
  if (pin !== confirm) return { field: 'confirm', message: 'PINs do not match.' };
}
// The error replaces the hint directly under the field it belongs to.
function PinInput({ label, value, onChange, field, error, hint, autoFocus }: { label: string; value: string; onChange: (value: string) => void; field: PinField; error?: PinError; hint?: string; autoFocus?: boolean }) {
  const id = useId();
  const message = error?.field === field ? error.message : undefined;
  return <div className="field"><label htmlFor={id}>{label}</label>
    <input id={id} autoFocus={autoFocus} inputMode="numeric" type="password" value={value} aria-invalid={Boolean(message)} aria-describedby={message || hint ? `${id}-note` : undefined} onChange={e => onChange(e.target.value.replace(/\D/g, ''))} />
    {message ? <small id={`${id}-note`} role="alert" className="field-error">{message}</small> : hint && <small id={`${id}-note`}>{hint}</small>}</div>;
}
function ChangePin() {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(false); const [error, setError] = useState<PinError>();
  const [current, setCurrent] = useState(''); const [next, setNext] = useState(''); const [confirm, setConfirm] = useState('');
  function toggle(value: boolean) { setOpen(value); setSaved(false); setError(undefined); setCurrent(''); setNext(''); setConfirm(''); }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const invalid = newPinError(next, confirm);
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    try {
      const result = await request({ type: 'CHANGE_PIN', currentPin: current, pin: next });
      if (!result.ok) return setError({ field: 'current', message: result.error });
      toggle(false); setSaved(true);
    } catch { setError({ field: 'current', message: 'Unable to change the PIN. Try again.' }); }
    finally { setBusy(false); }
  }
  if (!open) return <><button className="secondary" onClick={() => toggle(true)}>Change PIN</button>{saved && <small role="status">PIN changed.</small>}</>;
  return <form className="review" onSubmit={save}><h2>Change PIN</h2>
    <PinInput label="Current PIN" field="current" autoFocus value={current} error={error} onChange={value => { setCurrent(value); setError(undefined); }} />
    <PinInput label="New PIN" field="pin" hint="Use at least 6 digits." value={next} error={error} onChange={value => { setNext(value); setError(undefined); }} />
    <PinInput label="Confirm new PIN" field="confirm" value={confirm} error={error} onChange={value => { setConfirm(value); setError(undefined); }} />
    <button type="submit" disabled={busy || !current || !next || !confirm}>{busy ? 'Saving…' : 'Save new PIN'}</button>
    <button type="button" className="secondary" disabled={busy} onClick={() => toggle(false)}>Cancel</button></form>;
}
function App() {
  const [pinError, setPinError] = useState<PinError>();
  const [reviewBusy, setReviewBusy] = useState(false);
  const [state, setState] = useState<LockState>(); const [provider, setProvider] = useState<Provider>(); const [pin, setPin] = useState(''); const [confirm, setConfirm] = useState(''); const [error, setError] = useState(''); const [chats, setChats] = useState<ReviewChat[]>([]); const [selected, setSelected] = useState<string[]>([]);
  const refresh = () => request({ type: 'GET_STATE' }).then(result => result.ok && setState(result.state));
  const loadChats = () => request({ type: 'GET_GUEST_CHATS' }).then(result => { if (result.ok) { const next = ((result.chats ?? []) as ReviewChat[]).filter(chat => chat.cleanupStatus !== 'deleted' && chat.cleanupStatus !== 'kept'); setChats(next); setSelected(next.map(chat => chat.id)); } });
  useEffect(() => { refresh(); request({ type: 'GET_ACTIVE_PROVIDER' }).then(result => result.ok && setProvider(result.provider)); }, []);
  async function submit(action: 'SET_PIN' | 'UNLOCK') { const invalid = action === 'SET_PIN' ? newPinError(pin, confirm) : undefined; setPinError(invalid); if (invalid) return; const result = await request({ type: action, pin }); if (!result.ok) return setPinError({ field: 'pin', message: result.error }); setPin(''); setConfirm(''); setState(result.state); if (action === 'UNLOCK') loadChats(); }
  async function lock() { const result = await request({ type: 'LOCK' }); if (!result.ok) setError(result.error); else setState(result.state); }
  async function review(action: 'KEEP_GUEST_CHATS' | 'DELETE_GUEST_CHATS') {
    if (reviewBusy) return;
    setReviewBusy(true); setError('');
    try {
      const result = await request({ type: action, ids: selected });
      if (!result.ok) setError(result.error);
      if (result.state) setState(result.state);
      await loadChats();
    } catch { setError('Cleanup was interrupted. Reopen this popup to check the remaining chats.'); }
    finally { setReviewBusy(false); }
  }
  const editPin = (value: string) => { setPin(value); setPinError(undefined); };
  if (!state) return <main>Loading…</main>;
  const reviewUi = chats.length > 0 && <section className="review"><h2>Guest chats</h2><p>Choose which chats to keep in this account.</p>{chats.map((chat, i) => <label key={chat.id} className="chat-row"><input type="checkbox" checked={selected.includes(chat.id)} disabled={reviewBusy} onChange={e => setSelected(e.target.checked ? [...selected, chat.id] : selected.filter(id => id !== chat.id))} /><span className="chat-title">{chat.title || `Guest chat ${i + 1}`}</span><small title={chat.cleanupError}>{chat.cleanupStatus === 'unknown' ? 'Check on site' : chat.cleanupStatus}</small></label>)}<button className="secondary" disabled={reviewBusy || !selected.length} onClick={() => review('KEEP_GUEST_CHATS')}>Keep selected</button><button className="danger" disabled={reviewBusy || !selected.length} onClick={() => review('DELETE_GUEST_CHATS')}>{reviewBusy ? 'Working…' : 'Delete selected'}</button></section>;
  const providerName = provider === 'claude' ? 'Claude' : provider === 'chatgpt' ? 'ChatGPT' : 'ChatGPT & Claude';
  return <main><header><span className="brand-mark"><img src={logoUrl} alt="" /></span><div><h1>LockGPT</h1><p className="eyebrow">Guest access for {providerName}</p></div></header>
    {state.phase === 'UNCONFIGURED' ? <><h2>Set up guest access</h2><p>Create a PIN to keep your {providerName} chats private when someone borrows your browser.</p><form onSubmit={e => { e.preventDefault(); void submit('SET_PIN'); }}><PinInput label="New PIN" field="pin" hint="Use at least 6 digits." value={pin} error={pinError} onChange={editPin} /><PinInput label="Confirm PIN" field="confirm" value={confirm} error={pinError} onChange={value => { setConfirm(value); setPinError(undefined); }} /><button type="submit">Create PIN</button></form></> : (state.phase === 'LOCKED' || state.phase === 'LOCKING') ? <><h2>Guest session is on</h2><p>Your {providerName} chats are hidden. Enter your PIN to return to your account.</p><form onSubmit={e => { e.preventDefault(); void submit('UNLOCK'); }}><PinInput label="PIN" field="pin" autoFocus value={pin} error={pinError} onChange={editPin} /><button type="submit">Unlock</button></form></> : <><h2>Share a fresh chat</h2><p>Hide your existing {providerName} conversations while a guest uses your browser.</p><button onClick={lock}>Lock &amp; start guest session</button>{state.lastGuestSessionId && <><button className="secondary" onClick={loadChats}>Review last guest session</button>{reviewUi}</>}<ChangePin /></>}
    {error && <p role="alert" className="error">{error}</p>}</main>;
}
createRoot(document.getElementById('root')!).render(<App />);
