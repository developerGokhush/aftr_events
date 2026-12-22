"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicReadCache = void 0;
const request_context_1 = require("./request-context");
class PublicReadCache {
    ttl;
    value;
    pending;
    constructor(ttl) {
        this.ttl = ttl;
    }
    get(load, usable) {
        if (this.value && this.value.expires > Date.now()) {
            (0, request_context_1.recordCacheStatus)("hit");
            return Promise.resolve(this.value.data);
        }
        if (this.pending) {
            (0, request_context_1.recordCacheStatus)("coalesced");
            return this.pending;
        }
        (0, request_context_1.recordCacheStatus)("miss");
        const pending = load().then(data => {
            if (this.pending === pending && usable(data))
                this.value = { data, expires: Date.now() + this.ttl };
            return data;
        }).finally(() => {
            if (this.pending === pending)
                this.pending = undefined;
        });
        this.pending = pending;
        return pending;
    }
    invalidate() {
        this.value = undefined;
        this.pending = undefined;
    }
}
exports.PublicReadCache = PublicReadCache;
//# sourceMappingURL=public-read-cache.js.map