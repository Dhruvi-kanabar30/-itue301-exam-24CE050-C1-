import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import ParcelCard from '../components/ParcelCard';

/**
 * Customer's Parcels Page (/my-parcels).
 * Fetches parcels via GET /api/v1/parcels/my, supports client-side status filtering,
 * and updates state in-place after cancelling a parcel without refetching.
 */
export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    const fetchMyParcels = async () => {
      setLoading(true);
      setError('');

      try {
        const res = await api.get('/parcels/my', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        setParcels(res.data.data || []);
      } catch (err) {
        if (err.response?.status === 401) {
          logout();
          navigate('/');
          return;
        }
        setError(err.response?.data?.message || 'Failed to fetch your parcels.');
      } finally {
        setLoading(false);
      }
    };

    fetchMyParcels();
  }, [token, logout, navigate]);

  const handleCancel = async (parcelId) => {
    setError('');
    try {
      const res = await api.patch(
        `/parcels/${parcelId}/cancel`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const updatedParcel = res.data.data;
      // Update state directly from response without refetching
      setParcels((prev) =>
        prev.map((p) => (p._id === updatedParcel._id ? updatedParcel : p))
      );
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.response?.data?.message || 'Failed to cancel parcel.');
    }
  };

  // Client-side status filtering without extra API calls
  const filteredParcels =
    statusFilter === 'all'
      ? parcels
      : parcels.filter((p) => p.status === statusFilter);

  return (
    <div className="container">
      <div className="page-header">
        <h1>My Parcels</h1>
        <p>Track your shipments or cancel booked parcels before dispatch.</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="filter-bar">
        <div>
          <strong>Showing {filteredParcels.length}</strong> of {parcels.length} parcels
        </div>
        <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="statusFilter">Filter by Status:</label>
          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All</option>
            <option value="booked">Booked</option>
            <option value="in-transit">In-Transit</option>
            <option value="out-for-delivery">Out for Delivery</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card loading-state">Loading your parcels...</div>
      ) : filteredParcels.length === 0 ? (
        <div className="card empty-state">
          No parcels found{statusFilter !== 'all' ? ` with status "${statusFilter}"` : ''}.
        </div>
      ) : (
        <div className="parcel-grid">
          {filteredParcels.map((parcel) => (
            <ParcelCard
              key={parcel._id}
              trackingId={parcel.trackingId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
              onCancel={() => handleCancel(parcel._id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
