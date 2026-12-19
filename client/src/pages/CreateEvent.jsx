import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, ChevronDown, CircleDollarSign,
  Clock3, Image, Info, MapPin, Save, Sparkles, UsersRound,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { categories } from '../data/events';
import { formatPrice, formatTime, getDateParts } from '../utils/format';
import { detectTimezone, getEventEnd, getEventStart } from '../utils/timezone';

const imageOptions = [
  { src: '/images/networking.jpg', label: 'Networking' },
  { src: '/images/ai-summit.jpg', label: 'Conference' },
  { src: '/images/design-workshop.jpg', label: 'Workshop' },
  { src: '/images/music-festival.jpg', label: 'Music' },
  { src: '/images/food-festival.jpg', label: 'Food' },
  { src: '/images/coding-lab.jpg', label: 'Creative' },
];

const detectedTimezone = detectTimezone();
const timezoneOptions = [...new Set([detectedTimezone, 'UTC', 'Asia/Gaza', 'Asia/Jerusalem', 'America/New_York', 'Europe/London', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Kolkata', 'Asia/Singapore', 'Australia/Sydney'])];

const emptyForm = {
  title: '', description: '', category: 'Technology', date: '', endDate: '', time: '18:00', endTime: '21:00', timezone: detectedTimezone,
  venue: '', city: 'New York', address: '', capacity: 100, price: 0, image: '/images/networking.jpg',
  status: 'published', featured: false, tags: [],
};

export default function CreateEvent() {
  const { events, addEvent, updateEvent, user, openAuth } = useApp();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const existing = events.find((event) => event.id === editId);
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const availableTimezones = [...new Set([...timezoneOptions, form.timezone].filter(Boolean))];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [imagePickerOpen, setImagePickerOpen] = useState(false);

  useEffect(() => {
    if (existing) setForm({ ...emptyForm, ...existing, tags: existing.tags || [] });
    else if (editId) setError('The event you tried to edit could not be found.');
  }, [editId, existing]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const previewDate = form.date ? getDateParts(form.date) : { month: 'TBD', day: '--', weekday: '' };
  const completeness = [form.title, form.description, form.date, form.venue, form.city, form.image].filter(Boolean).length;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!user) { openAuth('login'); return setError('Please log in to create an event.'); }
    if (form.title.trim().length < 5) return setError('Give your event a title with at least 5 characters.');
    if (form.description.trim().length < 20) return setError('Add a description of at least 20 characters so guests know what to expect.');
    if (!form.date || !form.time) return setError('Choose a date and start time for your event.');
    if (form.endDate && form.endDate < form.date) return setError('The end date cannot be before the start date.');
    try {
      if (getEventEnd({ ...form, endDate: form.endDate || form.date }) <= getEventStart(form)) {
        return setError('The event end must be after its start.');
      }
    } catch (dateError) { return setError(dateError.message); }
    if (!form.venue.trim() || !form.city.trim() || !form.address.trim()) return setError('Complete the venue, city and address fields.');
    if (Number(form.capacity) < 1) return setError('Capacity must be at least 1.');
    if (Number(form.price) < 0) return setError('Ticket price cannot be negative.');
    const action = event.nativeEvent.submitter?.value || 'published';
    const payload = { ...form, title: form.title.trim(), description: form.description.trim(), longDescription: form.longDescription || form.description.trim(), status: action, capacity: Number(form.capacity), price: Number(form.price), endDate: form.endDate || form.date, tags: Array.isArray(form.tags) ? form.tags : String(form.tags).split(',').map((tag) => tag.trim()).filter(Boolean) };
    setBusy(true);
    try {
      if (existing) await updateEvent(existing.id, payload);
      else await addEvent(payload);
      navigate('/my-events');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="create-event-page page-container">
      <Link to={existing ? '/my-events' : '/'} className="back-link"><ArrowLeft size={16} />{existing ? 'Back to my events' : 'Back to discover'}</Link>
      <section className="page-title-row create-page-title"><div><p className="page-eyebrow"><Sparkles size={14} />EVENT BUILDER</p><h1>{existing ? 'Edit your event' : 'Create something memorable'}</h1><p>{existing ? 'Update the details and keep your attendees in the loop.' : 'Share your idea with the world. We’ll help with the rest.'}</p></div><span className="draft-autosave"><Check size={15} />Live preview enabled</span></section>
      <form onSubmit={submit} className="event-builder-layout">
        <div className="event-builder-form">
          <section className="form-card"><div className="form-card-heading"><span>01</span><div><h2>The basics</h2><p>Give your event a clear identity.</p></div></div><div className="form-card-body">
            <label className="form-field"><span>Event name <b>*</b></span><input value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Summer Design Meetup" maxLength={80} /><small className="field-hint">{form.title.length}/80 characters</small></label>
            <label className="form-field"><span>Description <b>*</b></span><textarea value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Tell people what makes this event special, who it’s for and what they can expect…" rows={5} maxLength={600} /><small className="field-hint">{form.description.length}/600 characters</small></label>
            <div className="form-row"><label className="form-field"><span>Category <b>*</b></span><div className="select-wrap"><select value={form.category} onChange={(event) => update('category', event.target.value)}>{categories.slice(1).map((category) => <option key={category.slug}>{category.name}</option>)}</select><ChevronDown size={16} /></div></label><label className="form-field"><span>Tags</span><input value={Array.isArray(form.tags) ? form.tags.join(', ') : form.tags} onChange={(event) => update('tags', event.target.value)} placeholder="Design, Community, UX" /></label></div>
          </div></section>

          <section className="form-card"><div className="form-card-heading"><span>02</span><div><h2>Date & time</h2><p>When should your guests save the date?</p></div></div><div className="form-card-body"><div className="form-row"><label className="form-field"><span>Start date <b>*</b></span><input type="date" min={new Date().toISOString().split('T')[0]} value={form.date} onChange={(event) => { update('date', event.target.value); if (!form.endDate) update('endDate', event.target.value); }} /></label><label className="form-field"><span>End date</span><input type="date" min={form.date} value={form.endDate} onChange={(event) => update('endDate', event.target.value)} /></label></div><div className="form-row"><label className="form-field"><span>Start time <b>*</b></span><input type="time" value={form.time} onChange={(event) => update('time', event.target.value)} /></label><label className="form-field"><span>End time</span><input type="time" value={form.endTime} onChange={(event) => update('endTime', event.target.value)} /></label></div><label className="form-field timezone-field"><span>Timezone</span><div className="select-wrap"><select value={form.timezone} onChange={(event) => update('timezone', event.target.value)}>{availableTimezones.map((timezone) => <option key={timezone}>{timezone}</option>)}</select><ChevronDown size={16} /></div></label><div className="timezone-note"><Clock3 size={16} />Reminders and calendar files use {form.timezone}.</div></div></section>

          <section className="form-card"><div className="form-card-heading"><span>03</span><div><h2>Location</h2><p>Where will everyone meet?</p></div></div><div className="form-card-body"><div className="form-row"><label className="form-field"><span>Venue name <b>*</b></span><div className="input-with-icon"><MapPin size={17} /><input value={form.venue} onChange={(event) => update('venue', event.target.value)} placeholder="e.g. The Glasshouse" /></div></label><label className="form-field"><span>City <b>*</b></span><input value={form.city} onChange={(event) => update('city', event.target.value)} placeholder="City" /></label></div><label className="form-field"><span>Full address <b>*</b></span><input value={form.address} onChange={(event) => update('address', event.target.value)} placeholder="Street, number, postal code" /></label></div></section>

          <section className="form-card"><div className="form-card-heading"><span>04</span><div><h2>Tickets & capacity</h2><p>Set the size and price of your event.</p></div></div><div className="form-card-body"><div className="form-row"><label className="form-field"><span>Maximum capacity <b>*</b></span><div className="input-with-icon"><UsersRound size={17} /><input type="number" min="1" max="100000" value={form.capacity} onChange={(event) => update('capacity', event.target.value)} /></div></label><div className="form-field"><span>Ticket type</span><div className="segmented-control ticket-type-control"><button type="button" className={Number(form.price) === 0 ? 'active' : ''} onClick={() => update('price', 0)}>Free</button><button type="button" className={Number(form.price) > 0 ? 'active' : ''} onClick={() => update('price', form.price || 10)}>Paid</button></div></div></div>{Number(form.price) > 0 && <label className="form-field price-field"><span>Price per ticket (USD)</span><div className="input-with-icon"><CircleDollarSign size={17} /><input type="number" min="1" step="0.01" value={form.price} onChange={(event) => update('price', event.target.value)} /></div></label>}<label className="checkbox-field"><input type="checkbox" checked={form.featured} onChange={(event) => update('featured', event.target.checked)} /><span><strong>Feature this event</strong><small>Highlight it on the discovery page when selected by an admin.</small></span></label></div></section>

          <section className="form-card"><div className="form-card-heading"><span>05</span><div><h2>Cover image</h2><p>Choose a photo that captures the vibe.</p></div></div><div className="form-card-body"><button type="button" className="cover-image-picker" onClick={() => setImagePickerOpen(!imagePickerOpen)}><img src={form.image} alt="Selected event cover" /><span><Image size={17} />Change cover image</span></button>{imagePickerOpen && <div className="image-options">{imageOptions.map((image) => <button type="button" key={image.src} className={form.image === image.src ? 'selected' : ''} onClick={() => { update('image', image.src); setImagePickerOpen(false); }}><img src={image.src} alt={image.label} /><span>{image.label}</span>{form.image === image.src && <i><Check size={14} /></i>}</button>)}</div>}</div></section>
          {error && <div className="form-error builder-error"><Info size={18} />{error}</div>}
          <div className="builder-submit-bar"><div><strong>Ready to share your event?</strong><span>You can edit the details anytime after publishing.</span></div><div><button type="submit" value="draft" className="button button-secondary" disabled={busy}><Save size={17} />Save draft</button><button type="submit" value="published" className="button button-primary" disabled={busy}>{busy ? <span className="spinner" /> : <>{existing ? 'Save changes' : 'Publish event'}<ArrowRight size={17} /></>}</button></div></div>
        </div>

        <aside className="event-builder-sidebar"><div className="live-preview-label"><span />LIVE PREVIEW</div><div className="event-preview-card"><div className="event-preview-image"><img src={form.image} alt="Event cover preview" /><div className="event-date-badge"><span>{previewDate.month}</span><strong>{previewDate.day}</strong></div><span className="event-category-badge">{form.category}</span></div><div className="event-preview-body"><span className="preview-status">{form.status === 'draft' ? 'Draft preview' : 'Public event preview'}</span><h3>{form.title || 'Your event title goes here'}</h3><p>{form.description || 'A short, compelling description will help guests understand what to expect.'}</p><div><CalendarDays size={15} />{form.date ? previewDate.weekday : 'Day'}, {form.date ? `${previewDate.month} ${previewDate.day}` : 'Date'}{form.time ? ` · ${formatTime(form.time)}` : ''}</div><div><MapPin size={15} />{form.venue || 'Venue'}{form.city ? ` · ${form.city}` : ''}</div><footer><strong>{formatPrice(form.price || 0)}</strong><span><UsersRound size={14} />{form.capacity || 0} spots</span></footer></div></div><div className="completion-card"><div><strong>Event completeness</strong><span>{Math.round((completeness / 6) * 100)}%</span></div><div className="completion-progress"><i style={{ width: `${(completeness / 6) * 100}%` }} /></div><p>{completeness === 6 ? 'Looking great! Your event has all the essentials.' : 'Add the remaining details to make your event shine.'}</p></div><div className="builder-tips"><h3><Sparkles size={17} />A quick tip</h3><p>Events with a clear title, specific location and engaging cover photo get more registrations.</p></div></aside>
      </form>
    </div>
  );
}
