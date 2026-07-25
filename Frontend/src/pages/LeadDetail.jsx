import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'

function LeadDetail() {
  const { id } = useParams()
  const [lead, setLead] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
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

    fetchLead()
  }, [id])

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
        <div className="info-card">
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
          </div>
        </div>
      )}
    </div>
  )
}

export default LeadDetail
