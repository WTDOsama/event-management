import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import Layout from './components/Layout';
import Discover from './pages/Discover';
import EventDetails from './pages/EventDetails';
import Tickets from './pages/Tickets';
import CreateEvent from './pages/CreateEvent';
import MyEvents from './pages/MyEvents';
import Admin from './pages/Admin';
import Profile from './pages/Profile';
import { useApp } from './context/AppContext';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  return null;
}

function NotFound() {
  return <div className="empty-state page-container not-found"><div className="empty-state-icon"><Compass size={32} /></div><span className="page-eyebrow">404 · WRONG TURN</span><h1>Let’s get you back to the good stuff.</h1><p>The page you’re looking for doesn’t exist, but there are plenty of great events to discover.</p><Link to="/" className="button button-primary"><ArrowLeft size={17} />Back to discover</Link></div>;
}

export default function App() {
  const { loading } = useApp();
  return <><ScrollToTop />{loading ? <div className="app-loading"><span className="logo-mark">G</span><div className="spinner dark" /><p>Loading your Gatherly experience…</p></div> : <Routes><Route element={<Layout />}><Route index element={<Discover />} /><Route path="events/:id" element={<EventDetails />} /><Route path="tickets" element={<Tickets />} /><Route path="create" element={<CreateEvent />} /><Route path="my-events" element={<MyEvents />} /><Route path="admin" element={<Admin />} /><Route path="profile" element={<Profile />} /><Route path="*" element={<NotFound />} /></Route></Routes>}</>;
}
