import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, Check, LogOut, Mail, MapPin, RotateCcw, Save, ShieldCheck, Ticket, UserRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ConfirmDialog } from '../components/Modal';
import { initials } from '../utils/format';

const defaultPreferences = { reminders: true, notifications: true, newsletter: false };

export default function Profile() {
  const { user, events, registrations, updateProfile, logout, openAuth, resetDemo, notify, DEMO_MODE } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', location: user?.location || '', bio: user?.bio || '' });
  const [busy, setBusy] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [preferences, setPreferences] = useState(() => {
    if (!DEMO_MODE && user?.preferences) return { ...defaultPreferences, ...user.preferences };
    try { return { ...defaultPreferences, ...JSON.parse(localStorage.getItem('gatherly_preferences') || '{}') }; } catch { return defaultPreferences; }
  });

  useEffect(() => {
    if (user) {
      setForm({ name: user.name || '', email: user.email || '', location: user.location || '', bio: user.bio || '' });
      if (!DEMO_MODE && user.preferences) setPreferences({ ...defaultPreferences, ...user.preferences });
    }
  }, [user?.id, DEMO_MODE]);

  if (!user) return <div className="empty-state page-container auth-required"><div className="empty-state-icon"><UserRound size={30} /></div><h1>Your profile</h1><p>Log in to manage your personal details and notification preferences.</p><button className="button button-primary" onClick={() => openAuth('login')}>Log in to continue</button></div>;

  const myRegistrations = registrations.filter((item) => item.userId === user.id && item.status !== 'cancelled');
  const myEvents = events.filter((event) => event.organizerId === user.id);

  async function submit(event) {
    event.preventDefault();
    if (form.name.trim().length < 2) return notify('Please enter your full name.', 'error');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return notify('Please enter a valid email address.', 'error');
    setBusy(true);
    try { await updateProfile({ ...form, name: form.name.trim() }); } catch (error) { notify(error.message, 'error'); } finally { setBusy(false); }
  }

  async function togglePreference(key) {
    const previous = preferences;
    const next = { ...preferences, [key]: !preferences[key] };
    setPreferences(next);
    localStorage.setItem('gatherly_preferences', JSON.stringify(next));
    if (DEMO_MODE) {
      notify('Notification preference updated.', 'info');
      return;
    }
    try {
      await updateProfile({ preferences: next });
    } catch (error) {
      setPreferences(previous);
      localStorage.setItem('gatherly_preferences', JSON.stringify(previous));
      notify(error.message, 'error');
    }
  }

  return <div className="profile-page page-container">
    <section className="page-title-row"><div><p className="page-eyebrow">ACCOUNT SETTINGS</p><h1>Your profile</h1><p>Manage your personal details and how Gatherly keeps in touch.</p></div><button className="button button-secondary" onClick={() => { logout(); navigate('/'); }}><LogOut size={17} />Log out</button></section>
    <div className="profile-layout"><aside className="profile-summary-card"><div className="profile-cover"><span /><span /></div><div className="profile-avatar-large">{initials(user.name)}<i><Check size={14} /></i></div><h2>{user.name}</h2><p>{user.email}</p><span className="role-badge"><ShieldCheck size={14} />{user.role === 'admin' ? 'Administrator' : user.role === 'organizer' ? 'Organizer' : 'Attendee'}</span>{user.location && <span className="profile-location"><MapPin size={15} />{user.location}</span>}<p className="profile-bio">{user.bio || 'Add a short bio so organizers and other attendees can get to know you.'}</p><div className="profile-summary-stats"><div><strong>{myRegistrations.length}</strong><span>Tickets</span></div><div><strong>{user.role === 'admin' ? events.length : myEvents.length}</strong><span>Events</span></div><div><strong>{new Date().getFullYear()}</strong><span>Member</span></div></div></aside>
      <div className="profile-settings">
        <form className="settings-card" onSubmit={submit}><div className="settings-card-heading"><span><UserRound size={20} /></span><div><h2>Personal information</h2><p>This information appears on your tickets and organizer profile.</p></div></div><div className="settings-card-body"><div className="form-row"><label className="form-field"><span>Full name</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label className="form-field"><span>Email address</span><div className="input-with-icon"><Mail size={17} /><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div></label></div><label className="form-field"><span>Location</span><div className="input-with-icon"><MapPin size={17} /><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City, Country" /></div></label><label className="form-field"><span>Short bio</span><textarea rows={4} maxLength={240} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Tell the community a little about yourself…" /><small className="field-hint">{form.bio.length}/240 characters</small></label><div className="settings-form-footer"><button className="button button-primary" disabled={busy}><Save size={17} />{busy ? 'Saving…' : 'Save changes'}</button></div></div></form>
        <section className="settings-card"><div className="settings-card-heading"><span><Bell size={20} /></span><div><h2>Notifications</h2><p>Choose the updates you want to receive.</p></div></div><div className="preference-list"><div><span className="preference-icon"><CalendarDays size={18} /></span><section><strong>Event reminders</strong><p>Get a reminder 24 hours before your events.</p></section><button role="switch" aria-checked={preferences.reminders} className={`switch ${preferences.reminders ? 'on' : ''}`} onClick={() => togglePreference('reminders')}><i /></button></div><div><span className="preference-icon"><Ticket size={18} /></span><section><strong>Ticket updates</strong><p>Save your ticket-update preference; booking confirmations are managed per reservation.</p></section><button role="switch" aria-checked={preferences.notifications} className={`switch ${preferences.notifications ? 'on' : ''}`} onClick={() => togglePreference('notifications')}><i /></button></div><div><span className="preference-icon"><Mail size={18} /></span><section><strong>Weekly newsletter</strong><p>Save your newsletter interest. Weekly newsletter delivery is not enabled in this version.</p></section><button role="switch" aria-checked={preferences.newsletter} className={`switch ${preferences.newsletter ? 'on' : ''}`} onClick={() => togglePreference('newsletter')}><i /></button></div></div></section>
        {DEMO_MODE && <section className="settings-card danger-zone"><div><h2>Reset demo data</h2><p>Restore the original events, tickets and demo profile. This clears changes made in this browser.</p></div><button className="button button-danger-outline" onClick={() => setResetOpen(true)}><RotateCcw size={16} />Reset demo</button></section>}
      </div>
    </div>
    <ConfirmDialog open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={resetDemo} danger title="Reset all demo data?" message="Your created events, registrations and profile changes will be removed and the original demo will be restored." confirmLabel="Reset everything" />
  </div>;
}
