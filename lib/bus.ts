import { EventEmitter } from "node:events";

// In-process pub/sub that feeds the Server-Sent Events stream (/api/stream).
// For multi-instance deployments swap this for Redis pub/sub (see docs/DEPLOYMENT.md).
const g = globalThis as unknown as { __ksrBus?: EventEmitter };
export const bus: EventEmitter = g.__ksrBus || (g.__ksrBus = new EventEmitter());
bus.setMaxListeners(1000);
