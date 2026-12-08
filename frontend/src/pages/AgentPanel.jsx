import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

const NEXT_STATUS = {
  booked: 'in-transit',
  'in-transit': 'out-for-delivery',
  'out-for-delivery': 'delivered',
};

/**
 * Agent Panel (/agent) — Lazy-loaded via React.lazy and Suspense.
 * Allows agents/admins to advance parcel statuses forward and toggle hub operational state.
 */
export default function AgentPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [hubs, setHubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => {
    const fetchAgentData = async () => {
      setLoading(true);
      setError('');
      try {
        const [parcelsRes, hubsRes] = await Promise.all([
          api.get('/parcels', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          api.get('/hubs'),
        ]);
        setParcels(parcelsRes.data.data || []);
        setHubs(hubsRes.data.data || []);
      } catch (err) {
        if (err.response?.status === 401) {
          logout();
          navigate('/');
          return;
        }
        setError(err.response?.data?.message || 'Failed to load agent dashboard.');
      } finally {
        setLoading(false);
      }
    };

    fetchAgentData();
  }, [token, logout, navigate]);

  const handleAdvanceStatus = async (parcelId, nextStatus) => {
    setError('');
    setActionMsg('');
    try {
      const res = await api.patch(
        `/parcels/${parcelId}/status`,
        { status: nextStatus },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const updated = res.data.data;
      setParcels((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
      setActionMsg(`Updated ${updated.trackingId} to "${updated.status}".`);
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.response?.data?.message || 'Failed to update parcel status.');
    }
  };

  const handleToggleHub = async (hub) => {
    setError('');
    setActionMsg('');
    try {
      const res = await api.patch(
        `/hubs/${hub._id}`,
        { isOperational: !hub.isOperational },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const updatedHub = res.data.data;
      setHubs((prev) => prev.map((h) => (h._id === updatedHub._id ? updatedHub : h)));
      setActionMsg(
        `Hub "${updatedHub.name}" is now ${
          updatedHub.isOperational ? 'Operational' : 'Non-Operational'
        } (cache invalidated).`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update hub.');
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1>Agent Operations Panel</h1>
        <p>Manage forward-only parcel status transitions and hub availability.</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {actionMsg && <div className="alert alert-success">{actionMsg}</div>}

      {loading ? (
        <div className="card loading-state">Loading agent operations data...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card">
            <h2 style={{ marginBottom: '1rem', fontSize: '1.2rem' }}>
              All Shipments ({parcels.length})
            </h2>
            {parcels.length === 0 ? (
              <div className="empty-state">No parcels booked yet.</div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Tracking ID</th>
                      <th>Customer</th>
                      <th>Origin Hub</th>
                      <th>Destination</th>
                      <th>Service</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parcels.map((parcel) => {
                      const next = NEXT_STATUS[parcel.status];
                      return (
                        <tr key={parcel._id}>
                          <td className="tracking-id">{parcel.trackingId}</td>
                          <td>{parcel.customerId?.name || 'N/A'}</td>
                          <td>{parcel.originHubId?.name || 'N/A'}</td>
                          <td>{parcel.destinationCity}</td>
                          <td>{parcel.serviceType}</td>
                          <td>
                            <span className={`badge badge-${parcel.status}`}>
                              {parcel.status}
                            </span>
                          </td>
                          <td>
                            {next ? (
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                                onClick={() => handleAdvanceStatus(parcel._id, next)}
                              >
                                Move to {next}
                              </button>
                            ) : (
                              <span style={{ color: '#64748b', fontSize: '0.8rem' }}>
                                Terminal state
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginBottom: '1rem', fontSize: '1.2rem' }}>
              Courier Hubs ({hubs.length})
            </h2>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Hub Name</th>
                    <th>City</th>
                    <th>Pincode</th>
                    <th>Operational</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {hubs.map((hub) => (
                    <tr key={hub._id}>
                      <td>{hub.name}</td>
                      <td>{hub.city}</td>
                      <td>{hub.pincode}</td>
                      <td>
                        <span
                          className={`badge ${
                            hub.isOperational ? 'badge-delivered' : 'badge-cancelled'
                          }`}
                        >
                          {hub.isOperational ? 'Operational' : 'Non-Operational'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                          onClick={() => handleToggleHub(hub)}
                        >
                          Toggle Status
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
