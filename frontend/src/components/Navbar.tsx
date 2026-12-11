import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-white/20 text-white' : 'text-indigo-100 hover:bg-white/10 hover:text-white'
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-fuchsia-600 shadow-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-white">
          <span aria-hidden>🎟️</span> Ticketly
        </Link>

        {user && (
          <button className="rounded-md p-2 text-white sm:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
            ☰
          </button>
        )}

        {user && (
          <nav className={`${open ? 'flex' : 'hidden'} absolute left-0 right-0 top-14 z-30 flex-col gap-1 bg-indigo-700 p-3 sm:static sm:flex sm:flex-row sm:items-center sm:bg-transparent sm:p-0`} onClick={() => setOpen(false)}>
            <NavLink to="/" end className={linkClass}>Events</NavLink>
            <NavLink to="/bookings" className={linkClass}>My bookings</NavLink>
            {user.role === 'admin' && <NavLink to="/admin" className={linkClass}>Manage events</NavLink>}
            <span className="hidden px-2 text-sm text-indigo-100 sm:inline">Hi, {user.name.split(' ')[0]}</span>
            <button onClick={handleLogout} className="rounded-md bg-white/15 px-3 py-2 text-left text-sm font-medium text-white hover:bg-white/25">
              Log out
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
