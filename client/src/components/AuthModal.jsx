import { useEffect, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, Sparkles, UserRound } from 'lucide-react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';

export default function AuthModal() {
  const { authModal, closeAuth, openAuth, login, register, DEMO_MODE } = useApp();
  const [mode, setMode] = useState(authModal.mode);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authModal.open) {
      setMode(authModal.mode);
      setError('');
      setForm({ name: '', email: '', password: '' });
    }
  }, [authModal.open, authModal.mode]);

  function changeMode(nextMode) {
    setMode(nextMode);
    setError('');
    openAuth(nextMode);
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (mode === 'register' && form.name.trim().length < 2) return setError('Please enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError('Please enter a valid email address.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    setBusy(true);
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await register(form.name.trim(), form.email, form.password);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  async function useDemoAccount() {
    setBusy(true);
    setError('');
    try { await login('alex@example.com', 'demo1234'); } catch (demoError) { setError(demoError.message); } finally { setBusy(false); }
  }

  return (
    <Modal open={authModal.open} onClose={closeAuth} size="auth" hideHeader className="auth-modal">
      <button className="icon-button modal-close auth-close" onClick={closeAuth} aria-label="Close"><span>×</span></button>
      <aside className="auth-aside">
        <div className="auth-aside-brand"><span className="logo-mark small">G</span><span>gatherly</span></div>
        <div className="auth-aside-content">
          <span className="auth-spark"><Sparkles size={22} /></span>
          <h2>Good times are<br />better together.</h2>
          <p>One account for every event, ticket and unforgettable experience.</p>
          <ul>
            <li><span><Check size={15} /></span>Instant digital tickets</li>
            <li><span><Check size={15} /></span>Personalized event picks</li>
            <li><span><Check size={15} /></span>Simple event management</li>
          </ul>
        </div>
        <div className="auth-aside-footer">Made for people who love to show up.</div>
        <div className="auth-orb orb-one" /><div className="auth-orb orb-two" />
      </aside>
      <div className="auth-form-wrap">
        <div className="auth-form-heading">
          <span className="auth-mobile-logo logo-mark">G</span>
          <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          <p>{mode === 'login' ? 'Log in to pick up where you left off.' : 'Start discovering events worth showing up for.'}</p>
        </div>
        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => changeMode('login')}>Log in</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => changeMode('register')}>Register</button>
        </div>
        <form onSubmit={submit} className="auth-form">
          {mode === 'register' && (
            <label className="form-field"><span>Full name</span><div className="input-with-icon"><UserRound size={18} /><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your full name" autoComplete="name" /></div></label>
          )}
          <label className="form-field"><span>Email address</span><div className="input-with-icon"><Mail size={18} /><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" autoComplete="email" /></div></label>
          <label className="form-field"><span>Password</span><div className="input-with-icon"><LockKeyhole size={18} /><input type={showPassword ? 'text' : 'password'} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="At least 6 characters" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /><button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label="Toggle password visibility">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="button button-primary auth-submit" disabled={busy}>{busy ? <span className="spinner" /> : <>{mode === 'login' ? 'Log in to Gatherly' : 'Create my account'}<ArrowRight size={18} /></>}</button>
        </form>
        {DEMO_MODE && mode === 'login' && <><div className="auth-divider"><span>or explore instantly</span></div><button className="button button-demo" onClick={useDemoAccount} disabled={busy}><Sparkles size={17} />Continue with demo account</button><p className="demo-credentials">Demo: alex@example.com · any 6+ character password</p></>}
      </div>
    </Modal>
  );
}
