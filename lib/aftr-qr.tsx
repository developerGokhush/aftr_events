/* eslint-disable @next/next/no-img-element */
import QRCode from "qrcode";

export async function passQr(value: string) {
  return QRCode.toDataURL(value, { width: 350, margin: 3, errorCorrectionLevel: "M" });
}

export async function PassQr({ value, label }: { value: string; label: string }) {
  const src = await passQr(value);
  return <img src={src} alt={label} width={190} height={190} />;
}
