"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";

type ResumeSection = {
  kind: "WORK" | "EDUCATION" | "CERTIFICATION" | "OTHER";
  title: string;
  organization: string | null;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
};

type ResumeTemplate = "classic" | "modern" | "compact";
type ResumeData = {
  id: string;
  title: string;
  template: ResumeTemplate;
  isDefault: boolean;
  summary: string;
  targetRole: string;
  sections: ResumeSection[];
};
type Profile = {
  name: string;
  email: string;
  phone: string | null;
  location: string | null;
  headline: string | null;
  skills: string[];
};

const sectionTypes: ResumeSection["kind"][] = ["WORK", "EDUCATION", "CERTIFICATION", "OTHER"];
const templates: { key: ResumeTemplate; label: string; description: string }[] = [
  { key: "classic", label: "Classic", description: "Simple, traditional headings" },
  { key: "modern", label: "Modern", description: "Clean green accent, single column" },
  { key: "compact", label: "Compact", description: "Tighter spacing for longer histories" },
];

export default function ResumeBuilder({
  profile,
  initialResumes,
}: {
  profile: Profile;
  initialResumes: ResumeData[];
}) {
  const [resumes, setResumes] = useState(initialResumes);
  const [selectedId, setSelectedId] = useState(initialResumes[0].id);
  const [resume, setResume] = useState(initialResumes[0]);
  const [newTitle, setNewTitle] = useState("");
  const [newTemplate, setNewTemplate] = useState<ResumeTemplate>("classic");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const atsReadiness = useMemo(() => scoreResume(resume, profile), [resume, profile]);

  function chooseResume(id: string) {
    const next = resumes.find((item) => item.id === id);
    if (!next) return;
    setSelectedId(id);
    setResume(next);
    setError("");
    setMessage("");
  }

  function updateSection(index: number, key: keyof ResumeSection, value: string) {
    setResume((current) => ({
      ...current,
      sections: current.sections.map((section, sectionIndex) => sectionIndex === index
        ? { ...section, [key]: value || null }
        : section),
    }));
  }

  function addSection(kind: ResumeSection["kind"]) {
    setResume((current) => ({
      ...current,
      sections: [...current.sections, { kind, title: "", organization: "", startDate: "", endDate: "", description: "" }],
    }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resume),
      });
      const result = (await response.json()) as { error?: string; resume?: ResumeData };
      if (!response.ok || !result.resume) {
        setError(result.error ?? "Resume could not be saved.");
        return;
      }
      setResume(result.resume);
      setResumes((current) => current.map((item) => item.id === result.resume?.id ? result.resume : item));
      setMessage("Resume saved.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function createResume() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle || `Resume ${resumes.length + 1}`, template: newTemplate }),
      });
      const result = (await response.json()) as { error?: string; resume?: ResumeData };
      if (!response.ok || !result.resume) {
        setError(result.error ?? "A new resume could not be created.");
        return;
      }
      setResumes((current) => [...current, result.resume as ResumeData]);
      setResume(result.resume);
      setSelectedId(result.resume.id);
      setNewTitle("");
      setMessage("New resume profile created.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function setDefault() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/resume", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedId }),
      });
      const result = (await response.json()) as { error?: string; resumes?: ResumeData[] };
      if (!response.ok || !result.resumes) {
        setError(result.error ?? "Default resume could not be changed.");
        return;
      }
      setResumes(result.resumes);
      const selected = result.resumes.find((item) => item.id === selectedId);
      if (selected) setResume(selected);
      setMessage("Default resume updated.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removeResume() {
    if (resumes.length <= 1) return;
    if (!window.confirm(`Delete "${resume.title}"? This cannot be undone.`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/resume", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedId }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Resume could not be deleted.");
        return;
      }
      const remaining = resumes.filter((item) => item.id !== selectedId);
      setResumes(remaining);
      setResume(remaining[0]);
      setSelectedId(remaining[0].id);
      setMessage("Resume deleted.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="dashboard-shell resume-page">
      <div className="dashboard-heading resume-controls">
        <div><p className="section-kicker">CAREER TOOLS</p><h1>Resume builder</h1><p>Create multiple clean, ATS-friendly resumes for different roles.</p></div>
        <div className="resume-actions"><Link className="text-link" href="/dashboard">← Back to dashboard</Link><button className="button button-outline no-print" onClick={() => window.print()} type="button">Print / Save as PDF</button></div>
      </div>
      {(error || message) && <p className={error ? "form-error no-print" : "form-success no-print"} role={error ? "alert" : "status"}>{error || message}</p>}
      <section className="dashboard-card resume-profiles no-print">
        <div className="dashboard-card-heading"><div><p className="section-kicker">YOUR CV PROFILES</p><h2>Manage resumes</h2></div><span className="count-badge">{resumes.length}</span></div>
        <div className="resume-profile-controls">
          <label>Choose a resume<select onChange={(event) => chooseResume(event.target.value)} value={selectedId}>{resumes.map((item) => <option key={item.id} value={item.id}>{item.title}{item.isDefault ? " · Default" : ""}</option>)}</select></label>
          <label>New resume name<input maxLength={80} onChange={(event) => setNewTitle(event.target.value)} placeholder={`Resume ${resumes.length + 1}`} value={newTitle} /></label>
          <label>Template<select onChange={(event) => setNewTemplate(event.target.value as ResumeTemplate)} value={newTemplate}>{templates.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
          <button className="button button-outline" disabled={busy} onClick={createResume} type="button">Create profile</button>
          {!resume.isDefault && <button className="subtle-button" disabled={busy} onClick={setDefault} type="button">Set as default</button>}
          {resumes.length > 1 && <button className="subtle-button" disabled={busy} onClick={removeResume} type="button">Delete this resume</button>}
        </div>
      </section>
      <div className="resume-layout">
        <div className="resume-editor-column">
          <form className="dashboard-card dashboard-form resume-editor no-print" onSubmit={save}>
            <h2 className="full-width">Resume details</h2>
            <label className="full-width">Resume title<input maxLength={80} minLength={2} onChange={(event) => setResume((current) => ({ ...current, title: event.target.value }))} required value={resume.title} /></label>
            <label className="full-width">Template<select onChange={(event) => setResume((current) => ({ ...current, template: event.target.value as ResumeTemplate }))} value={resume.template}>{templates.map((item) => <option key={item.key} value={item.key}>{item.label} — {item.description}</option>)}</select></label>
            <label className="full-width">Target role<input maxLength={140} onChange={(event) => setResume((current) => ({ ...current, targetRole: event.target.value }))} placeholder="Frontend Engineer" spellCheck value={resume.targetRole} /></label>
            <label className="full-width">Professional summary<textarea maxLength={3000} onChange={(event) => setResume((current) => ({ ...current, summary: event.target.value }))} rows={5} spellCheck value={resume.summary} /></label>
            {resume.sections.map((section, index) => (
              <section className="resume-entry full-width" key={`${section.kind}-${index}`}>
                <div className="resume-entry-heading"><h3>{sectionTypesLabel(section.kind)}</h3><button className="subtle-button" onClick={() => setResume((current) => ({ ...current, sections: current.sections.filter((_, sectionIndex) => sectionIndex !== index) }))} type="button">Remove</button></div>
                <label>Title<input maxLength={140} onChange={(event) => updateSection(index, "title", event.target.value)} required value={section.title} /></label>
                <label>Organization<input maxLength={140} onChange={(event) => updateSection(index, "organization", event.target.value)} value={section.organization ?? ""} /></label>
                <label>Start date<input maxLength={30} onChange={(event) => updateSection(index, "startDate", event.target.value)} placeholder="Jan 2022" value={section.startDate ?? ""} /></label>
                <label>End date<input maxLength={30} onChange={(event) => updateSection(index, "endDate", event.target.value)} placeholder="Present" value={section.endDate ?? ""} /></label>
                <label className="full-width">Details<textarea maxLength={3000} onChange={(event) => updateSection(index, "description", event.target.value)} rows={3} spellCheck value={section.description ?? ""} /></label>
              </section>
            ))}
            <div className="resume-add-actions full-width">{sectionTypes.map((kind) => <button className="subtle-button" key={kind} onClick={() => addSection(kind)} type="button">+ {sectionTypesLabel(kind)}</button>)}</div>
            <button className="button button-primary" disabled={busy} type="submit">{busy ? "Saving..." : "Save resume"}</button>
          </form>
          <aside className="dashboard-card ats-checker no-print">
            <div className="dashboard-card-heading"><div><p className="section-kicker">NON-AI REVIEW</p><h2>ATS readiness checklist</h2></div><span className="count-badge">{atsReadiness.score}%</span></div>
            <p>This rule-based checklist checks structure and completeness only; it does not guarantee how an employer’s system will rank your CV. Your browser’s spell-check is available in editable fields.</p>
            <ul>{atsReadiness.checks.map((check) => <li className={check.complete ? "ats-check-complete" : ""} key={check.label}>{check.complete ? "✓" : "○"} {check.label}</li>)}</ul>
          </aside>
        </div>
        <article className={`resume-paper resume-template-${resume.template}`}>
          <header><h1>{profile.name}</h1><p>{resume.targetRole || profile.headline || "Professional profile"}</p><small>{[profile.email, profile.phone, profile.location].filter(Boolean).join(" · ")}</small></header>
          {resume.summary && <section><h2>Professional Summary</h2><p>{resume.summary}</p></section>}
          {profile.skills.length > 0 && <section><h2>Skills</h2><p>{profile.skills.join(" · ")}</p></section>}
          {resume.sections.map((section, index) => (
            <section key={`${section.kind}-${index}`}>
              <h2>{sectionTypesLabel(section.kind)}</h2>
              <div className="resume-paper-heading"><strong>{section.title || "Untitled"}</strong><span>{[section.startDate, section.endDate].filter(Boolean).join(" – ")}</span></div>
              {section.organization && <p><em>{section.organization}</em></p>}
              {section.description && <p>{section.description}</p>}
            </section>
          ))}
          {resume.sections.length === 0 && !resume.summary && <p className="resume-empty">Your resume preview will appear here as you add details.</p>}
        </article>
      </div>
    </main>
  );
}

function scoreResume(resume: ResumeData, profile: Profile) {
  const checks = [
    { label: "Contact details are present", complete: Boolean(profile.email && profile.phone), points: 15 },
    { label: "A target job title is set", complete: resume.targetRole.trim().length > 2, points: 10 },
    { label: "Summary has at least 80 characters", complete: resume.summary.trim().length >= 80, points: 15 },
    { label: "At least three skills are listed", complete: profile.skills.length >= 3, points: 15 },
    { label: "Work experience section is included", complete: resume.sections.some((section) => section.kind === "WORK"), points: 15 },
    { label: "Education section is included", complete: resume.sections.some((section) => section.kind === "EDUCATION"), points: 10 },
    { label: "Experience includes detailed descriptions", complete: resume.sections.some((section) => section.kind === "WORK" && (section.description?.trim().length ?? 0) >= 80), points: 20 },
  ];
  return {
    score: checks.reduce((total, check) => total + (check.complete ? check.points : 0), 0),
    checks,
  };
}

function sectionTypesLabel(kind: ResumeSection["kind"]) {
  const labels: Record<ResumeSection["kind"], string> = {
    WORK: "Work experience",
    EDUCATION: "Education",
    CERTIFICATION: "Certifications",
    OTHER: "Additional experience",
  };
  return labels[kind];
}
