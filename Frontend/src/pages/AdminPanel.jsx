import { useState, useEffect, useContext } from 'react'
import { Link } from 'react-router-dom'
import { AuthContext } from '../App.jsx'

function AdminPanel() {
  const { setUser } = useContext(AuthContext)
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchUsers = async () => {
    try {
      const res = await fetch('/admin/users')
      const data = await res.json()
      if (data.success) {
        setUsers(data.data.users)
      } else {
        setError(data.error || 'Failed to fetch users')
      }
    } catch {
      setError('Failed to fetch users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  const handleBlock = async (userId, currentlyBlocked) => {
    try {
      const res = await fetch('/admin/users/block', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, isBlocked: !currentlyBlocked }),
      })
      const data = await res.json()
      if (data.success) {
        fetchUsers()
      } else {
        alert(data.error || 'Action failed')
      }
    } catch {
      alert('Action failed')
    }
  }

  const handleDelete = async (userId) => {
    if (!confirm('Are you sure you want to delete this user?')) return

    try {
      const res = await fetch('/admin/users/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      })
      const data = await res.json()
      if (data.success) {
        fetchUsers()
      } else {
        alert(data.error || 'Delete failed')
      }
    } catch {
      alert('Delete failed')
    }
  }

  const handleForceLogout = async (userId) => {
    try {
      const res = await fetch('/admin/users/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      })
      const data = await res.json()
      if (data.success) {
        alert(`Logged out. Sessions invalidated: ${data.data.sessionsInvalidated}`)
      } else {
        alert(data.error || 'Logout failed')
      }
    } catch {
      alert('Action failed')
    }
  }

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
        <h1>Admin Panel</h1>
        <div className="nav-links">
          <Link to="/dashboard">Dashboard</Link>
          <button className="btn btn-danger btn-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>

      {error && <p className="error-msg">{error}</p>}

      {loading ? (
        <p>Loading users...</p>
      ) : users.length === 0 ? (
        <p>No members found.</p>
      ) : (
        <ul className="user-list">
          {users.map((u) => (
            <li key={u._id} className="user-item">
              <div className="user-info">
                <span>{u.username} {u.isBlocked && '(Blocked)'}</span>
                <span>{u.email}</span>
              </div>
              <div className="user-actions">
                <button
                  className="btn btn-sm"
                  onClick={() => handleBlock(u._id, u.isBlocked)}
                >
                  {u.isBlocked ? 'Unblock' : 'Block'}
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => handleForceLogout(u._id)}
                >
                  Force Logout
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDelete(u._id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default AdminPanel
