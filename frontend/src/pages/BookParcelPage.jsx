import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

/**
 * Parcel Booking Page (/book).
 * Uses controlled inputs and computes estimated charge directly during render.
 */
export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('1');
  const [serviceType, setServiceType] = useState('standard');

  const [loadingHubs, setLoadingHubs] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedTrackingId, setBookedTrackingId] = useState('');

  // Fetch hubs from GET /api/v1/hubs on mount
  useEffect(() => {
    const fetchHubs = async () => {
      try {
        const res = await api.get('/hubs');
        const hubList = res.data.data || [];
        setHubs(hubList);
        const firstOperational = hubList.find((h) => h.isOperational);
        if (firstOperational) {
          setOriginHubId(firstOperational._id);
        } else if (hubList.length > 0) {
          setOriginHubId(hubList[0]._id);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load origin hubs.');
      } finally {
        setLoadingHubs(false);
      }
    };

    fetchHubs();
  }, []);

  // Derive estimated charge during render (not stored in separate state)
  const numericWeight = Number(weightKg) || 0;
  const baseCharge = 50 + 20 * numericWeight;
  const estimatedCharge = Math.round(
    serviceType === 'express' ? baseCharge * 1.5 : baseCharge
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedTrackingId('');
    setSubmitting(true);

    try {
      const response = await api.post(
        '/parcels',
        {
          originHubId,
          destinationCity,
          weightKg: Number(weightKg),
          serviceType,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      console.log('POST response:', response);

      setBookedTrackingId(response.data.data.trackingId);
      setDestinationCity('');
      setWeightKg('1');
      setServiceType('standard');
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.response?.data?.message || 'Failed to book parcel.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '640px' }}>
      <div className="page-header">
        <h1>Book a Parcel</h1>
        <p>Select an operational origin hub and enter parcel details.</p>
      </div>

      <div className="card">
        {error && <div className="alert alert-error">{error}</div>}

        {bookedTrackingId && (
          <div className="alert alert-success">
            Parcel booked successfully! Your Tracking ID is{' '}
            <strong>{bookedTrackingId}</strong>.
          </div>
        )}

        {loadingHubs ? (
          <div className="loading-state">Loading origin hubs...</div>
        ) : (
          <form onSubmit={handleSubmit} className="form-grid">
            <div className="form-group">
              <label htmlFor="originHubId">Origin Hub</label>
              <select
                id="originHubId"
                value={originHubId}
                onChange={(e) => setOriginHubId(e.target.value)}
                required
              >
                <option value="" disabled>
                  Select an origin hub
                </option>
                {hubs.map((hub) => (
                  <option key={hub._id} value={hub._id}>
                    {hub.name} — {hub.city} ({hub.pincode}){' '}
                    {!hub.isOperational ? '[Non-Operational]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="destinationCity">Destination City</label>
              <input
                id="destinationCity"
                type="text"
                value={destinationCity}
                onChange={(e) => setDestinationCity(e.target.value)}
                placeholder="e.g., Bengaluru"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="weightKg">Weight (kg, 0.1 – 30)</label>
              <input
                id="weightKg"
                type="number"
                step="0.1"
                min="0.1"
                max="30"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="serviceType">Service Type</label>
              <select
                id="serviceType"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
              >
                <option value="standard">Standard (Base Rate)</option>
                <option value="express">Express (1.5x Priority)</option>
              </select>
            </div>

            <div className="estimate-box">
              <div>
                <strong>Estimated Charge</strong>
                <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                  Formula: ₹50 + ₹20/kg {serviceType === 'express' ? '× 1.5 (Express)' : ''}
                </div>
              </div>
              <span className="estimate-value">₹{estimatedCharge}</span>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Booking Parcel...' : 'Confirm Booking'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
