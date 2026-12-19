import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays, Check, CircleDollarSign, Download, Edit3, Eye, Plus,
  Search, Trash2, UserCheck, UsersRound, X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import Modal, { ConfirmDialog } from '../components/Modal';
import { exportAttendeesCsv, formatDate, formatPrice, formatTime, isPastEvent } from '../utils/format';
import { api } from '../services/api';

function AttendeesModal({ event, onClose }) {
  const { registrations, checkInAttendee, notify, DEMO_MODE } = useApp();
  const [search, setSearch] = useState('');
  const [remoteAttendees, setRemoteAttendees] = useState([]);
  const [loadingRemote, setLoadingRemote] = useState(false);

  useEffect(() => {
    if (!event?.id || DEMO_MODE) {
      setRemoteAttendees([]);
      return undefined;
    }
    let active = true;
    setLoadingRemote(true);
    api.get(`/registrations/event/${event.id}/attendees`)
      .then((data) => {
        if (!active) return;
        const normalized = (data.registrations || []).map((registration) => ({
          ...registration,
          id: registration.id || registration._id,
          eventId: registration.eventId || registration.event?._id || registration.event || event.id,
          registeredAt: registration.registeredAt || registration.createdAt,
        }));
        setRemoteAttendees(normalized);
      })
      .catch((error) => notify(error.message, 'error'))
      .finally(() => { if (active) setLoadingRemote(false); });
    return () => { active = false; };
  }, [event?.id, DEMO_MODE, notify]);

  if (!event) return null;
  const source = DEMO_MODE
    ? registrations.filter((registration) => registration.eventId === event.id)
    : remoteAttendees;
  const attendees = source.filter((registration) => registration.status !== 'cancelled');
  const filtered = attendees.filter((registration) => (
    [registration.attendeeName, registration.attendeeEmail, registration.ticketNumber]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase())
  ));

  async function handleCheckIn(id) {
    try {
      await checkInAttendee(id);
      if (!DEMO_MODE) {
        setRemoteAttendees((current) => current.map((item) => (item.id === id ? { ...item, status: 'checked-in' } : item)));
      }
    } catch (error) {
      notify(error.message, 'error');
    }
  }

  function exportCsv() {
    if (!attendees.length) return notify('There are no attendee records to export yet.', 'info');
    exportAttendeesCsv(event, attendees);
    notify('Attendee list exported as CSV.');
  }

  return (
    <Modal
      open={Boolean(event)}
      onClose={onClose}
      title="Attendee list"
      subtitle={`${event.title} · ${attendees.reduce((sum, item) => sum + Number(item.quantity || 1), 0)} registered seats`}
      size="large"
      className="attendees-modal"
    >
      <div className="attendee-toolbar">
        <div className="table-search"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or ticket…" /></div>
        <button className="button button-secondary button-small" onClick={exportCsv}><Download size={16} />Export CSV</button>
      </div>
      {DEMO_MODE && <div className="demo-data-note">Demo shows detailed records for registrations made in this browser. Aggregate seat counts include seeded community activity.</div>}
      {loadingRemote ? (
        <div className="empty-state compact"><span className="spinner dark" /><p>Loading attendee records…</p></div>
      ) : filtered.length ? (
        <div className="table-scroll">
          <table className="data-table attendee-table">
            <thead><tr><th>Attendee</th><th>Ticket</th><th>Registered</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {filtered.map((registration) => (
                <tr key={registration.id}>
                  <td>
                    <div className="attendee-name-cell">
                      <span className="avatar small">{registration.attendeeName.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>
                      <div><strong>{registration.attendeeName}</strong><span>{registration.attendeeEmail}</span></div>
                    </div>
                  </td>
                  <td><strong className="mono-text">{registration.ticketNumber}</strong><span className="table-subtext">Qty: {registration.quantity}</span></td>
                  <td>{new Date(registration.registeredAt || registration.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                  <td><span className={`status-badge status-${registration.status === 'checked-in' ? 'checked' : 'confirmed'}`}>{registration.status === 'checked-in' ? 'Checked in' : 'Confirmed'}</span></td>
                  <td>
                    {registration.status === 'checked-in' ? (
                      <span className="checked-in-label"><Check size={14} />Checked in</span>
                    ) : (
                      <button className="button button-outline button-small" onClick={() => handleCheckIn(registration.id)}><UserCheck size={15} />Check in</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state compact">
          <UsersRound size={28} />
          <h3>{search ? 'No matching attendees' : 'No detailed attendee records yet'}</h3>
          <p>{search ? 'Try another name, email or ticket number.' : 'New registrations will appear here instantly.'}</p>
        </div>
      )}
    </Modal>
  );
}

export default function MyEvents() {
  const { user, events, deleteEvent, updateEvent, openAuth, notify } = useApp();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [attendeeEvent, setAttendeeEvent] = useState(null);
  const [busy, setBusy] = useState(false);

  const ownedEvents = useMemo(() => {
    if (!user) return [];
    return user.role === 'admin' ? events : events.filter((event) => event.organizerId === user.id);
  }, [events, user]);
  const filtered = ownedEvents.filter((event) => {
    const matchesSearch = [event.title, event.city, event.category].join(' ').toLowerCase().includes(search.toLowerCase());
    const matchesStatus = status === 'all'
      || (status === 'past' ? isPastEvent(event)
        : status === 'draft' ? event.status === 'draft'
          : event.status === 'published' && !isPastEvent(event));
    return matchesSearch && matchesStatus;
  });
  const totalRegistrations = ownedEvents.reduce((sum, event) => sum + Number(event.registeredCount || 0), 0);
  const totalRevenue = ownedEvents.reduce((sum, event) => sum + Number(event.registeredCount || 0) * Number(event.price || 0), 0);

  async function confirmDelete() {
    setBusy(true);
    try {
      await deleteEvent(deleteTarget.id);
      setDeleteTarget(null);
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(event) {
    try {
      await updateEvent(event.id, { status: event.status === 'published' ? 'draft' : 'published' });
    } catch (error) {
      notify(error.message, 'error');
    }
  }

  if (!user) {
    return (
      <div className="empty-state page-container auth-required">
        <div className="empty-state-icon"><CalendarDays size={30} /></div>
        <h1>Manage your events</h1><p>Log in to create events, track registrations and manage your attendees.</p>
        <button className="button button-primary" onClick={() => openAuth('login')}>Log in to continue</button>
      </div>
    );
  }

  return (
    <div className="my-events-page page-container">
      <section className="page-title-row">
        <div><p className="page-eyebrow">{user.role === 'admin' ? 'ORGANIZER & ADMIN ACCESS' : 'ORGANIZER STUDIO'}</p><h1>My events</h1><p>Create, publish and track every experience you organize.</p></div>
        <Link to="/create" className="button button-primary"><Plus size={18} />Create event</Link>
      </section>
      <section className="organizer-stats">
        <div><span className="stat-icon purple"><CalendarDays size={21} /></span><section><strong>{ownedEvents.length}</strong><span>Total events</span></section><small>All time</small></div>
        <div><span className="stat-icon green"><UsersRound size={21} /></span><section><strong>{totalRegistrations.toLocaleString()}</strong><span>Registrations</span></section><small>{ownedEvents.filter((event) => event.status === 'published').length} published</small></div>
        <div><span className="stat-icon orange"><CircleDollarSign size={21} /></span><section><strong>${totalRevenue.toLocaleString()}</strong><span>Ticket revenue</span></section><small>Gross sales</small></div>
      </section>
      <section className="management-card">
        <div className="management-toolbar">
          <div className="management-tabs">
            {[['all', 'All events'], ['published', 'Published'], ['draft', 'Drafts'], ['past', 'Past']].map(([value, label]) => (
              <button key={value} className={status === value ? 'active' : ''} onClick={() => setStatus(value)}>
                {label}<span>{value === 'all' ? ownedEvents.length : ownedEvents.filter((event) => (
                  value === 'past' ? isPastEvent(event) : value === 'draft' ? event.status === 'draft' : event.status === 'published' && !isPastEvent(event)
                )).length}</span>
              </button>
            ))}
          </div>
          <div className="table-search"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your events…" />{search && <button onClick={() => setSearch('')}><X size={14} /></button>}</div>
        </div>
        {filtered.length ? (
          <div className="table-scroll">
            <table className="data-table events-table">
              <thead><tr><th>Event</th><th>Date & location</th><th>Status</th><th>Registrations</th><th>Revenue</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {filtered.map((event) => {
                  const percentage = Math.min(100, Math.round((event.registeredCount / event.capacity) * 100));
                  const past = isPastEvent(event);
                  return (
                    <tr key={event.id}>
                      <td><div className="event-table-name"><img src={event.image} alt="" /><div><Link to={event.status === 'published' ? `/events/${event.id}` : `/create?edit=${event.id}`}>{event.title}</Link><span>{event.category} · {formatPrice(event.price)}</span></div></div></td>
                      <td><strong className="table-primary">{formatDate(event.date)}</strong><span className="table-subtext">{formatTime(event.time)} · {event.city}</span></td>
                      <td><button className={`status-badge status-${past ? 'past' : event.status}`} onClick={() => toggleStatus(event)} title="Click to toggle publishing status">{past ? 'Completed' : event.status === 'published' ? 'Published' : 'Draft'}</button></td>
                      <td><div className="table-registration"><div><strong>{event.registeredCount}</strong><span>/ {event.capacity}</span><small>{percentage}%</small></div><div className="seat-progress"><i style={{ width: `${percentage}%` }} /></div></div></td>
                      <td><strong className="table-primary">${(event.registeredCount * event.price).toLocaleString()}</strong><span className="table-subtext">Gross sales</span></td>
                      <td>
                        <div className="table-actions">
                          <button onClick={() => setAttendeeEvent(event)} title="View attendees"><UsersRound size={17} /></button>
                          <Link to={`/create?edit=${event.id}`} title="Edit event"><Edit3 size={17} /></Link>
                          {event.status === 'published' && !past && <Link to={`/events/${event.id}`} title="View public page"><Eye size={17} /></Link>}
                          <button className="delete-action" onClick={() => setDeleteTarget(event)} title="Delete event"><Trash2 size={17} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state compact"><CalendarDays size={29} /><h3>No events found</h3><p>{search ? 'Try a different search term.' : 'Create your first event and start bringing people together.'}</p>{!search && <Link to="/create" className="button button-primary"><Plus size={16} />Create event</Link>}</div>
        )}
        <div className="management-footer"><span>Showing {filtered.length} of {ownedEvents.length} events</span><span>Click a status badge to publish or unpublish an event.</span></div>
      </section>
      <AttendeesModal event={attendeeEvent} onClose={() => setAttendeeEvent(null)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={busy}
        danger
        title="Delete this event?"
        message={deleteTarget ? `“${deleteTarget.title}” and its registration records will be permanently removed. This action cannot be undone.` : ''}
        confirmLabel="Delete event"
      />
    </div>
  );
}
