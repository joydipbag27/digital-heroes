import { useContext } from 'react'
import { Link } from 'react-router-dom'
import { AuthContext } from '../App.jsx'

function Dashboard() {
  const { user, setUser } = useContext(AuthContext)

  const handleLogout = async () => {
    try {
      await fetch('/auth/logout', { method: 'POST' })
      setUser(null)
    } catch {
      alert('Logout failed')
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Dashboard</h1>
        <div className="nav-links">
          <Link to="/leads">Submit a Lead</Link>
          {user.role === 'ADMIN' && <Link to="/admin">Admin Panel</Link>}
          <button className="btn btn-danger btn-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
      <div className="info-card">
        <p><strong>Name:</strong> {user.username}</p>
        <p><strong>Email:</strong> {user.email}</p>
        <p><strong>Role:</strong> {user.role}</p>
      </div>
    </div>
  )
}

export default Dashboard
