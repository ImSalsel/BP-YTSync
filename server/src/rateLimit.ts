/** Token bucket: allows `capacity` actions per `windowMs`, refilling continuously. */
export class RateLimiter {
  private tokens: number;
  private updatedAt: number;

  constructor(
    private readonly capacity: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now
  ) {
    this.tokens = capacity;
    this.updatedAt = now();
  }

  take(): boolean {
    const now = this.now();
    const refill = ((now - this.updatedAt) / this.windowMs) * this.capacity;
    this.tokens = Math.min(this.capacity, this.tokens + refill);
    this.updatedAt = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

/** One limiter per key (e.g. per user), created lazily. */
export class RateLimiterMap {
  private readonly limiters = new Map<string, RateLimiter>();

  constructor(
    private readonly capacity: number,
    private readonly windowMs: number
  ) {}

  take(key: string): boolean {
    let limiter = this.limiters.get(key);
    if (!limiter) {
      // Avoid unbounded growth on long running servers.
      if (this.limiters.size > 10_000) this.limiters.clear();
      limiter = new RateLimiter(this.capacity, this.windowMs);
      this.limiters.set(key, limiter);
    }
    return limiter.take();
  }
}
