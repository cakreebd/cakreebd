"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DashboardSidebar from "@/components/dashboard-sidebar";

type Overview = {
  employers: { id: string; name: string; email: string; companyName: string | null; createdAt: string; _count: { jobs: number } }[];
  jobSeekers: { id: string; name: string; email: string; createdAt: string }[];
  jobs: { id: string; title: string; companyName: string; status: string; createdAt: string; employer: { id: string; email: string } }[];
  pendingReviews: { id: string; rating: number; title: string; body: string; createdAt: string; author: { name: string; email: string }; company: { companyName: string | null; email: string } }[];
  pendingVerifications: {
    id: string;
    legalCompanyName: string;
    registrationAuthority: string;
    registrationNumber: string;
    submittedAt: string;
    employer: { id: string; email: string; companyName: string | null; website: string | null };
  }[];
  counts: { employers: number; jobSeekers: number; jobs: number; activeJobs: number; pendingReviews: number; pendingVerifications: number; pendingReports: number };
};

type AdminCategory = { id: string; name: string; active: boolean; createdAt: string };
type JobReport = {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  job: {
    id: string;
    title: string;
    companyName: string;
    status: string;
    employer: { id: string; name: string; email: string };
  };
  reporter: { name: string; email: string };
};

export default function AdminDashboard({
  section,
  initialCategories,
}: {
  section: string;
  initialCategories: AdminCategory[];
}) {
  const searchParams = useSearchParams();
  const employerId = searchParams.get("employerId");
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [categories, setCategories] = useState<AdminCategory[]>(initialCategories);
  const [jobReports, setJobReports] = useState<JobReport[]>([]);
  const [reportStatusFilter, setReportStatusFilter] = useState("PENDING");
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [categoryName, setCategoryName] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const sectionTitles: Record<string, string> = {
    overview: "Admin dashboard",
    verifications: "Company verifications",
    reviews: "Company reviews",
    jobs: "Job listings",
    "job-reports": "Job safety reports",
    categories: "Job categories",
    employers: "Employers",
    users: "Job seekers",
  };

  const fetchOverview = useCallback(async (selectedEmployerId: string | null = employerId) => {
    const query = selectedEmployerId ? `?employerId=${encodeURIComponent(selectedEmployerId)}` : "";
    const response = await fetch(`/api/admin/overview${query}`);
    const result = (await response.json()) as Overview & { error?: string };
    if (!response.ok) throw new Error(result.error ?? "Admin data could not be loaded.");
    return result;
  }, [employerId]);

  const load = useCallback(async () => {
    setData(await fetchOverview());
  }, [fetchOverview]);

  useEffect(() => {
    fetchOverview()
      .then(setData)
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Admin data could not be loaded."));
  }, [fetchOverview]);

  const loadJobReports = useCallback(async () => {
    const response = await fetch(`/api/admin/job-reports?status=${reportStatusFilter}`);
    const result = await response.json() as { reports?: JobReport[]; error?: string };
    if (!response.ok || !result.reports) {
      throw new Error(result.error ?? "Job reports could not be loaded.");
    }
    return result.reports;
  }, [reportStatusFilter]);

  useEffect(() => {
    if (section !== "job-reports") return;
    loadJobReports()
      .then(setJobReports)
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "Job reports could not be loaded.");
      });
  }, [loadJobReports, section]);

  const loadCategories = useCallback(async () => {
    const response = await fetch("/api/admin/categories");
    const result = (await response.json()) as { categories?: AdminCategory[]; error?: string };
    if (!response.ok || !result.categories) {
      throw new Error(result.error ?? "Job categories could not be loaded.");
    }
    setCategories(result.categories);
  }, []);

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setCategoryBusy(true);
    try {
      const response = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: categoryName }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "The category could not be created.");
        return;
      }
      setCategoryName("");
      await loadCategories();
      setMessage("Job category created.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not reach the server. Please try again.");
    } finally {
      setCategoryBusy(false);
    }
  }

  async function setCategoryActive(category: AdminCategory) {
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !category.active }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "The category could not be updated.");
        return;
      }
      await loadCategories();
      setMessage(`Category ${category.active ? "deactivated" : "activated"}.`);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not reach the server. Please try again.");
    }
  }

  async function update(path: string, payload: Record<string, unknown>, success: string) {
    setError("");
    setMessage("");
    try {
      const response = await fetch(path, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "The admin action could not be completed.");
        return;
      }
      await load();
      setMessage(success);
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function reviewJobReport(report: JobReport, decision: "UPHELD" | "DISMISSED") {
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/job-reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, adminNote: reportNotes[report.id] || null }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "The report could not be reviewed.");
        return;
      }
      setJobReports(await loadJobReports());
      await load();
      setMessage(decision === "UPHELD" ? "Report upheld and listing paused." : "Report dismissed.");
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Could not reach the server. Please try again.");
    }
  }

  const normalizedSearch = search.trim().toLowerCase();
  const visibleEmployers = data?.employers.filter((employer) =>
    `${employer.name} ${employer.email} ${employer.companyName ?? ""}`.toLowerCase().includes(normalizedSearch),
  ) ?? [];
  const visibleJobSeekers = data?.jobSeekers.filter((account) =>
    `${account.name} ${account.email}`.toLowerCase().includes(normalizedSearch),
  ) ?? [];
  const visibleJobs = data?.jobs.filter((job) =>
    `${job.title} ${job.companyName} ${job.employer.email}`.toLowerCase().includes(normalizedSearch),
  ) ?? [];
  const totalAccounts = (data?.counts.employers ?? 0) + (data?.counts.jobSeekers ?? 0);
  const employerShare = totalAccounts
    ? Math.round(((data?.counts.employers ?? 0) / totalAccounts) * 100)
    : 0;

  return (
    <main className="dashboard-shell admin-shell">
      <div className="dashboard-layout">
      <DashboardSidebar role="ADMIN" section={section} />
      <div className="dashboard-content">
      <div className="dashboard-heading"><p className="section-kicker">CAKREE OPERATIONS</p><h1>{sectionTitles[section]}</h1><p>{section === "overview" ? "Review platform activity and moderate new content." : `Review and manage ${sectionTitles[section].toLowerCase()} across Cakree.`}</p></div>
      {section === "overview" && <div className="dashboard-quick-links">
        <Link href="/admin/verifications"><strong>Verifications</strong><span>Review company registrations →</span></Link>
        <Link href="/admin/reviews"><strong>Company reviews</strong><span>Moderate employer feedback →</span></Link>
        <Link href="/admin/job-reports"><strong>Job safety reports</strong><span>Review candidate reports about listings →</span></Link>
        <Link href="/admin/jobs"><strong>Job listings</strong><span>Review recent job posts →</span></Link>
        <Link href="/admin/employers"><strong>Employers</strong><span>Browse companies and their job posts →</span></Link>
        <Link href="/admin/users"><strong>Job seekers</strong><span>Browse candidate accounts →</span></Link>
      </div>}
      {(error || message) && <p className={error ? "form-error" : "form-success"} role={error ? "alert" : "status"}>{error || message}</p>}
      {!data ? <p>Loading administration data…</p> : <>
        {section === "overview" && <>
          <div className="employer-stats">
            <div><strong>{data.counts.employers}</strong><span>Employers</span></div>
            <div><strong>{data.counts.jobSeekers}</strong><span>Job seekers</span></div>
            <div><strong>{data.counts.activeJobs} / {data.counts.jobs}</strong><span>Active job listings</span></div>
            <div><strong>{data.counts.pendingReviews + data.counts.pendingVerifications + data.counts.pendingReports}</strong><span>Items awaiting review</span></div>
          </div>
          <section aria-label="Marketplace pulse" className="admin-market-pulse">
            <div className="admin-market-pulse-heading"><div><p className="section-kicker">MARKETPLACE PULSE</p><h2>People powering Cakree</h2></div><span>{totalAccounts.toLocaleString()} accounts</span></div>
            <div aria-label={`${employerShare}% employers and ${100 - employerShare}% job seekers`} className="admin-market-track">
              <span className="admin-market-employers" style={{ width: `${employerShare}%` }} />
              <span className="admin-market-seekers" style={{ width: `${100 - employerShare}%` }} />
            </div>
            <div className="admin-market-legend"><span><i className="admin-market-dot admin-market-dot-employers" />{data.counts.employers.toLocaleString()} employers</span><span><i className="admin-market-dot admin-market-dot-seekers" />{data.counts.jobSeekers.toLocaleString()} job seekers</span></div>
          </section>
        </>}
        {(section === "overview" || section === "verifications") &&
        <section className="dashboard-card">
          <div className="dashboard-card-heading"><div><p className="section-kicker">BUSINESS REVIEW</p><h2>Company verification requests</h2></div></div>
          {data.pendingVerifications.length ? <div className="dashboard-list">{data.pendingVerifications.map((verification) => (
            <article className="activity-row admin-row" key={verification.id}>
              <div className="verification-details">
                <strong>{verification.employer.companyName ?? "Company profile incomplete"} · {verification.legalCompanyName}</strong>
                <p>{verification.employer.email}{verification.employer.website ? <> · <a className="text-link" href={verification.employer.website} rel="noreferrer" target="_blank">Company website</a></> : null}</p>
                <p>{registrationAuthorityLabel(verification.registrationAuthority)}: {verification.registrationNumber}</p>
                <small>Submitted {new Intl.DateTimeFormat("en-BD", { dateStyle: "medium" }).format(new Date(verification.submittedAt))}</small>
                <label>Note for employer (optional)<textarea maxLength={500} onChange={(event) => setReviewNotes((current) => ({ ...current, [verification.id]: event.target.value }))} rows={2} value={reviewNotes[verification.id] ?? ""} /></label>
              </div>
              <div className="admin-actions"><button className="button button-outline" onClick={() => update(`/api/admin/verifications/${verification.id}`, { status: "VERIFIED" }, "Company verified.")} type="button">Approve</button><button className="subtle-button" onClick={() => update(`/api/admin/verifications/${verification.id}`, { status: "REJECTED", reviewNote: reviewNotes[verification.id] || null }, "Verification request rejected.")} type="button">Reject</button></div>
            </article>
          ))}</div> : <div className="dashboard-empty"><p>No companies are awaiting verification.</p></div>}
        </section>}
        {(section === "overview" || section === "reviews") &&
        <section className="dashboard-card">
          <div className="dashboard-card-heading"><div><p className="section-kicker">CONTENT REVIEW</p><h2>Pending company reviews</h2></div></div>
          {data.pendingReviews.length ? <div className="dashboard-list">{data.pendingReviews.map((review) => (
            <article className="activity-row admin-row" key={review.id}>
              <div><strong>{review.company.companyName ?? review.company.email} · {review.rating}/5 · {review.title}</strong><p>{review.body}</p><small>Author: {review.author.name} ({review.author.email})</small></div>
              <div className="admin-actions"><button className="button button-outline" onClick={() => update(`/api/admin/reviews/${review.id}`, { status: "APPROVED" }, "Review approved.")} type="button">Approve</button><button className="subtle-button" onClick={() => update(`/api/admin/reviews/${review.id}`, { status: "REJECTED" }, "Review rejected.")} type="button">Reject</button></div>
            </article>
          ))}</div> : <div className="dashboard-empty"><p>No reviews need moderation.</p></div>}
        </section>}
        {(section === "overview" || section === "jobs") &&
        <section className="dashboard-card">
          <div className="dashboard-card-heading"><div><p className="section-kicker">LISTING SAFETY</p><h2>{employerId ? "Employer job listings" : "Recent jobs"}</h2></div>{employerId && <Link className="text-link" href="/admin/jobs">All jobs</Link>}</div>
          {section === "jobs" && <label className="admin-search">Search listings<input onChange={(event) => setSearch(event.target.value)} placeholder="Job title, company, or employer email" value={search} /></label>}
          <div className="dashboard-list">{visibleJobs.map((job) => (
            <article className="activity-row" key={job.id}>
              <div><strong>{job.title}</strong><p>{job.companyName} · {job.employer.email} · {job.status} · Posted {formatDate(job.createdAt)}</p></div>
              <button className="subtle-button" onClick={() => update(`/api/admin/jobs/${job.id}`, { status: job.status === "ACTIVE" ? "CLOSED" : "ACTIVE" }, "Job status updated.")} type="button">{job.status === "ACTIVE" ? "Close listing" : "Reopen listing"}</button>
            </article>
          ))}{visibleJobs.length === 0 && <div className="dashboard-empty"><p>{normalizedSearch ? "No listings match your search." : employerId ? "This employer has no job listings." : "No job listings found."}</p></div>}</div>
        </section>}
        {section === "job-reports" &&
        <section className="dashboard-card">
          <div className="dashboard-card-heading"><div><p className="section-kicker">LISTING SAFETY</p><h2>Candidate reports</h2></div><span className="count-badge">{jobReports.length}</span></div>
          <label className="admin-search">Show reports<select onChange={(event) => setReportStatusFilter(event.target.value)} value={reportStatusFilter}>
            <option value="PENDING">Needs review</option>
            <option value="UPHELD">Upheld</option>
            <option value="DISMISSED">Dismissed</option>
            <option value="ALL">All reports</option>
          </select></label>
          {jobReports.length ? <div className="dashboard-list">{jobReports.map((report) => (
            <article className="activity-row admin-row" key={report.id}>
              <div className="verification-details">
                <strong>{report.job.title} · {report.job.companyName}</strong>
                <p>Listing status: {report.job.status} · Employer: {report.job.employer.name} ({report.job.employer.email})</p>
                <p>Reported by {report.reporter.name} ({report.reporter.email}) · {reportReasonLabel(report.reason)}</p>
                {report.details && <p className="job-report-details">{report.details}</p>}
                <small>Submitted {formatDate(report.createdAt)} · Report status: {report.status.toLowerCase()}</small>
                {report.adminNote && <p>Admin note: {report.adminNote}</p>}
                {report.status === "PENDING" && <label>Internal review note<textarea maxLength={1000} onChange={(event) => setReportNotes((current) => ({ ...current, [report.id]: event.target.value }))} rows={2} value={reportNotes[report.id] ?? ""} /></label>}
              </div>
              <div className="admin-actions">
                <Link className="subtle-button" href={`/jobs/${report.job.id}`} target="_blank">View listing ↗</Link>
                {report.status === "PENDING" && <>
                  <button className="button button-outline" onClick={() => reviewJobReport(report, "UPHELD")} type="button">Uphold & pause job</button>
                  <button className="subtle-button" onClick={() => reviewJobReport(report, "DISMISSED")} type="button">Dismiss report</button>
                </>}
              </div>
            </article>
          ))}</div> : <div className="dashboard-empty"><p>{reportStatusFilter === "PENDING" ? "No job reports are awaiting review." : "No reports found for this filter."}</p></div>}
        </section>}
        {section === "categories" &&
        <section className="dashboard-card">
          <div className="dashboard-card-heading"><div><p className="section-kicker">JOB CLASSIFICATION</p><h2>Manage job categories</h2></div><span className="count-badge">{categories.filter((category) => category.active).length} active</span></div>
          <p>Active categories appear in the employer job-posting form. Deactivating a category keeps it on existing listings but removes it from new posts.</p>
          <form className="dashboard-form admin-category-form" onSubmit={createCategory}>
            <label>New category name<input maxLength={80} minLength={2} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Hospitality" required value={categoryName} /></label>
            <button className="button button-primary" disabled={categoryBusy} type="submit">{categoryBusy ? "Adding..." : "Add category"}</button>
          </form>
          {categories.length
            ? <div className="dashboard-list">{categories.map((category) => (
              <article className="activity-row" key={category.id}>
                <div><strong>{category.name}</strong><p>{category.active ? "Available to employers" : "Inactive · existing job posts are unchanged"}</p></div>
                <button className="subtle-button" onClick={() => setCategoryActive(category)} type="button">{category.active ? "Deactivate" : "Activate"}</button>
              </article>
            ))}</div>
            : <div className="dashboard-empty"><p>Loading categories or no categories have been created yet.</p></div>}
        </section>}
        {(section === "overview" || section === "employers") &&
        <section className="dashboard-card">
          <div className="dashboard-card-heading"><div><p className="section-kicker">EMPLOYER DIRECTORY</p><h2>{section === "overview" ? "Recent employers" : "Employer accounts"}</h2></div></div>
          {section === "employers" && <label className="admin-search">Search employers<input onChange={(event) => setSearch(event.target.value)} placeholder="Company, name, or email" value={search} /></label>}
          <div className="dashboard-list">{(section === "overview" ? visibleEmployers.slice(0, 5) : visibleEmployers).map((employer) => (
            <article className="activity-row" key={employer.id}>
              <div><strong>{employer.companyName || employer.name}</strong><p>{employer.name} · {employer.email} · Joined {formatDate(employer.createdAt)}</p></div>
              <Link className="subtle-button" href={`/admin/jobs?employerId=${encodeURIComponent(employer.id)}`}>{employer._count.jobs} {employer._count.jobs === 1 ? "job" : "jobs"}</Link>
            </article>
          ))}{visibleEmployers.length === 0 && <div className="dashboard-empty"><p>{normalizedSearch ? "No employers match your search." : "No employer accounts found."}</p></div>}</div>
          {section === "overview" && <p className="admin-directory-more"><Link className="text-link" href="/admin/employers">View all employers →</Link></p>}
        </section>}
        {(section === "overview" || section === "users") &&
        <section className="dashboard-card">
          <div className="dashboard-card-heading"><div><p className="section-kicker">CANDIDATE DIRECTORY</p><h2>{section === "overview" ? "Recent job seekers" : "Job seeker accounts"}</h2></div></div>
          {section === "users" && <label className="admin-search">Search job seekers<input onChange={(event) => setSearch(event.target.value)} placeholder="Name or email" value={search} /></label>}
          <div className="dashboard-list">{(section === "overview" ? visibleJobSeekers.slice(0, 5) : visibleJobSeekers).map((account) => (
            <article className="activity-row" key={account.id}>
              <div><strong>{account.name}</strong><p>{account.email} · Joined {formatDate(account.createdAt)}</p></div>
            </article>
          ))}{visibleJobSeekers.length === 0 && <div className="dashboard-empty"><p>{normalizedSearch ? "No job seekers match your search." : "No job seeker accounts found."}</p></div>}</div>
          {section === "overview" && <p className="admin-directory-more"><Link className="text-link" href="/admin/users">View all job seekers →</Link></p>}
        </section>}
      </>}
      </div>
      </div>
    </main>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium" }).format(new Date(value));
}

function registrationAuthorityLabel(authority: string) {
  switch (authority) {
    case "RJSC": return "RJSC registration";
    case "TRADE_LICENSE": return "Trade license";
    case "TIN_BIN": return "TIN / BIN";
    case "OTHER": return "Other registration";
    default: return authority;
  }
}

function reportReasonLabel(reason: string) {
  switch (reason) {
    case "SCAM": return "Possible scam or payment request";
    case "MISLEADING": return "Misleading or inaccurate information";
    case "DISCRIMINATORY": return "Discriminatory content";
    case "EXPIRED": return "Position may no longer be available";
    case "OTHER": return "Other concern";
    default: return reason;
  }
}
