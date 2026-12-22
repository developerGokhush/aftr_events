"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invalidInput = exports.newestFirst = void 0;
exports.idOf = idOf;
exports.pageOf = pageOf;
const common_1 = require("@nestjs/common");
const aftr_model_1 = require("../../shared/aftr-model");
exports.newestFirst = { ascending: false };
const invalidInput = () => new common_1.BadRequestException("Invalid AFTR request.");
exports.invalidInput = invalidInput;
function idOf(params, key = "id") {
    const value = params.get(key);
    if (!value || !aftr_model_1.uuidPattern.test(value))
        throw (0, exports.invalidInput)();
    return value;
}
function pageOf(params) {
    const value = params.get("page") ?? "1";
    if (!/^\d{1,6}$/.test(value) || Number(value) < 1 || Number(value) > 100_000)
        throw (0, exports.invalidInput)();
    return Number(value);
}
//# sourceMappingURL=query-params.js.map