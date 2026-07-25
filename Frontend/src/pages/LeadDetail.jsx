import { useEffect, useState, useContext } from 'react'
import { useParams, Link } from 'react-router-dom'
import { AuthContext } from '../App.jsx'

const LEAD_STATUS_TRANSITIONS = {
  NEW: ["CONTACTED"],
  CONTACTED: ["QUALIFIED", "LOST"],
  QUALIFIED: ["PROPOSAL_SENT", "LOST"],
  PROPOSAL_SENT: ["WON", "LOST"],
  WON: [],
  LOST: [],
};

function LeadDetail() {
  const { id } = useParams()
  const { user } = useContext(AuthContext)
  const [lead, setLead] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Search & assignment state
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [searchLoading, setSearchLoading] = useState(false)
  const [assignLoading, setAssignLoading] = useState(false)

  // Status update state
  const [statusLoading, setStatusLoading] = useState(false)

  // Notes & Activities state
  const [notes, setNotes] = useState([])
  const [activities, setActivities] = useState([])
  const [newNoteText, setNewNoteText] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)

  const fetchNotes = async () => {
    try {
      const res = await fetch(`/api/leads/${id}/notes`)
      const data = await res.json()
      if (data.success) {
        setNotes(data.data)
      }
    } catch (err) {
      console.error('Error fetching notes:', err)
    }
  }

  const fetchActivities = async () => {
    try {
      const res = await fetch(`/api/leads/${id}/activities`)
      const data = await res.json()
      if (data.success) {
        setActivities(data.data)
      }
    } catch (err) {
      console.error('Error fetching activities:', err)
    }
  }

  const handleStatusUpdate = async (selectedStatus) => {
    setStatusLoading(true)
    try {
      const res = await fetch(`/api/leads/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: selectedStatus }),
      })
      const data = await res.json()
      if (data.success) {
        setLead(data.data)
        alert('Lead status updated successfully!')
        fetchActivities() // refresh trail
      } else {
        alert(data.error || 'Failed to update status')
      }
    } catch {
      alert('Error updating status')
    } finally {
      setStatusLoading(false)
    }
  }

  const fetchLead = async () => {
    try {
      const res = await fetch(`/api/leads/${id}`)
      const data = await res.json()
      if (data.success) {
        setLead(data.data)
      } else {
        setError(data.error || 'Failed to fetch lead details')
      }
    } catch {
      setError('Something went wrong while fetching lead details')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLead()
    fetchNotes()
    fetchActivities()
  }, [id])

  const handleSearch = async (e) => {
    e.preventDefault()
    if (!searchQuery.trim()) return

    setSearchLoading(true)
    try {
      const res = await fetch(`/api/users/search?query=${encodeURIComponent(searchQuery)}`)
      const data = await res.json()
      if (data.success) {
        setSearchResults(data.data)
        if (data.data.length > 0) {
          setSelectedMemberId(data.data[0]._id)
        } else {
          setSelectedMemberId('')
        }
      } else {
        alert(data.error || 'Failed to search members')
      }
    } catch {
      alert('Error searching members')
    } finally {
      setSearchLoading(false)
    }
  }

  const handleAssign = async (e) => {
    e.preventDefault()
    if (!selectedMemberId) return

    setAssignLoading(true)
    try {
      const res = await fetch(`/api/leads/${id}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedTo: selectedMemberId }),
      })
      const data = await res.json()
      if (data.success) {
        setLead(data.data)
        alert('Lead assigned successfully!')
        fetchActivities()
      } else {
        alert(data.error || 'Assignment failed')
      }
    } catch {
      alert('Error assigning lead')
    } finally {
      setAssignLoading(false)
    }
  }

  const handlePostNote = async (e) => {
    e.preventDefault()
    if (!newNoteText.trim()) return

    setNoteLoading(true)
    try {
      const res = await fetch(`/api/leads/${id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: newNoteText }),
      })
      const data = await res.json()
      if (data.success) {
        setNewNoteText('')
        fetchNotes()
        fetchActivities()
      } else {
        alert(data.error || 'Failed to add note')
      }
    } catch {
      alert('Error adding note')
    } finally {
      setNoteLoading(false)
    }
  }

  if (loading) {
    return <div className="loading">Loading lead details...</div>
  }

  if (error) {
    return (
      <div className="page">
        <p className="error-msg">{error}</p>
        <p className="link">
          <Link to="/dashboard">Back to Dashboard</Link>
        </p>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Lead Details</h1>
        <div className="nav-links">
          <Link to="/dashboard">Back to Dashboard</Link>
        </div>
      </div>

      {lead && (
        <div>
          <div className="info-card" style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem', borderBottom: '1px solid #eee', paddingBottom: '0.75rem' }}>
              <h2 style={{ fontSize: '1.4rem' }}>{lead.name}</h2>
              <span style={{
                padding: '0.3rem 0.6rem',
                borderRadius: '4px',
                fontSize: '0.85rem',
                fontWeight: 'bold',
                background: '#e0f7fa',
                color: '#006064'
              }}>{lead.status}</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.95rem' }}>
              <p><strong>Email:</strong> {lead.email}</p>
              <p><strong>Phone:</strong> {lead.phone}</p>
              {lead.company && <p><strong>Company:</strong> {lead.company}</p>}
              {lead.message && (
                <div style={{ marginTop: '0.5rem', background: '#f9f9f9', padding: '0.75rem', borderRadius: '4px', borderLeft: '3px solid #ddd' }}>
                  <strong>Message:</strong>
                  <p style={{ marginTop: '0.25rem', whiteSpace: 'pre-wrap', color: '#555' }}>{lead.message}</p>
                </div>
              )}
              
              <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #eee', fontSize: '0.85rem', color: '#666' }}>
                <p><strong>Assigned To:</strong> {lead.assignedTo?.username || 'Unassigned'} ({lead.assignedTo?.email || 'N/A'})</p>
                <p><strong>Created By:</strong> {lead.createdBy?.username || 'Guest'} ({lead.createdBy?.email || 'N/A'})</p>
                <p><strong>Created At:</strong> {new Date(lead.createdAt).toLocaleString()}</p>
                <p><strong>Updated At:</strong> {new Date(lead.updatedAt).toLocaleString()}</p>
              </div>

              {user && (user.role === 'ADMIN' || lead.assignedTo?._id === user._id) && (() => {
                const allowedNextStatuses = LEAD_STATUS_TRANSITIONS[lead.status] || [];
                return (
                  <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #eee' }}>
                    <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.9rem', fontWeight: '500' }}>Update Status</label>
                    {allowedNextStatuses.length === 0 ? (
                      <p style={{ fontSize: '0.9rem', color: '#666', fontStyle: 'italic' }}>Status finalized ({lead.status}). No further transitions allowed.</p>
                    ) : (
                      <select
                        value={lead.status}
                        onChange={(e) => handleStatusUpdate(e.target.value)}
                        disabled={statusLoading}
                        style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd', width: '200px' }}
                      >
                        <option value={lead.status}>{lead.status}</option>
                        {allowedNextStatuses.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Admin Assignment Section */}
          {user && user.role === 'ADMIN' && !lead.assignedTo && (
            <div className="info-card">
              <h3>Assign Lead</h3>
              
              <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.5rem', margin: '1rem 0' }}>
                <input
                  type="text"
                  placeholder="Search members by username or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ flex: 1, padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd' }}
                />
                <button className="btn" type="submit" disabled={searchLoading} style={{ width: 'auto', marginTop: 0 }}>
                  {searchLoading ? 'Searching...' : 'Search'}
                </button>
              </form>

              {searchResults.length > 0 ? (
                <form onSubmit={handleAssign}>
                  <div className="form-group">
                    <label>Select Member</label>
                    <select
                      value={selectedMemberId}
                      onChange={(e) => setSelectedMemberId(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.8rem', border: '1px solid #ddd', borderRadius: '4px' }}
                    >
                      {searchResults.map((m) => (
                        <option key={m._id} value={m._id}>
                          {m.name} ({m.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button className="btn" type="submit" disabled={assignLoading}>
                    {assignLoading ? 'Assigning...' : 'Assign Lead'}
                  </button>
                </form>
              ) : (
                searchQuery && !searchLoading && <p style={{ fontSize: '0.9rem', color: '#666' }}>No members found. Try a different query.</p>
              )}
            </div>
          )}
          {/* Notes Section */}
          {user && (user.role === 'ADMIN' || lead.assignedTo?._id === user._id) && (
            <div className="info-card" style={{ marginTop: '1.5rem' }}>
              <h3>Lead Notes</h3>

              {/* Add Note Form */}
              <form onSubmit={handlePostNote} style={{ marginTop: '1rem', marginBottom: '1.5rem' }}>
                <div className="form-group">
                  <textarea
                    placeholder="Type note content..."
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    required
                    rows={3}
                    style={{ width: '100%', padding: '0.6rem 0.8rem', border: '1px solid #ddd', borderRadius: '4px', resize: 'vertical' }}
                  />
                </div>
                <button className="btn" type="submit" disabled={noteLoading} style={{ width: 'auto', marginTop: 0 }}>
                  {noteLoading ? 'Adding Note...' : 'Add Note'}
                </button>
              </form>

              {/* Notes List */}
              {notes.length === 0 ? (
                <p style={{ fontSize: '0.9rem', color: '#666' }}>No notes added yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {notes.map((n) => (
                    <div key={n._id} style={{ background: '#fcfcfc', border: '1px solid #eee', padding: '0.75rem', borderRadius: '6px' }}>
                      <p style={{ fontSize: '0.95rem', whiteSpace: 'pre-wrap' }}>{n.text}</p>
                      <p style={{ fontSize: '0.75rem', color: '#888', marginTop: '0.4rem' }}>
                        By {n.createdBy?.username || 'Unknown'} on {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Activity Trail Section */}
          {user && (user.role === 'ADMIN' || lead.assignedTo?._id === user._id) && (
            <div className="info-card" style={{ marginTop: '1.5rem' }}>
              <h3>Activity Trail</h3>
              
              {activities.length === 0 ? (
                <p style={{ fontSize: '0.9rem', color: '#666', marginTop: '1rem' }}>No activity logged yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
                  {activities.map((a) => (
                    <div key={a._id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', paddingBottom: '0.5rem', borderBottom: '1px dashed #eee' }}>
                      <div>
                        <strong style={{ color: '#4a90d9', marginRight: '0.5rem' }}>[{a.type}]</strong>
                        <span>{a.description}</span>
                      </div>
                      <span style={{ color: '#999', fontSize: '0.75rem' }}>
                        {a.performedBy?.username || 'Guest'} @ {new Date(a.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default LeadDetail
