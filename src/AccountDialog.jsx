import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import DistributorPicker from './DistributorPicker.jsx';
import { distributorSelection, selectedDistributor } from './distributors.js';
import { defaultInstallation } from './ledger.js';
import { closeDialog, openDialog } from './dialogMotion.js';
import { classifyError } from './errors.js';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from './Toast.jsx';

function displayName(user) {
 for (const candidate of [user?.user_metadata?.display_name, user?.user_metadata?.full_name, user?.user_metadata?.name]) {
  if (typeof candidate === 'string' && candidate.trim()) return candidate.trim().slice(0, 80);
 }
 return '';
}

function initials(name) {
 return name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] || '').join('').toUpperCase() || 'EBT';
}

function CloseIcon() {
 return (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
   <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
 );
}

function SaveButton({ busy, disabled, ariaLabel }) {
 return (
  <button
   type="submit"
   className="account-save-btn"
   disabled={disabled || busy}
   aria-busy={busy || undefined}
   aria-label={ariaLabel}
  >
   {busy ? (
    <>
     <span className="btn-spinner" aria-hidden="true" />
     Saving…
    </>
   ) : (
    'Save'
   )}
  </button>
 );
}

export default function AccountDialog({ session, cloud, authMessage, onClose, settings, onSavePreferences, origin, onDirtyChange }) {
 const dialog = useRef(null);
 const toast = useToast();
 const initialName = displayName(session.user);
 const initialDistributor = settings.distributor || 'PuVVNL';
 const initialCapacity = String(settings.solarCapacity ?? defaultInstallation.solarCapacity);
 const initialLocation = settings.location ?? defaultInstallation.location;

 const [name, setName] = useState(initialName);
 const [utility, setUtility] = useState(() => distributorSelection(initialDistributor));
 const [capacity, setCapacity] = useState(initialCapacity);
 const [location, setLocation] = useState(initialLocation);
 const [passwordOpen, setPasswordOpen] = useState(false);
 const [password, setPassword] = useState('');
 const [confirmPassword, setConfirmPassword] = useState('');
 const [show, setShow] = useState(false);
 const [savedBaseline, setSavedBaseline] = useState({
  name: initialName,
  distributor: initialDistributor,
  capacity: initialCapacity,
  location: initialLocation
 });

 const [preferenceSection, setPreferenceSection] = useState('');
 const [busy, setBusy] = useState('');
 const [msg, setMsg] = useState('');
 const [error, setError] = useState(false);
 const [lastRetry, setLastRetry] = useState(null);
 const [confirmDiscard, setConfirmDiscard] = useState(false);

 const isDirty =
  name.trim() !== savedBaseline.name.trim() ||
  selectedDistributor(utility) !== savedBaseline.distributor ||
  String(capacity).trim() !== savedBaseline.capacity.trim() ||
  location.trim() !== savedBaseline.location.trim() ||
  password.length > 0 ||
  confirmPassword.length > 0;

 useEffect(() => {
  onDirtyChange?.(isDirty);
  return () => onDirtyChange?.(false);
 }, [isDirty, onDirtyChange]);

 useEffect(() => {
  if (!isDirty) return;
  const onBeforeUnload = e => {
   e.preventDefault();
   e.returnValue = '';
  };
  window.addEventListener('beforeunload', onBeforeUnload);
  return () => window.removeEventListener('beforeunload', onBeforeUnload);
 }, [isDirty]);

 useLayoutEffect(() => {
  const el = dialog.current;
  if (el && !el.open) openDialog(el, origin);
  return () => { if (el?.open) el.close(); };
 }, []);

 function forceClose() {
  setConfirmDiscard(false);
  onDirtyChange?.(false);
  closeDialog(dialog.current, origin);
 }

 function requestClose() {
  if (busy) return;
  if (isDirty) {
   setConfirmDiscard(true);
   return;
  }
  closeDialog(dialog.current, origin);
 }

 function handleClose() {
  if (origin?.element?.isConnected) origin.element.focus({ preventScroll: true });
  onClose();
 }

 async function savePreferences(kind, values) {
  if (busy) return false;
  setPreferenceSection(kind);
  setBusy(kind);
  setMsg('');
  setError(false);
  setLastRetry(null);
  try {
   if (!await onSavePreferences(values)) {
    throw Error('Unable to save your changes. Please check your connection and try again.');
   }
   if (kind === 'distributor') {
    setSavedBaseline(prev => ({ ...prev, distributor: values.distributor }));
    setMsg('Distribution utility updated. Review your tariff rates in Preferences.');
    toast.success('Distributor updated.');
   } else if (kind === 'installation') {
    setSavedBaseline(prev => ({ ...prev, capacity: String(values.solarCapacity), location: values.location }));
    setMsg('Solar installation details saved.');
    toast.success('Installation details saved.');
   } else {
    setMsg('Animation preference saved.');
    toast.success('Preferences saved.');
   }
   return true;
  } catch (e) {
   const classified = classifyError(e);
   setError(true);
   setMsg(classified.message);
   if (classified.retryable) setLastRetry(() => () => savePreferences(kind, values));
   return false;
  } finally {
   setBusy('');
  }
 }

 async function saveDistributor(e) {
  e.preventDefault();
  const value = selectedDistributor(utility);
  if (!value || value.length > 120) return;
  if (await savePreferences('distributor', { distributor: value })) {
   setUtility(distributorSelection(value));
  }
 }

 async function saveInstallation(e) {
  e.preventDefault();
  await savePreferences('installation', { solarCapacity: Number(capacity), location: location.trim() });
 }

 async function performSaveName(value) {
  if (busy) return;
  setPreferenceSection('');
  setError(false);
  setMsg('');
  setLastRetry(null);
  if (!value || value.length > 80) {
   setError(true);
   setMsg('Enter a display name of 1–80 characters.');
   return;
  }
  setBusy('name');
  try {
   const { error: updateErr } = await cloud.auth.updateUser({ data: { display_name: value } });
   if (updateErr) throw updateErr;
   setName(value);
   setSavedBaseline(prev => ({ ...prev, name: value }));
   setMsg('Display name saved successfully.');
   toast.success('Profile updated.');
  } catch (err) {
   const classified = classifyError(err);
   setError(true);
   setMsg(classified.kind === 'validation' ? authMessage(err) : classified.message);
   if (classified.retryable) setLastRetry(() => () => performSaveName(value));
  } finally {
   setBusy('');
  }
 }

 async function saveName(e) {
  e.preventDefault();
  await performSaveName(name.trim());
 }

 function cancelPassword() {
  setPasswordOpen(false);
  setPassword('');
  setConfirmPassword('');
  setShow(false);
  setMsg('');
  setError(false);
  setLastRetry(null);
 }

 async function savePassword(e) {
  e.preventDefault();
  if (busy) return;
  setPreferenceSection('');
  setError(false);
  setMsg('');
  setLastRetry(null);
  if (password !== confirmPassword || password.length < 8 || new TextEncoder().encode(password).length > 72) {
   setError(true);
   setMsg('Passwords must match and contain 8 or more characters, up to 72 UTF-8 bytes.');
   return;
  }
  setBusy('password');
  try {
   const { error: updateErr } = await cloud.auth.updateUser({ password });
   if (updateErr) throw updateErr;
   setPassword('');
   setConfirmPassword('');
   setShow(false);
   setPasswordOpen(false);
   setMsg('Password saved. You can sign in using your email and password.');
   toast.success('Password changed successfully.');
  } catch (err) {
   const classified = classifyError(err);
   setError(true);
   setMsg(classified.kind === 'validation' ? authMessage(err) : classified.message);
  } finally {
   setBusy('');
  }
 }

 return (
  <>
   <dialog
    ref={dialog}
    className="account-dialog"
    aria-labelledby="account-title"
    onClose={handleClose}
    onCancel={e => { e.preventDefault(); requestClose(); }}
    onClick={e => { if (e.target === e.currentTarget) requestClose(); }}
   >
    <div className="account-dialog-head">
     <div>
      <div className="eyebrow">PERSONAL WORKSPACE</div>
      <h2 id="account-title">Account settings</h2>
     </div>
     <button type="button" className="account-close" aria-label="Close account settings" onClick={requestClose} disabled={!!busy}>
      <CloseIcon />
     </button>
    </div>
    <div className="account-identity">
     <div className="avatar">{initials(displayName(session.user) || 'Personal workspace')}</div>
     <div>
      <b>{displayName(session.user) || 'Personal workspace'}</b>
      <small>{session.user.email}</small>
     </div>
    </div>

    <section className="account-section">
     <h3>Profile</h3>
     <p className="muted">Choose the name shown in your sidebar. Your login email stays the same.</p>
     <form onSubmit={saveName}>
      <label>
       Display name
       <input autoComplete="name" maxLength={80} required value={name} onChange={e => setName(e.target.value)} placeholder="Enter your name" disabled={!!busy} />
      </label>
      <SaveButton busy={busy === 'name'} disabled={!!busy || !name.trim()} ariaLabel="Save display name" />
     </form>
    </section>

    <section className="account-section">
     <h3>Distribution utility</h3>
     <p className="muted">Changing your distributor keeps recorded bills and configured rates unchanged. Review your new utility’s tariff rates in Preferences.</p>
     <form onSubmit={saveDistributor}>
      <DistributorPicker selection={utility} onChange={setUtility} disabled={!!busy} />
      <SaveButton busy={busy === 'distributor'} disabled={!!busy || !selectedDistributor(utility)} ariaLabel="Save distributor" />
     </form>
     {preferenceSection === 'distributor' && msg && (
      <p className={'auth-message ' + (error ? 'auth-error' : 'auth-success')} role={error ? 'alert' : 'status'}>{msg}</p>
     )}
    </section>

    <section className="account-section">
     <h3>Solar installation details</h3>
     <form onSubmit={saveInstallation}>
      <label>
       Solar array capacity (kW)
       <input type="number" min="0.01" step="any" required value={capacity} onChange={e => setCapacity(e.target.value)} disabled={!!busy} />
      </label>
      <label>
       Location
       <input required maxLength={120} value={location} onChange={e => setLocation(e.target.value)} disabled={!!busy} />
      </label>
      <SaveButton busy={busy === 'installation'} disabled={!!busy || !location.trim()} ariaLabel="Save solar installation details" />
     </form>
     {preferenceSection === 'installation' && msg && (
      <p className={'auth-message ' + (error ? 'auth-error' : 'auth-success')} role={error ? 'alert' : 'status'}>{msg}</p>
     )}
    </section>

    <section className="account-section motion-setting">
     <h3>Appearance &amp; Motion</h3>
     <label>
      <input type="checkbox" role="switch" disabled={!!busy} checked={settings.animations !== false} onChange={e => savePreferences('motion', { animations: e.target.checked })} />
      Enable animations
     </label>
     <small className="muted">Your device’s reduced-motion setting takes priority.</small>
     {preferenceSection === 'motion' && (
      <p role={error ? 'alert' : 'status'} className={error ? 'auth-error' : 'auth-success'}>{busy === 'motion' ? 'Saving…' : msg}</p>
     )}
    </section>

    <section className="account-section">
     {!passwordOpen ? (
      <button type="button" disabled={!!busy} aria-expanded={false} onClick={() => { setPasswordOpen(true); setMsg(''); setError(false); setPreferenceSection(''); setLastRetry(null); }}>
       Change Password
      </button>
     ) : (
      <>
       <h3>Set / change password</h3>
       <p className="muted">Use at least 8 characters. Google and email-link users can also set a password here.</p>
       <form onSubmit={savePassword}>
        <label>
         New password
         <div className="password-wrap">
          <input type={show ? 'text' : 'password'} autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} disabled={!!busy} />
          <button type="button" className="password-toggle" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(v => !v)}>{show ? 'Hide' : 'Show'}</button>
         </div>
        </label>
        <label>
         Confirm password
         <input type={show ? 'text' : 'password'} autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} disabled={!!busy} />
        </label>
        <SaveButton busy={busy === 'password'} disabled={!!busy} ariaLabel="Save password" />
        <button type="button" className="outline" disabled={!!busy} onClick={cancelPassword}>Cancel</button>
       </form>
      </>
     )}
    </section>

    {!preferenceSection && msg && (
     <p className={'auth-message ' + (error ? 'auth-error' : 'auth-success')} role={error ? 'alert' : 'status'}>{msg}</p>
    )}
    {error && lastRetry && (
     <div className="retry-banner" style={{ marginTop: 10 }}>
      <span>Request failed. Your entered values are still preserved.</span>
      <div className="retry-banner-actions">
       <button type="button" onClick={() => lastRetry()} disabled={!!busy}>Retry</button>
       <button type="button" className="outline" onClick={() => { setError(false); setMsg(''); setLastRetry(null); }} disabled={!!busy}>Cancel</button>
      </div>
     </div>
    )}

    <div className="account-dialog-footer">
     <button type="button" className="outline" onClick={requestClose} disabled={!!busy}>Done</button>
    </div>
   </dialog>
   {confirmDiscard && (
    <ConfirmDialog
     title="Discard changes?"
     message="You have unsaved changes. Leaving now will discard them."
     confirmLabel="Discard changes"
     cancelLabel="Keep editing"
     confirmTone="danger"
     onCancel={() => setConfirmDiscard(false)}
     onConfirm={forceClose}
    />
   )}
  </>
 );
}
