import type { Clock } from "../core/ports/index.js";

export class SystemClock implements Clock {
  now(): string {
    return new Date().toISOString();
  }
}
