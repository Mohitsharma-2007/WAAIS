import { EventEmitter } from 'events';

// Create a global event emitter for Narayan Telemetry
class NarayanEmitter extends EventEmitter { }
const emitter = new NarayanEmitter();

export default emitter;
