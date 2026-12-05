"use client";

import { useState } from "react";

export default function FollowCompanyButton({
  companyId,
  initiallyFollowing,
}: {
  companyId: string;
  initiallyFollowing: boolean;
}) {
  const [following, setFollowing] = useState(initiallyFollowing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggleFollow() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/companies/${companyId}/follow`, {
        method: following ? "DELETE" : "POST",
      });
      const result = (await response.json()) as { error?: string; following?: boolean };
      if (!response.ok || typeof result.following !== "boolean") {
        setError(result.error ?? "Company follow status could not be changed.");
        return;
      }
      setFollowing(result.following);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="follow-company-control">
      <button className="button button-outline" disabled={busy} onClick={toggleFollow} type="button">
        {busy ? "Saving..." : following ? "Unfollow company" : "Follow company"}
      </button>
      {error && <span className="form-error" role="alert">{error}</span>}
    </div>
  );
}
