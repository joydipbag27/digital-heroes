import { useContext, useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AuthContext } from '../App.jsx'

function Dashboard() {
  const { user, setUser } = useContext(AuthContext)
  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  })

  const fetchLeads = async () => {
    setLoading(true)
    setError('')
    try {
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        ...(status && { status }),
        ...(search && { search }),
      })
      const res = await fetch(`/api/leads?${queryParams.toString()}`)
      const data = await res.json()

      if (data.success) {
        setLeads(data.data)
        if (data.pagination) {
          setPagination(data.pagination)
        }
      } else {
        setError(data.error || 'Failed to fetch leads')
      }
    } catch {
      setError('Something went wrong while fetching leads')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLeads()
  }, [page, status, search])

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

      <div className="info-card" style={{ marginBottom: '2rem' }}>
        <p><strong>Name:</strong> {user.username}</p>
        <p><strong>Email:</strong> {user.email}</p>
        <p><strong>Role:</strong> {user.role}</p>
      </div>

      <div className="leads-section">
        <h2>Leads</h2>

        {/* Filters */}
        <div style={{ display: 'flex', gap: '1rem', margin: '1rem 0', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="Search name, email, company..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1) // Reset to first page on search change
            }}
            style={{ flex: 1, minWidth: '200px', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd' }}
          />

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(1) // Reset to first page on filter change
            }}
            style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd' }}
          >
            <option value="">All Statuses</option>
            <option value="NEW">New</option>
            <option value="CONTACTED">Contacted</option>
            <option value="QUALIFIED">Qualified</option>
            <option value="PROPOSAL_SENT">Proposal Sent</option>
            <option value="WON">Won</option>
            <option value="LOST">Lost</option>
          </select>
        </div>

        {error && <p className="error-msg">{error}</p>}

        {loading ? (
          <p>Loading leads...</p>
        ) : leads.length === 0 ? (
          <p>No leads found.</p>
        ) : (
          <div>
            <ul className="user-list">
              {leads.map((l) => (
                <li key={l._id} className="user-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <strong>
                      <Link to={`/leads/${l._id}`} style={{ color: '#4a90d9', textDecoration: 'none' }}>
                        {l.name}
                      </Link>
                    </strong>
                    <span style={{
                      padding: '0.2rem 0.5rem',
                      borderRadius: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 'bold',
                      background: l.status === 'NEW' ? '#e0f7fa' : '#f5f5f5',
                      color: l.status === 'NEW' ? '#006064' : '#333'
                    }}>{l.status}</span>
                  </div>
                  <div style={{ fontSize: '0.9rem', color: '#666' }}>
                    <p>Email: {l.email} | Phone: {l.phone}</p>
                    {l.company && <p>Company: {l.company}</p>}
                    {l.message && <p>Message: {l.message}</p>}
                    <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                      Created by: {l.createdBy?.username || 'Guest'} | Assigned to: {l.assignedTo?.username || 'Unassigned'}
                    </p>
                    {user.role === 'ADMIN' && (
                      <div style={{ marginTop: '0.3rem' }}>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={async () => {
                            if (!confirm('Delete this lead permanently?')) return
                            try {
                              const res = await fetch(`/api/leads/${l._id}`, { method: 'DELETE' })
                              const data = await res.json()
                              if (data.success) {
                                setLeads((prev) => prev.filter((lead) => lead._id !== l._id))
                              } else {
                                alert(data.error || 'Delete failed')
                              }
                            } catch {
                              alert('Error deleting lead')
                            }
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {/* Pagination Controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem' }}>
              <button
                className="btn btn-sm"
                onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                disabled={!pagination.hasPreviousPage}
                style={{ width: 'auto' }}
              >
                Previous
              </button>
              <span>Page {pagination.page} of {pagination.totalPages}</span>
              <button
                className="btn btn-sm"
                onClick={() => setPage((prev) => prev + 1)}
                disabled={!pagination.hasNextPage}
                style={{ width: 'auto' }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Dashboard
