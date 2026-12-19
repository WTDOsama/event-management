import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2,
  ChevronDown, CircleDollarSign, Download, QrCode, Search, Ticket,
  TrendingUp, UserCheck, UsersRound,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import Modal from '../components/Modal';
import { exportAttendeesCsv, formatDate, formatPrice } from '../utils/format';
import { api } from '../services/api';

const chartSets = {
  7: [
    { label: 'Mon', value: 42 }, { label: 'Tue', value: 68 }, { label: 'Wed', value: 55 },
    { label: 'Thu', value: 91 }, { label: 'Fri', value: 76 }, { label: 'Sat', value: 118 }, { label: 'Sun', value: 96 },
  ],
  30: [
    { label: 'Week 1', value: 186 }, { label: 'Week 2', value: 240 },
    { label: 'Week 3', value: 218 }, { label: 'Week 4', value: 364 },
  ],
  365: [
    { label: 'Jul', value: 186 }, { label: 'Aug', value: 240 }, { label: 'Sep', value: 218 },
    { label: 'Oct', value: 364 }, { label: 'Nov', value: 328 }, { label: 'Dec', value: 420 },
  ],
};

function RegistrationChart({ data, loading = false }) {
  const [active, setActive] = useState(null);
  if (loading) return <div className="chart-empty">Loading live registration activity…</div>;
  if (!data?.length) return <div className="chart-empty">No registration activity in this range.</div>;
  const max = Math.max(...data.map((item) => item.value), 1) * 1.18;
  const step = 600 / Math.max(1, data.length - 1);
  const points = data.map((item, index) => ({
    ...item,
    x: 50 + index * step,
    y: 178 - (item.value / max) * 138,
  }));
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const area = `M ${points[0].x} 182 L ${points.map((point) => `${point.x} ${point.y}`).join(' L ')} L ${points[points.length - 1].x} 182 Z`;

  return (
    <div className="registration-chart">
      <svg viewBox="0 0 700 230" role="img" aria-label="Registration activity chart">
        <defs>
          <linearGradient id="chartArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6c5ce7" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#6c5ce7" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[40, 86, 132, 178].map((y) => <line key={y} x1="42" x2="655" y1={y} y2={y} stroke="#e9eaf1" strokeDasharray="4 5" />)}
        <path d={area} fill="url(#chartArea)" />
        <polyline points={line} fill="none" stroke="#6c5ce7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, index) => (
          <g key={`${point.label}-${index}`} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)} className="chart-point">
            <line x1={point.x} x2={point.x} y1="35" y2="182" stroke={active === index ? '#d9d5fa' : 'transparent'} />
            <circle cx={point.x} cy={point.y} r={active === index ? 7 : 5} fill="white" stroke="#6c5ce7" strokeWidth="3" />
            <text x={point.x} y="210" textAnchor="middle" fill="#8a8fa3" fontSize="12">{point.label}</text>
            {active === index && (
              <g className="chart-tooltip">
                <rect x={Math.min(590, Math.max(45, point.x - 45))} y={Math.max(2, point.y - 52)} width="90" height="36" rx="8" fill="#20243a" />
                <text x={Math.min(590, Math.max(45, point.x - 45)) + 45} y={Math.max(2, point.y - 52) + 23} textAnchor="middle" fill="white" fontSize="12" fontWeight="600">{point.value} tickets</text>
              </g>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function CheckInModal({ open, onClose }) {
  const { registrations, events, checkInAttendee, notify, DEMO_MODE } = useApp();
  const [ticket, setTicket] = useState('');
  const [searched, setSearched] = useState(false);
  const [remoteRegistration, setRemoteRegistration] = useState(null);
  const [searchError, setSearchError] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const localRegistration = registrations.find((item) => (
    item.ticketNumber.toLowerCase() === ticket.trim().toLowerCase() && item.status !== 'cancelled'
  ));
  const registration = DEMO_MODE ? localRegistration : remoteRegistration;
  const event = registration
    ? events.find((item) => item.id === (registration.eventId || registration.event?._id)) || registration.event
    : null;

  async function searchTicket(e) {
    e.preventDefault();
    setSearched(true);
    setSearchError('');
    if (DEMO_MODE) return;
    if (!ticket.trim()) {
      setSearchError('Enter a ticket number first.');
      return;
    }
    setSearchBusy(true);
    try {
      const data = await api.get(`/registrations/verify/${encodeURIComponent(ticket.trim())}`);
      if (!data.valid) throw new Error('This ticket has been cancelled.');
      setRemoteRegistration({ ...data, id: data.registrationId, eventId: data.event?.id });
    } catch (error) {
      setRemoteRegistration(null);
      setSearchError(error.message);
    } finally {
      setSearchBusy(false);
    }
  }

  async function confirmCheckIn() {
    try {
      const id = registration.id || registration.registrationId;
      await checkInAttendee(id);
      if (!DEMO_MODE) setRemoteRegistration((current) => ({ ...current, status: 'checked-in' }));
    } catch (error) {
      notify(error.message, 'error');
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Quick attendee check-in" subtitle="Enter a ticket number from the attendee’s QR code." size="small" className="checkin-modal">
      <form onSubmit={searchTicket} className="checkin-search">
        <label className="form-field">
          <span>Ticket number</span>
          <div className="input-with-icon">
            <QrCode size={19} />
            <input
              value={ticket}
              onChange={(e) => { setTicket(e.target.value); setSearched(false); setRemoteRegistration(null); setSearchError(''); }}
              placeholder="e.g. GTH-8K2P4Q"
              autoFocus
            />
          </div>
        </label>
        <button className="button button-primary" disabled={searchBusy}><Search size={17} />{searchBusy ? 'Checking…' : 'Find ticket'}</button>
      </form>
      {searched && !searchBusy && (registration ? (
        <div className="checkin-result">
          <div className="checkin-result-head">
            <span className="avatar">{registration.attendeeName.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>
            <div><h3>{registration.attendeeName}</h3><p>{registration.attendeeEmail || 'Verified ticket holder'}</p></div>
            <span className={`status-badge status-${registration.status === 'checked-in' ? 'checked' : 'confirmed'}`}>{registration.status === 'checked-in' ? 'Checked in' : 'Valid ticket'}</span>
          </div>
          <div className="checkin-event">
            <CalendarDays size={18} />
            <div><strong>{event?.title || 'Event'}</strong><span>{event ? formatDate(event.date) : ''} · Qty {registration.quantity}</span></div>
          </div>
          <div className="mono-text checkin-ticket">{registration.ticketNumber}</div>
          {registration.status !== 'checked-in' ? (
            <button className="button button-primary checkin-confirm" onClick={confirmCheckIn}><UserCheck size={18} />Confirm check-in</button>
          ) : (
            <div className="already-checked"><CheckCircle2 size={18} />This attendee is already checked in.</div>
          )}
        </div>
      ) : (
        <div className="form-error">{searchError || 'No valid ticket found. Check the number and try again.'}</div>
      ))}
      {DEMO_MODE && <div className="demo-credentials">Try demo ticket: GTH-8K2P4Q</div>}
    </Modal>
  );
}

export default function Admin() {
  const { user, events, registrations, notify, DEMO_MODE } = useApp();
  const [range, setRange] = useState('30');
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [adminStats, setAdminStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  useEffect(() => {
    if (DEMO_MODE || user?.role !== 'admin') return undefined;
    let active = true;
    setStatsLoading(true);
    api.get(`/admin/stats?range=${range}`)
      .then((data) => { if (active) setAdminStats(data); })
      .catch((error) => notify(error.message, 'error'))
      .finally(() => { if (active) setStatsLoading(false); });
    return () => { active = false; };
  }, [DEMO_MODE, user?.role, notify, range]);

  const totalEvents = adminStats?.totals?.events ?? events.length;
  const totalRegistrations = adminStats?.totals?.registrations ?? events.reduce((sum, event) => sum + Number(event.registeredCount || 0), 0);
  const totalRevenue = adminStats?.totals?.revenue ?? events.reduce((sum, event) => sum + Number(event.registeredCount || 0) * Number(event.price || 0), 0);
  const totalCapacity = adminStats?.totals?.capacity ?? events.reduce((sum, event) => sum + Number(event.capacity || 0), 0);
  const occupancy = adminStats?.totals?.occupancy ?? (totalCapacity ? Math.round((totalRegistrations / totalCapacity) * 100) : 0);
  const recent = (adminStats ? adminStats.recentRegistrations || [] : registrations)
    .filter((item) => item.status !== 'cancelled')
    .map((registration) => ({
      ...registration,
      id: registration.id || registration._id,
      eventId: registration.eventId || registration.event?._id || registration.event,
      attendeeName: registration.attendeeName || registration.user?.name || 'Guest',
      attendeeEmail: registration.attendeeEmail || registration.user?.email || '',
    }))
    .sort((a, b) => new Date(b.registeredAt || b.createdAt) - new Date(a.registeredAt || a.createdAt))
    .slice(0, 6);
  const topEvents = [...events].sort((a, b) => b.registeredCount - a.registeredCount).slice(0, 5);
  const activityData = !DEMO_MODE && !statsLoading && adminStats?.range === range && adminStats?.activity
    ? adminStats.activity.map((item) => ({ label: item.label, value: item.registrations }))
    : null;
  const summaryData = DEMO_MODE ? chartSets[range] : activityData || [];

  const categoryData = useMemo(() => {
    const colors = {
      Technology: '#6c5ce7', Music: '#f27676', Business: '#2a9d8f',
      Design: '#e9a23b', 'Food & Drink': '#e76f51', Wellness: '#4c9a70',
    };
    let entries;
    if (!DEMO_MODE && adminStats?.categoryData) {
      entries = adminStats.categoryData.map((item) => [item.category, item.registrations]);
    } else {
      const counts = events.reduce((accumulator, event) => ({
        ...accumulator,
        [event.category]: (accumulator[event.category] || 0) + Number(event.registeredCount || 0),
      }), {});
      entries = Object.entries(counts);
    }
    return entries
      .map(([name, value]) => ({ name, value, color: colors[name] || '#94a3b8' }))
      .sort((a, b) => b.value - a.value);
  }, [events, adminStats, DEMO_MODE]);
  const categoryTotal = categoryData.reduce((sum, item) => sum + item.value, 0);
  let gradientStart = 0;
  const gradient = categoryData.length ? categoryData.map((item) => {
    const start = gradientStart;
    gradientStart += (item.value / Math.max(1, categoryTotal)) * 100;
    return `${item.color} ${start}% ${gradientStart}%`;
  }).join(', ') : '#e9eaf1 0% 100%';

  function exportAll() {
    if (!DEMO_MODE) return notify('Open My Events and select an event to export its complete attendee CSV.', 'info');
    const valid = registrations.filter((item) => item.status !== 'cancelled');
    if (!valid.length) return notify('No attendee records to export yet.', 'info');
    exportAttendeesCsv({ title: 'gatherly-all-events' }, valid);
    notify('All attendee records exported.');
  }

  if (user?.role !== 'admin') {
    return (
      <div className="empty-state page-container auth-required">
        <div className="empty-state-icon"><TrendingUp size={30} /></div>
        <h1>Admin access required</h1><p>This dashboard is available to administrator accounts. {DEMO_MODE ? 'Use the demo account to explore it.' : 'Contact an administrator if you need access.'}</p>
        <Link to="/" className="button button-primary">Back to discover</Link>
      </div>
    );
  }

  return (
    <div className="admin-page page-container">
      <section className="page-title-row">
        <div><p className="page-eyebrow">ADMIN OVERVIEW</p><h1>Here’s what’s happening.</h1><p>Track your events, registrations and community growth.</p></div>
        <div className="admin-header-actions">
          <button className="button button-secondary" onClick={exportAll}><Download size={17} />Export</button>
          <button className="button button-secondary" onClick={() => setCheckInOpen(true)}><QrCode size={17} />Check-in</button>
          <Link to="/create" className="button button-primary">Create event<ArrowRight size={17} /></Link>
        </div>
      </section>
      <section className="admin-stats">
        <div className="admin-stat-card"><div><span>Total events</span><span className="stat-icon purple"><CalendarDays size={20} /></span></div><strong>{totalEvents}</strong><footer>{DEMO_MODE ? <><span className="trend-up"><ArrowUpRight size={14} />12.5%</span><small>vs. last month</small></> : <small>All events, including drafts</small>}</footer></div>
        <div className="admin-stat-card"><div><span>Registrations</span><span className="stat-icon blue"><UsersRound size={20} /></span></div><strong>{totalRegistrations.toLocaleString()}</strong><footer>{DEMO_MODE ? <><span className="trend-up"><ArrowUpRight size={14} />8.2%</span><small>vs. last month</small></> : <small>Active and checked-in tickets</small>}</footer></div>
        <div className="admin-stat-card"><div><span>Ticket revenue</span><span className="stat-icon green"><CircleDollarSign size={20} /></span></div><strong>${totalRevenue.toLocaleString()}</strong><footer>{DEMO_MODE ? <><span className="trend-up"><ArrowUpRight size={14} />14.1%</span><small>vs. last month</small></> : <small>Recorded value, not payment volume</small>}</footer></div>
        <div className="admin-stat-card"><div><span>Avg. occupancy</span><span className="stat-icon orange"><TrendingUp size={20} /></span></div><strong>{occupancy}%</strong><footer>{DEMO_MODE ? <><span className="trend-down"><ArrowDownRight size={14} />2.4%</span><small>vs. last month</small></> : <small>Registered seats / total capacity</small>}</footer></div>
      </section>
      <div className="analytics-grid">
        <section className="analytics-card registration-overview">
          <div className="analytics-card-header">
            <div><h2>Registration activity</h2><p>Tickets confirmed across your events</p></div>
            <label className="range-select">
              <select value={range} onChange={(e) => setRange(e.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="365">Last 12 months</option></select>
              <ChevronDown size={15} />
            </label>
          </div>
          <div className="chart-summary"><strong>{summaryData.reduce((sum, item) => sum + item.value, 0)}</strong><span>total registrations</span>{DEMO_MODE && <span className="trend-up"><ArrowUpRight size={14} />18.2%</span>}</div>
          <RegistrationChart data={DEMO_MODE ? chartSets[range] : activityData || []} loading={!DEMO_MODE && statsLoading} />
          <div className="chart-footnote"><span><i />Confirmed registrations</span><small>{DEMO_MODE ? 'Illustrative demo analytics' : statsLoading ? 'Loading live MongoDB aggregate…' : activityData ? 'Live MongoDB aggregate · UTC' : 'Live data unavailable'}</small></div>
        </section>
        <section className="analytics-card category-analytics">
          <div className="analytics-card-header"><div><h2>Audience by category</h2><p>Registration share</p></div></div>
          <div className="donut-wrap"><div className="donut-chart" style={{ background: `conic-gradient(${gradient})` }}><div><strong>{totalRegistrations.toLocaleString()}</strong><span>registrations</span></div></div></div>
          <div className="category-legend">{categoryData.slice(0, 5).map((item) => <div key={item.name}><span><i style={{ background: item.color }} />{item.name}</span><strong>{Math.round((item.value / Math.max(1, categoryTotal)) * 100)}%</strong></div>)}</div>
        </section>
      </div>
      <div className="admin-bottom-grid">
        <section className="analytics-card recent-registrations">
          <div className="analytics-card-header"><div><h2>Recent registrations</h2><p>Latest attendee activity</p></div><Link to="/my-events">View events<ArrowRight size={15} /></Link></div>
          {recent.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Attendee</th><th>Event</th><th>Ticket</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {recent.map((registration) => {
                    const event = events.find((item) => item.id === registration.eventId) || registration.event;
                    return (
                      <tr key={registration.id}>
                        <td><div className="attendee-name-cell"><span className="avatar small">{registration.attendeeName.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><div><strong>{registration.attendeeName}</strong><span>{registration.attendeeEmail}</span></div></div></td>
                        <td><strong className="table-primary recent-event-name">{event?.title || 'Unknown event'}</strong><span className="table-subtext">{event ? formatDate(event.date) : ''}</span></td>
                        <td><span className="mono-text">{registration.ticketNumber}</span></td>
                        <td><strong>{formatPrice(Number(event?.price || 0) * Number(registration.quantity || 1))}</strong></td>
                        <td><span className={`status-badge status-${registration.status === 'checked-in' ? 'checked' : 'confirmed'}`}>{registration.status === 'checked-in' ? 'Checked in' : 'Confirmed'}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <div className="empty-state compact"><Ticket size={26} /><h3>No registrations yet</h3><p>New attendee activity will appear here.</p></div>}
        </section>
        <section className="analytics-card top-events-card">
          <div className="analytics-card-header"><div><h2>Top events</h2><p>By registrations</p></div><Link to="/my-events">Manage<ArrowRight size={15} /></Link></div>
          <div className="top-events-list">
            {topEvents.map((event, index) => {
              const percentage = Math.min(100, Math.round((event.registeredCount / event.capacity) * 100));
              return (
                <Link to={`/events/${event.id}`} key={event.id} className="top-event-item">
                  <span className="top-event-rank">{index + 1}</span><img src={event.image} alt="" />
                  <div><section><strong>{event.title}</strong><span>{event.registeredCount} / {event.capacity}</span></section><div className="seat-progress"><i style={{ width: `${percentage}%` }} /></div><small>{event.city} · {percentage}% full</small></div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
      <CheckInModal open={checkInOpen} onClose={() => setCheckInOpen(false)} />
    </div>
  );
}
