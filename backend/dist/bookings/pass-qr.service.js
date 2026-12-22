"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.passQr = passQr;
const qrcode_1 = __importDefault(require("qrcode"));
function passQr(value) {
    return qrcode_1.default.toDataURL(value, { width: 350, margin: 3, errorCorrectionLevel: "M" });
}
//# sourceMappingURL=pass-qr.service.js.map