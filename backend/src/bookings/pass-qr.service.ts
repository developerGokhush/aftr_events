import QRCode from "qrcode";

export function passQr(value: string) {
  return QRCode.toDataURL(value, { width: 350, margin: 3, errorCorrectionLevel: "M" });
}
