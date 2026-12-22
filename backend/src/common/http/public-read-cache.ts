import { recordCacheStatus } from "./request-context";

export class PublicReadCache<T> {
  private value?: { data: T; expires: number };
  private pending?: Promise<T>;

  constructor(private readonly ttl: number) {}

  get(load: () => Promise<T>, usable: (data: T) => boolean): Promise<T> {
    if (this.value && this.value.expires > Date.now()) {
      recordCacheStatus("hit");
      return Promise.resolve(this.value.data);
    }
    if (this.pending) {
      recordCacheStatus("coalesced");
      return this.pending;
    }
    recordCacheStatus("miss");
    const pending = load().then(data => {
      if (this.pending === pending && usable(data)) this.value = { data, expires: Date.now() + this.ttl };
      return data;
    }).finally(() => {
      if (this.pending === pending) this.pending = undefined;
    });
    this.pending = pending;
    return pending;
  }

  invalidate() {
    this.value = undefined;
    this.pending = undefined;
  }
}
