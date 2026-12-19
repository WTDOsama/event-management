import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle, Bell, CalendarDays, CalendarPlus, Check, CheckCircle2,
  ChevronDown, CircleHelp, Compass, Info, LayoutDashboard, LogOut, MapPin,
  Menu, Plus, Search, Settings, Sparkles, Ticket, UserRound, X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { demoNotifications } from '../data/events';
import { initials } from '../utils/format';
import AuthModal from './AuthModal';

const pageNames = {
  '/': 'Discover events',
  '/tickets': 'My tickets',
  '/my-events': 'My events',
  '/create': 'Create an event',
  '/admin': 'Admin dashboard',
  '/profile': 'Your profile',
};

function Brand({ compact = false }) {
  return (
    <Link to="/" className={`brand ${compact ? 'brand-compact' : ''}`}>
      <span className="logo-mark">G<span className="logo-dot" /></span>
      {!compact && <span className="brand-word">gatherly<span>.</span></span>}
    </Link>
  );
}

function Sidebar() {
  const { user, registrations } = useApp();
  const ticketCount = registrations.filter((registration) => registration.userId === user?.id && registration.status === 'confirmed').length;
  const navClass = ({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand"><Brand /></div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        <span className="nav-section-label">MENU</span>
        <NavLink to="/" end className={navClass}><Compass size={20} /><span>Discover</span></NavLink>
        <NavLink to="/tickets" className={navClass}>
          <Ticket size={20} /><span>My tickets</span>
          {ticketCount > 0 && <span className="nav-count">{ticketCount}</span>}
        </NavLink>
        <NavLink to="/my-events" className={navClass}><CalendarDays size={20} /><span>My events</span></NavLink>
        <NavLink to="/create" className={navClass}><CalendarPlus size={20} /><span>Create event</span></NavLink>
        {user?.role === 'admin' && (
          <>
            <span className="nav-section-label manage-label">MANAGE</span>
            <NavLink to="/admin" className={navClass}><LayoutDashboard size={20} /><span>Admin dashboard</span></NavLink>
          </>
        )}
      </nav>
      <div className="sidebar-spacer" />
      <div className="host-card">
        <div className="host-card-icon"><Sparkles size={20} /></div>
        <h3>Bring people together</h3>
        <p>Create an event and share it with your community.</p>
        <Link to="/create">Host an event <span>↗</span></Link>
        <div className="host-card-orb" />
      </div>
      <div className="sidebar-bottom">
        <Link to="/profile" className="sidebar-profile">
          <span className="avatar">{user ? initials(user.name) : <UserRound size={18} />}</span>
          <span className="sidebar-profile-text">
            <strong>{user?.name || 'Guest explorer'}</strong>
            <small>{user?.email || 'Log in to your account'}</small>
          </span>
          <Settings size={17} />
        </Link>
        <button className="sidebar-help" onClick={() => window.open('mailto:hello@gatherly.app')}>
          <CircleHelp size={17} />Help & support
        </button>
      </div>
    </aside>
  );
}

function Header() {
  const { user, events, openAuth, logout, DEMO_MODE } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const [search, setSearch] = useState(params.get('search') || '');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [notifications, setNotifications] = useState(DEMO_MODE ? demoNotifications : []);
  const [mobileMenu, setMobileMenu] = useState(false);
  const currentCity = params.get('city') || 'All cities';
  const unread = notifications.filter((item) => item.unread).length;
  const title = location.pathname.startsWith('/events/') ? 'Event details' : pageNames[location.pathname] || 'Gatherly';

  useEffect(() => {
    setSearch(new URLSearchParams(location.search).get('search') || '');
    setNotificationsOpen(false);
    setProfileOpen(false);
    setLocationOpen(false);
    setMobileMenu(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function focusSearch(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        document.querySelector('.global-search input')?.focus();
      }
    }
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  function submitSearch(event) {
    event.preventDefault();
    const next = new URLSearchParams(location.search);
    if (search.trim()) next.set('search', search.trim());
    else next.delete('search');
    navigate(`/?${next.toString()}`);
  }

  function chooseCity(city) {
    const next = new URLSearchParams(location.search);
    if (city === 'All cities') next.delete('city');
    else next.set('city', city);
    navigate(`/?${next.toString()}`);
    setLocationOpen(false);
  }

  return (
    <header className="topbar">
      <div className="topbar-mobile-brand">
        <button className="icon-button mobile-menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu">
          {mobileMenu ? <X size={21} /> : <Menu size={21} />}
        </button>
        <Brand compact />
      </div>
      <div className="topbar-title"><h2>{title}</h2>{DEMO_MODE && <span className="demo-pill"><span />Interactive demo</span>}</div>
      <form className="global-search" onSubmit={submitSearch}>
        <Search size={19} />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search events, categories, cities…" aria-label="Search events" />
        {search && <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Clear search"><X size={15} /></button>}
        <kbd>⌘ K</kbd>
      </form>
      <div className="topbar-actions">
        <div className="popover-wrap location-wrap">
          <button className="location-button" onClick={() => { setLocationOpen(!locationOpen); setNotificationsOpen(false); setProfileOpen(false); }}>
            <MapPin size={17} /><span>{currentCity}</span><ChevronDown size={14} />
          </button>
          {locationOpen && (
            <div className="popover location-popover">
              <strong>Choose a city</strong>
              {[...new Set(events.map((event) => event.city).filter(Boolean)), 'All cities'].map((city) => (
                <button key={city} onClick={() => chooseCity(city)} className={currentCity === city ? 'selected' : ''}>
                  <MapPin size={15} />{city}{currentCity === city && <Check size={15} />}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="popover-wrap">
          <button className="icon-button notification-button" onClick={() => { setNotificationsOpen(!notificationsOpen); setProfileOpen(false); setLocationOpen(false); }} aria-label="Notifications">
            <Bell size={20} />{unread > 0 && <span className="notification-dot">{unread}</span>}
          </button>
          {notificationsOpen && (
            <div className="popover notifications-popover">
              <div className="popover-heading">
                <strong>Notifications</strong>
                <button onClick={() => setNotifications((current) => current.map((item) => ({ ...item, unread: false })))}>Mark all read</button>
              </div>
              {!notifications.length && <p className="notifications-empty">No new notifications.</p>}
              {notifications.map((item) => (
                <button
                  key={item.id}
                  className={`notification-item ${item.unread ? 'unread' : ''}`}
                  onClick={() => {
                    setNotifications((current) => current.map((notification) => notification.id === item.id ? { ...notification, unread: false } : notification));
                    navigate(item.type === 'ticket' ? '/tickets' : '/');
                  }}
                >
                  <span className="notification-item-icon">{item.type === 'ticket' ? <Ticket size={17} /> : item.type === 'event' ? <CalendarDays size={17} /> : <UserRound size={17} />}</span>
                  <span><strong>{item.title}</strong><small>{item.text}</small><em>{item.time}</em></span>
                  {item.unread && <i />}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="topbar-divider" />
        <div className="popover-wrap">
          <button className="profile-button" onClick={() => { if (user) setProfileOpen(!profileOpen); else openAuth('login'); setNotificationsOpen(false); }}>
            <span className="avatar">{user ? initials(user.name) : <UserRound size={18} />}</span>
            <span className="profile-button-text"><strong>{user?.name?.split(' ')[0] || 'Log in'}</strong><small>{user ? 'View profile' : 'Welcome'}</small></span>
            <ChevronDown size={14} />
          </button>
          {profileOpen && user && (
            <div className="popover profile-popover">
              <div className="profile-popover-head"><strong>{user.name}</strong><span>{user.email}</span></div>
              <Link to="/profile"><UserRound size={17} />Your profile</Link>
              <Link to="/tickets"><Ticket size={17} />My tickets</Link>
              <Link to="/my-events"><CalendarDays size={17} />My events</Link>
              <button onClick={logout}><LogOut size={17} />Log out</button>
            </div>
          )}
        </div>
      </div>
      {mobileMenu && (
        <div className="mobile-menu-panel">
          <NavLink to="/">Discover</NavLink><NavLink to="/tickets">My tickets</NavLink>
          <NavLink to="/my-events">My events</NavLink><NavLink to="/create">Create event</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin">Admin dashboard</NavLink>}
          <NavLink to="/profile">Profile</NavLink>
          {user ? <button onClick={logout}>Log out</button> : <button onClick={() => openAuth('login')}>Log in</button>}
        </div>
      )}
    </header>
  );
}

function MobileNav() {
  const { user } = useApp();
  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <NavLink to="/" end><Compass size={21} /><span>Discover</span></NavLink>
      <NavLink to="/tickets"><Ticket size={21} /><span>Tickets</span></NavLink>
      <NavLink to="/create" className="mobile-create"><span><Plus size={25} /></span><small>Create</small></NavLink>
      <NavLink to="/my-events"><CalendarDays size={21} /><span>Events</span></NavLink>
      <NavLink to={user?.role === 'admin' ? '/admin' : '/profile'}>
        {user?.role === 'admin' ? <LayoutDashboard size={21} /> : <UserRound size={21} />}
        <span>{user?.role === 'admin' ? 'Admin' : 'Profile'}</span>
      </NavLink>
    </nav>
  );
}

function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle2 size={20} /> : toast.type === 'error' ? <AlertCircle size={20} /> : <Info size={20} />}
          <span>{toast.message}</span><button onClick={() => dismissToast(toast.id)} aria-label="Dismiss"><X size={16} /></button>
        </div>
      ))}
    </div>
  );
}

export default function Layout() {
  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Sidebar />
      <div className="app-main">
        <Header />
        <main id="main-content" className="main-content">
          <Outlet />
          <footer className="app-footer">
            <span>© 2026 Gatherly. Made for memorable moments.</span>
            <div><a href="mailto:hello@gatherly.app">Contact</a></div>
          </footer>
        </main>
      </div>
      <MobileNav /><AuthModal /><Toasts />
    </div>
  );
}
