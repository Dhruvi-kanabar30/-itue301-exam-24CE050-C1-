const EventEmitter = require('events');

/**
 * Custom EventEmitter class for parcel lifecycle events.
 * Exporting a single shared instance ensures emitters and listeners
 * communicate through the same event bus across the application.
 */
class ParcelEventEmitter extends EventEmitter {}

const parcelEvents = new ParcelEventEmitter();

module.exports = parcelEvents;
