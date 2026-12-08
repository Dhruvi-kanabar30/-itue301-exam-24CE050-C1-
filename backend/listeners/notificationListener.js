const parcelEvents = require('../events/parcelEvents');

/**
 * Helper to simulate an asynchronous delay (e.g., external SMS gateway call).
 * @param {number} ms - Duration in milliseconds
 * @returns {Promise<void>}
 */
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Registers event listeners for parcel lifecycle notifications.
 * Runs asynchronously in the background so HTTP responses are not blocked.
 */
const registerNotificationListeners = () => {
  parcelEvents.on('parcel-booked', async (payload) => {
    try {
      const { trackingId, destinationCity, email } = payload || {};
      const startTime = new Date().toISOString();
      console.log(
        `[NOTIFY] start | ${startTime} | Sending SMS/Email for ${trackingId} to ${email} (Destination: ${destinationCity})`
      );

      // Simulate a 2-second SMS notification delay
      await delay(2000);

      const doneTime = new Date().toISOString();
      console.log(
        `[NOTIFY] done  | ${doneTime} | Notification delivered for ${trackingId}`
      );
    } catch (err) {
      // Catch all errors so a failed notification never crashes the server
      console.error('[NOTIFY] error | Failed to process notification:', err.message);
    }
  });
};

module.exports = { registerNotificationListeners };
