/**
 * Displays a single parcel's details, status badge, EXPRESS tag (if applicable),
 * and a Cancel button strictly for parcels with status === 'booked'.
 */
export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
}) {
  return (
    <div className="card parcel-card">
      <div>
        <div className="parcel-card-header">
          <span className="tracking-id">{trackingId}</span>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {serviceType === 'express' && (
              <span className="badge badge-express">EXPRESS</span>
            )}
            <span className={`badge badge-${status}`}>{status}</span>
          </div>
        </div>

        <div className="parcel-meta" style={{ marginTop: '0.85rem' }}>
          <div>
            <strong>Destination:</strong> {destinationCity}
          </div>
          <div>
            <strong>Weight:</strong> {weightKg} kg
          </div>
          <div>
            <strong>Service:</strong> {serviceType}
          </div>
          <div>
            <strong>Charge:</strong> ₹{charge}
          </div>
        </div>
      </div>

      {status === 'booked' && onCancel && (
        <button
          type="button"
          className="btn btn-danger"
          onClick={onCancel}
          style={{ width: '100%' }}
        >
          Cancel Parcel
        </button>
      )}
    </div>
  );
}
