"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

type ReportReason = "SCAM" | "MISLEADING" | "DISCRIMINATORY" | "EXPIRED" | "OTHER";

const reasons: { value: ReportReason; label: string }[] = [
  { value: "SCAM", label: "Possible scam or asks for payment" },
  { value: "MISLEADING", label: "Misleading or inaccurate information" },
  { value: "DISCRIMINATORY", label: "Discriminatory content" },
  { value: "EXPIRED", label: "This position is no longer available" },
  { value: "OTHER", label: "Other concern" },
];

export default function ReportJobForm({
  jobId,
  signedIn,
  existingStatus,
}: {
  jobId: string;
  signedIn: boolean;
  existingStatus: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("SCAM");
  const [details, setDetails] = useState("");
  const [status, setStatus] = useState(existingStatus);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/jobs/${jobId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, details }),
      });
      const result = (await response.json()) as { error?: string; report?: { status: string } };
      if (!response.ok || !result.report) {
        setError(result.error ?? "Your report could not be submitted.");
        return;
      }
      setStatus(result.report.status);
      setOpen(false);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="job-report-control" aria-label="Report this job">
      {status
        ? <p className="job-report-confirmation">You reported this listing. Status: {status.toLowerCase()}.</p>
        : signedIn
          ? <button className="text-link job-report-trigger" onClick={() => setOpen((current) => !current)} type="button">
            {open ? "Cancel report" : "Report this listing"}
          </button>
          : <Link className="text-link job-report-trigger" href="/login">Sign in to report this listing</Link>}
      {open && <form className="job-report-form" onSubmit={submit}>
        <p>Reports are reviewed by the Cakree team. Please share only accurate information.</p>
        <label>Reason<select onChange={(event) => setReason(event.target.value as ReportReason)} value={reason}>{reasons.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label>Additional details <span className="label-hint">Optional</span><textarea maxLength={1200} onChange={(event) => setDetails(event.target.value)} placeholder="What should our team check?" rows={3} value={details} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-outline" disabled={busy} type="submit">{busy ? "Sending..." : "Submit report"}</button>
      </form>}
    </section>
  );
}
