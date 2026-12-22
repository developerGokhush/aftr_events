"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActionRedirect = void 0;
exports.recordCacheStatus = recordCacheStatus;
exports.requestCacheStatus = requestCacheStatus;
exports.withSession = withSession;
exports.cookies = cookies;
exports.actionEffects = actionEffects;
exports.redirect = redirect;
exports.revalidatePath = revalidatePath;
const node_async_hooks_1 = require("node:async_hooks");
const cookie_1 = require("cookie");
const aftr_service_auth_1 = require("../../shared/aftr-service-auth");
class RequestCookies {
    values;
    changes = [];
    constructor(header) {
        this.values = Object.fromEntries(Object.entries((0, cookie_1.parse)(header)).filter(([name]) => (0, aftr_service_auth_1.aftrSessionCookie)(name)));
    }
    get(name) {
        const value = this.values[name];
        return value === undefined ? undefined : { name, value };
    }
    getAll() {
        return Object.entries(this.values).map(([name, value]) => ({ name, value }));
    }
    set(name, value, options) {
        if (!(0, aftr_service_auth_1.aftrSessionCookie)(name))
            throw new Error("Unexpected session cookie.");
        this.values[name] = value;
        this.changes.push({ name, value, options });
    }
    delete(name) {
        if (!(0, aftr_service_auth_1.aftrSessionCookie)(name))
            throw new Error("Unexpected session cookie.");
        delete this.values[name];
        this.changes.push({ name, value: "" });
    }
}
const requests = new node_async_hooks_1.AsyncLocalStorage();
function recordCacheStatus(cache) {
    const context = requests.getStore();
    if (context)
        context.cache = cache;
}
function requestCacheStatus() {
    return requests.getStore()?.cache;
}
function withSession(header, run) {
    const context = { jar: new RequestCookies(header), refresh: new Map() };
    return requests.run(context, () => run());
}
function currentRequest() {
    const request = requests.getStore();
    if (!request)
        throw new Error("Missing AFTR request context.");
    return request;
}
function cookies() {
    return currentRequest().jar;
}
function actionEffects() {
    const { jar, refresh } = currentRequest();
    return { cookies: jar.changes, refresh: [...refresh] };
}
class ActionRedirect extends Error {
    location;
    constructor(location) {
        super("AFTR action redirect");
        this.location = location;
    }
}
exports.ActionRedirect = ActionRedirect;
function redirect(location) {
    throw new ActionRedirect(location);
}
function revalidatePath(path, scope) {
    currentRequest().refresh.set(path, scope);
}
//# sourceMappingURL=request-context.js.map