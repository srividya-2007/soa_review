import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import {
  LayoutDashboard, Zap, ShoppingCart, FileText, BookOpen,
  User, Radio, Shield, LogOut
} from 'lucide-react'

interface NavItemProps {
  to: string
  icon: React.ReactNode
  label: string
}

function NavItem({ to, icon, label }: NavItemProps) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
    >
      {icon}
      {label}
    </NavLink>
  )
}

export default function Sidebar() {
  const { fullName, role, logout } = useAuthStore()
  const navigate = useNavigate()

  const initials = fullName
    ? fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : 'P'

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <h1>ProsumeX</h1>
        <span>Peer Energy Trading</span>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section-label">Overview</div>
        <NavItem to="/dashboard" icon={<LayoutDashboard size={18} />} label="Dashboard" />

        <div className="nav-section-label">Market</div>
        <NavItem to="/listings" icon={<Zap size={18} />} label="Energy Listings" />
        <NavItem to="/orders" icon={<ShoppingCart size={18} />} label="Buy Orders" />

        <div className="nav-section-label">Finance</div>
        <NavItem to="/settlements" icon={<FileText size={18} />} label="Settlements" />
        <NavItem to="/ledger" icon={<BookOpen size={18} />} label="Ledger" />

        <div className="nav-section-label">Account</div>
        <NavItem to="/profile" icon={<User size={18} />} label="Profile" />
        <NavItem to="/telemetry" icon={<Radio size={18} />} label="Telemetry" />

        {role === 'ADMIN' && (
          <>
            <div className="nav-section-label">Admin</div>
            <NavItem to="/admin" icon={<Shield size={18} />} label="Admin Dashboard" />
          </>
        )}
      </nav>

      <div className="sidebar-footer">
        <div className="user-badge">
          <div className="avatar">{initials}</div>
          <div className="user-info">
            <div className="user-name">{fullName ?? 'Prosumer'}</div>
            <div className="user-role">{role ?? 'PROSUMER'}</div>
          </div>
          <button
            onClick={handleLogout}
            className="btn btn-icon btn-secondary"
            title="Logout"
            style={{ marginLeft: 'auto' }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  )
}
