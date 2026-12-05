"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { CandidatePortfolioData } from "@/lib/portfolio";

export default function CandidatePortfolioEditor({
  initialPortfolio,
  name,
  profileHeadline,
}: {
  initialPortfolio: CandidatePortfolioData | null;
  name: string;
  profileHeadline: string | null;
}) {
  const [portfolio, setPortfolio] = useState<CandidatePortfolioData>(initialPortfolio ?? {
    slug: slugify(name) || "my-portfolio",
    headline: profileHeadline ?? "",
    summary: "",
    website: null,
    links: [],
    projects: [],
    isPublic: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/portfolio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(portfolio),
      });
      const result = (await response.json()) as { error?: string; portfolio?: CandidatePortfolioData };
      if (!response.ok || !result.portfolio) {
        setError(result.error ?? "Your portfolio could not be saved.");
        return;
      }
      setPortfolio(result.portfolio);
      setMessage("Portfolio saved.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function addProject() {
    setPortfolio((current) => ({
      ...current,
      projects: [...current.projects, { title: "New project", description: "", url: null }],
    }));
  }

  function addLink() {
    setPortfolio((current) => ({
      ...current,
      links: [...current.links, { label: "Professional profile", url: "https://" }],
    }));
  }

  const publicUrl = `/portfolio/${portfolio.slug}`;

  return (
    <section className="dashboard-card portfolio-editor">
      <div className="dashboard-card-heading"><div><p className="section-kicker">YOUR WORK, YOUR STORY</p><h2>Candidate portfolio</h2></div></div>
      {(error || message) && <p className={error ? "form-error" : "form-success"} role={error ? "alert" : "status"}>{error || message}</p>}
      <form className="dashboard-form" onSubmit={save}>
        <label>Public portfolio URL<input maxLength={60} minLength={2} onChange={(event) => setPortfolio((current) => ({ ...current, slug: slugify(event.target.value) }))} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" required value={portfolio.slug} /><span className="label-hint">cakree.com{publicUrl}</span></label>
        <label>Portfolio headline<input maxLength={140} onChange={(event) => setPortfolio((current) => ({ ...current, headline: event.target.value }))} placeholder="What kind of work do you do?" value={portfolio.headline} /></label>
        <label className="full-width">Introduction<textarea maxLength={3000} onChange={(event) => setPortfolio((current) => ({ ...current, summary: event.target.value }))} rows={4} value={portfolio.summary} /></label>
        <label className="full-width">Personal website<input maxLength={250} onChange={(event) => setPortfolio((current) => ({ ...current, website: event.target.value || null }))} placeholder="https://example.com" type="url" value={portfolio.website ?? ""} /></label>
        <div className="full-width portfolio-editor-subsection">
          <div className="dashboard-card-heading"><div><h3>Projects</h3><p className="label-hint">Add selected projects with a short, factual description.</p></div><button className="subtle-button" disabled={portfolio.projects.length >= 12} onClick={addProject} type="button">Add project</button></div>
          {portfolio.projects.map((project, index) => <div className="portfolio-edit-entry" key={`project-${index}`}>
            <label>Project title<input maxLength={100} minLength={2} onChange={(event) => setPortfolio((current) => ({ ...current, projects: current.projects.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item) }))} required value={project.title} /></label>
            <label>Project link<input maxLength={250} onChange={(event) => setPortfolio((current) => ({ ...current, projects: current.projects.map((item, itemIndex) => itemIndex === index ? { ...item, url: event.target.value || null } : item) }))} placeholder="https://example.com" type="url" value={project.url ?? ""} /></label>
            <label className="full-width">Description<textarea maxLength={1000} onChange={(event) => setPortfolio((current) => ({ ...current, projects: current.projects.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item) }))} rows={3} value={project.description} /></label>
            <button className="subtle-button" onClick={() => setPortfolio((current) => ({ ...current, projects: current.projects.filter((_, itemIndex) => itemIndex !== index) }))} type="button">Remove project</button>
          </div>)}
        </div>
        <div className="full-width portfolio-editor-subsection">
          <div className="dashboard-card-heading"><div><h3>Professional links</h3><p className="label-hint">Link to profiles or other relevant work.</p></div><button className="subtle-button" disabled={portfolio.links.length >= 10} onClick={addLink} type="button">Add link</button></div>
          {portfolio.links.map((link, index) => <div className="portfolio-link-entry" key={`link-${index}`}>
            <label>Label<input maxLength={40} minLength={2} onChange={(event) => setPortfolio((current) => ({ ...current, links: current.links.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item) }))} required value={link.label} /></label>
            <label>URL<input maxLength={250} minLength={8} onChange={(event) => setPortfolio((current) => ({ ...current, links: current.links.map((item, itemIndex) => itemIndex === index ? { ...item, url: event.target.value } : item) }))} required type="url" value={link.url} /></label>
            <button className="subtle-button" onClick={() => setPortfolio((current) => ({ ...current, links: current.links.filter((_, itemIndex) => itemIndex !== index) }))} type="button">Remove</button>
          </div>)}
        </div>
        <label className="full-width visibility-option"><input checked={portfolio.isPublic} className="visibility-checkbox" onChange={(event) => setPortfolio((current) => ({ ...current, isPublic: event.target.checked }))} type="checkbox" /> Make this portfolio public. Anyone with the URL can view the details and links added here.</label>
        <div className="portfolio-editor-actions full-width">
          <button className="button button-primary" disabled={busy} type="submit">{busy ? "Saving..." : "Save portfolio"}</button>
          {portfolio.isPublic && <Link className="button button-outline" href={publicUrl} target="_blank">Preview public portfolio ↗</Link>}
        </div>
      </form>
    </section>
  );
}

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}
