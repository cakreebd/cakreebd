"use client";

import Link from "next/link";
import { useState } from "react";
import DemoBadge from "@/components/demo-badge";
import FeaturedBadge from "@/components/featured-badge";
import SaveJobButton from "@/components/save-job-button";
import VerifiedBadge from "@/components/verified-badge";
import { formatJobDeadline } from "@/lib/job-deadline";

export type SearchResultJob = {
  id: string;
  title: string;
  companyName: string;
  location: string;
  employmentType: string;
  workMode: string;
  category: string;
  experienceLevel: string | null;
  educationRequirement: string | null;
  description: string;
  posted: string;
  salary: string;
  deadlineAt: string;
  featured: boolean;
  demo: boolean;
  companyVerified: boolean;
};

export default function JobSearchResults({
  jobs,
  savedIds,
}: {
  jobs: SearchResultJob[];
  savedIds: string[];
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const selectedJobs = selectedIds
    .map((id) => jobs.find((job) => job.id === id))
    .filter((job): job is SearchResultJob => Boolean(job));
  const savedSet = new Set(savedIds);

  function toggleCompare(jobId: string) {
    setSelectedIds((current) => current.includes(jobId)
      ? current.filter((id) => id !== jobId)
      : current.length < 3 ? [...current, jobId] : current);
  }

  return (
    <>
      <div className="search-results">
        {jobs.map((job) => (
          <article className={`result-card${job.featured ? " result-card-featured" : ""}`} key={job.id}>
            <div className="result-logo">{job.companyName.slice(0, 1).toUpperCase()}</div>
            <div className="result-body">
              <div className="result-company">{job.companyName}{job.demo && <DemoBadge />}{job.featured && <FeaturedBadge />}{job.companyVerified && <VerifiedBadge />}<span className="job-posted">{job.posted}</span></div>
              <h3><Link href={`/jobs/${job.id}`}>{job.title}</Link></h3>
              <div className="result-meta">
                <span>{job.location}</span><span>{job.employmentType}</span><span>{job.workMode}</span><span>{job.category}</span>
                {job.experienceLevel && <span>{job.experienceLevel}</span>}
                {job.educationRequirement && <span>{job.educationRequirement} degree</span>}
              </div>
              <p className="result-description">{job.description}</p>
              <div className="result-salary-deadline">
                <strong className="result-salary">{job.salary} <small>/ month</small></strong>
                <span className="job-deadline">Apply by {formatJobDeadline(new Date(job.deadlineAt))}</span>
              </div>
            </div>
            <div className="result-actions">
              <SaveJobButton initiallySaved={savedSet.has(job.id)} jobId={job.id} />
              <label className="compare-job-option">
                <input
                  aria-label={`Compare ${job.title}`}
                  checked={selectedIds.includes(job.id)}
                  disabled={!selectedIds.includes(job.id) && selectedIds.length >= 3}
                  onChange={() => toggleCompare(job.id)}
                  type="checkbox"
                />
                Compare
              </label>
              <Link className="button button-outline" href={`/jobs/${job.id}`}>View details</Link>
            </div>
          </article>
        ))}
      </div>
      {selectedJobs.length > 0 && <section aria-label="Job comparison controls" className="job-compare-bar">
        <span>{selectedJobs.length} of 3 jobs selected to compare</span>
        <button className="button button-outline" disabled={selectedJobs.length < 2} onClick={() => setComparisonOpen((open) => !open)} type="button">
          {comparisonOpen ? "Hide comparison" : "Compare jobs"}
        </button>
        <button className="subtle-button" onClick={() => { setSelectedIds([]); setComparisonOpen(false); }} type="button">Clear</button>
      </section>}
      {comparisonOpen && selectedJobs.length >= 2 && <section aria-label="Job comparison" className="job-comparison">
        <div className="dashboard-card-heading"><div><p className="section-kicker">SIDE-BY-SIDE</p><h2>Compare opportunities</h2></div></div>
        <div className="job-comparison-scroll">
          <table>
            <thead><tr><th scope="col">Details</th>{selectedJobs.map((job) => <th key={job.id} scope="col"><Link href={`/jobs/${job.id}`}>{job.title}</Link></th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">Company</th>{selectedJobs.map((job) => <td key={job.id}>{job.companyName}</td>)}</tr>
              <tr><th scope="row">Location</th>{selectedJobs.map((job) => <td key={job.id}>{job.location}</td>)}</tr>
              <tr><th scope="row">Salary / month</th>{selectedJobs.map((job) => <td key={job.id}>{job.salary}</td>)}</tr>
              <tr><th scope="row">Job type</th>{selectedJobs.map((job) => <td key={job.id}>{job.employmentType} · {job.workMode}</td>)}</tr>
              <tr><th scope="row">Experience</th>{selectedJobs.map((job) => <td key={job.id}>{job.experienceLevel ?? "Not specified"}</td>)}</tr>
              <tr><th scope="row">Education</th>{selectedJobs.map((job) => <td key={job.id}>{job.educationRequirement ?? "Not specified"}</td>)}</tr>
              <tr><th scope="row">Apply by</th>{selectedJobs.map((job) => <td key={job.id}>{formatJobDeadline(new Date(job.deadlineAt))}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </section>}
    </>
  );
}
