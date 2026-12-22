"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { IDetectedBarcode } from "@yudiel/react-qr-scanner";
import { CheckCircle2, Camera } from "lucide-react";
import { LoadingArea, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, LoadError } from "@/components/ui/states";

type Status = "idle" | "loading" | "success" | "error";
type ScanResponse = { success?: boolean; error?: string; details?: { tickets?: { quantity: number; name: string }[]; user_name: string } };

const Scanner = dynamic(() => import("@yudiel/react-qr-scanner").then(module => module.Scanner), {
  ssr: false,
  loading: () => <div className="af-scanner-idle" role="status">Opening camera…</div>,
});

export default function ScannerPage() {
  const [scanResult, setScanResult] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [canRetryScan, setCanRetryScan] = useState(false);
  const [scannerActive, setScannerActive] = useState(false);
  const scanning = useRef(false);

  async function verifyScan(code: string) {
    if (!code || scanning.current) return;
    scanning.current = true;
    setScanResult(code);
    setScannerActive(false);
    setCanRetryScan(false);
    setMessage("");
    setStatus("loading");
    try {
      const response = await fetch("/api/scan-ticket", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ qr_code: code }),
      });
      const data: ScanResponse = await response.json();
      if (!response.ok || !data.success || !data.details) {
        setCanRetryScan(response.status >= 500 || response.status === 429);
        setMessage(data.error || "Verification failed.");
        setStatus("error");
        return;
      }
      const tickets = data.details.tickets?.map(ticket => `${ticket.quantity} × ${ticket.name}`).join(", ");
      setMessage([`Guest: ${data.details.user_name}`, tickets].filter(Boolean).join(" · "));
      setStatus("success");
    } catch {
      setCanRetryScan(true);
      setMessage("We couldn’t reach the check-in service.");
      setStatus("error");
    }
  }

  function handleScan(result: IDetectedBarcode[]) {
    void verifyScan(result[0]?.rawValue ?? "");
  }

  function openCamera() {
    scanning.current = false;
    setCanRetryScan(false);
    setScanResult("");
    setMessage("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setMessage("Open the organizer page over HTTPS or on localhost to use the camera.");
      return;
    }
    setStatus("idle");
    setScannerActive(true);
  }

  return <div className="af-workflow-split">
    <section className="af-scanner-camera" aria-label="Ticket camera">
      {scannerActive ? <Scanner onScan={handleScan} onError={() => {
        setScannerActive(false);
        setStatus("error");
        setMessage("Couldn’t open the camera. Check your browser permissions and try again.");
      }} components={{ finder: true }} /> : <div className="af-scanner-idle">
        <Camera size={42} aria-hidden="true" />
        <p>Camera is off</p>
        {status !== "loading" && <button type="button" className="af-button af-lime" onClick={openCamera}>{status === "success" ? "Scan next ticket" : status === "error" ? "Retry scan" : "Enable camera"}</button>}
      </div>}
    </section>
    <section className="af-panel af-stack af-scanner-result">
      <div className="af-admin-heading"><h2>Check-in result</h2>
        {scannerActive && <button type="button" className="af-button af-button-small af-outline" onClick={() => setScannerActive(false)}>Turn off camera</button>}
      </div>
      {status === "idle" && <EmptyState compact title="Waiting for a ticket" text="Point the camera at a guest’s AFTR ticket QR code." />}
      {status === "loading" && <LoadingArea label="Verifying ticket"><SkeletonRows count={1} /></LoadingArea>}
      {status === "success" && <p className="af-tool-title af-feedback" role="status"><CheckCircle2 size={21} /> Ticket accepted</p>}
      {status === "error" && (canRetryScan ? <LoadError compact title="The ticket couldn’t be checked" text={message} onRetry={() => {
        scanning.current = false;
        return verifyScan(scanResult);
      }} /> : <ErrorState compact title="Check-in unsuccessful" text={message} />)}
      {status === "success" && message && <p>{message}</p>}
    </section>
  </div>;
}
