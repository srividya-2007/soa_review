import { useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../../store/authStore'
import { authApi } from '../../api'
import {
  LayoutDashboard, Zap, ShoppingCart, FileText, BookOpen,
  User, Radio, Shield, LogOut, ShoppingBag,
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

const ROLE_LABEL: Record<string, string> = {
  PROSUMER: 'Energy Producer',
  CONSUMER: 'Energy Buyer',
  ADMIN: 'System Admin',
}

export default function Sidebar() {
  const { fullName, role, isAuthenticated, setFullName, logout } = useAuthStore()
  const navigate = useNavigate()

  const { data: me } = useQuery({
    queryKey: ['auth-me'],
    queryFn: authApi.me,
    enabled: isAuthenticated && !fullName,
  })

  useEffect(() => {
    if (me?.fullName && !fullName) {
      setFullName(me.fullName)
    }
  }, [me, fullName, setFullName])

  const displayName = fullName || me?.fullName || 'User'

  const initials = displayName !== 'User'
    ? displayName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
    : role?.[0] ?? 'U'

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <aside className="sidebar">
      {/* Branding */}
      <div className="sidebar-logo">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            background: 'rgba(255,255,255,0.2)', borderRadius: '8px',
            padding: '6px', display: 'flex',
          }}>
            <Zap size={18} color="#fff" fill="#fff" />
          </div>
          <h1 style={{ fontSize: '1.4rem', margin: 0 }}>ProsumeX</h1>
        </div>
        <span>P2P Energy Trading Platform</span>
      </div>

      <nav className="sidebar-nav">
        {/* PROSUMER navigation */}
        {role === 'PROSUMER' && (
          <>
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
          </>
        )}

        {/* CONSUMER navigation */}
        {role === 'CONSUMER' && (
          <>
            <div className="nav-section-label">Overview</div>
            <NavItem to="/consumer" icon={<ShoppingBag size={18} />} label="Dashboard" />

            <div className="nav-section-label">Finance</div>
            <NavItem to="/settlements" icon={<FileText size={18} />} label="Settlements" />
            <NavItem to="/ledger" icon={<BookOpen size={18} />} label="Ledger" />

            <div className="nav-section-label">Account</div>
            <NavItem to="/profile" icon={<User size={18} />} label="Profile" />
          </>
        )}

        {/* ADMIN navigation */}
        {role === 'ADMIN' && (
          <>
            <div className="nav-section-label">Admin</div>
            <NavItem to="/admin" icon={<Shield size={18} />} label="Admin Dashboard" />

            <div className="nav-section-label">Finance</div>
            <NavItem to="/settlements" icon={<FileText size={18} />} label="Settlements" />
            <NavItem to="/ledger" icon={<BookOpen size={18} />} label="Ledger" />

            <div className="nav-section-label">Account</div>
            <NavItem to="/profile" icon={<User size={18} />} label="Profile" />
          </>
        )}
      </nav>

      <div className="sidebar-footer">
        <div className="user-badge">
          <div className="avatar">{initials}</div>
          <div className="user-info">
            <div className="user-name">{displayName}</div>
            <div className="user-role">{ROLE_LABEL[role ?? ''] ?? role ?? 'Unknown'}</div>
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
