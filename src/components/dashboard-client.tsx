"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { EMPLOYER_PLANS, type EmployerPlanKey } from "@/lib/employer-plans";
import VerifiedBadge from "@/components/verified-badge";
import FeaturedBadge from "@/components/featured-badge";
import DemoBadge from "@/components/demo-badge";
import DashboardSidebar from "@/components/dashboard-sidebar";
import ProfileAvatar from "@/components/profile-avatar";
import ProfilePictureEditor from "@/components/profile-picture-editor";
import CandidatePortfolioEditor from "@/components/candidate-portfolio-editor";
import NotificationPreferences from "@/components/notification-preferences";
import type { EmployerJobAnalytics } from "@/lib/employer-analytics";
import { JOB_POST_DETAILS_TEMPLATE } from "@/lib/job-post-details";
import type { CareerPreferences } from "@/lib/career-preferences";
import type { CandidatePortfolioData } from "@/lib/portfolio";

type BasicJob = {
  id: string;
  title: string;
  companyName: string;
  location: string;
  employmentType: string;
  status: string;
  featured?: boolean;
};

type CandidateProfile = {
  name: string;
  email: string;
  profilePictureUrl: string | null;
  phone: string | null;
  location: string | null;
  headline: string | null;
  bio: string | null;
  skills: string[];
  cvFileName: string | null;
  profileVisible: boolean;
  emailNotifications: boolean;
  smsNotifications: boolean;
  phoneVerifiedAt: string | null;
  careerPreferences: CareerPreferences;
};

type EmployerProfile = {
  id: string;
  name: string;
  email: string;
  profilePictureUrl: string | null;
  phone: string | null;
  companyName: string | null;
  companyBio: string | null;
  website: string | null;
  emailNotifications: boolean;
  companyVerification: {
    legalCompanyName: string;
    registrationAuthority: string;
    registrationNumber: string;
    status: string;
    reviewNote: string | null;
  } | null;
};

type CandidateInterview = {
  id: string;
  scheduledAt: string;
  location: string | null;
  meetingUrl: string | null;
  notes: string | null;
  status: string;
  jobTitle: string;
};

type DashboardNotification = {
  id: string;
  title: string;
  message: string;
  href: string | null;
  createdAt: string;
};

type JobAlert = {
  id: string;
  name: string;
  query: string | null;
  location: string | null;
  category: string | null;
  minSalary: number | null;
  matches: { id: string; title: string; companyName: string; location: string }[];
};

type CandidateApplication = {
  id: string;
  status: string;
  createdAt: string;
  cvViewedAt: string | null;
  job: BasicJob;
  interviews: CandidateInterview[];
  review: { id: string; status: string } | null;
  reviewEligible: boolean;
};

type SavedJob = { id: string; job: BasicJob };
type FollowedCompany = { id: string; name: string; bio: string | null; website: string | null };

type RecommendedJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  salaryMin: number | null;
  salaryMax: number | null;
  employment: string;
  workMode: string;
  experienceLevel: string | null;
  educationRequirement: string | null;
  category: string;
  posted: string;
  tags: string[];
  featured: boolean;
  demo: boolean;
  companyVerified: boolean;
};

type EmployerJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  employment: string;
  workMode: string;
  category: string;
  description: string;
  requirements: string;
  benefits: string | null;
  tags: string[];
  status: string;
  featured?: boolean;
  applications: {
    id: string;
    status: string;
    createdAt: string;
    coverLetter: string | null;
    interviews: {
      id: string;
      scheduledAt: string;
      location: string | null;
      meetingUrl: string | null;
      notes: string | null;
      status: string;
    }[];
    applicant: {
      id: string;
      name: string;
      email: string;
      profilePictureUrl: string | null;
      location: string | null;
      headline: string | null;
      cvFileName: string | null;
      skills: string[];
    };
  }[];
};

type Props =
  | {
      mode: "JOB_SEEKER";
      section: string;
      profile: CandidateProfile;
      recommendedJobs: RecommendedJob[];
      applications: CandidateApplication[];
      savedJobs: SavedJob[];
      notifications: DashboardNotification[];
      followedCompanies: FollowedCompany[];
      portfolio: CandidatePortfolioData | null;
    }
  | {
      mode: "EMPLOYER";
      section: string;
      categories: { id: string; name: string }[];
      profile: EmployerProfile;
      jobs: EmployerJob[];
      plan: "FREE" | "STARTER" | "GROWTH";
      jobPostsCreated: number;
      analytics: EmployerJobAnalytics[] | null;
      paymentConfigured: boolean;
      planExpiresAt: string | null;
      notifications: DashboardNotification[];
    };

function median(values: number[]) {
  const sorted = [...values].sort((first, second) => first - second);
  const lower = sorted[Math.floor((sorted.length - 1) / 2)];
  const upper = sorted[Math.floor(sorted.length / 2)];
  return lower === undefined || upper === undefined
    ? null
    : Math.round((lower + upper) / 2);
}

function splitList(value: string, maximumItemLength: number) {
  return [...new Set(value.split(",").map((item) => item.trim().slice(0, maximumItemLength)).filter(Boolean))].slice(0, 10);
}

export default function DashboardClient(props: Props) {
  if (props.mode === "JOB_SEEKER") {
    return <CandidateDashboard section={props.section} profile={props.profile} recommendedJobs={props.recommendedJobs} initialApplications={props.applications} initialSavedJobs={props.savedJobs} notifications={props.notifications} initialFollowedCompanies={props.followedCompanies} initialPortfolio={props.portfolio} />;
  }
  return <EmployerDashboard section={props.section} categories={props.categories} profile={props.profile} initialJobs={props.jobs} plan={props.plan} jobPostsCreated={props.jobPostsCreated} analytics={props.analytics} paymentConfigured={props.paymentConfigured} planExpiresAt={props.planExpiresAt} notifications={props.notifications} />;
}

function CandidateDashboard({
  section,
  profile,
  recommendedJobs,
  initialApplications,
  initialSavedJobs,
  notifications,
  initialFollowedCompanies,
  initialPortfolio,
}: {
  section: string;
  profile: CandidateProfile;
  recommendedJobs: RecommendedJob[];
  initialApplications: CandidateApplication[];
  initialSavedJobs: SavedJob[];
  notifications: DashboardNotification[];
  initialFollowedCompanies: FollowedCompany[];
  initialPortfolio: CandidatePortfolioData | null;
}) {
  const router = useRouter();
  const [applications, setApplications] = useState(initialApplications);
  const [savedJobs, setSavedJobs] = useState(initialSavedJobs);
  const [followedCompanies, setFollowedCompanies] = useState(initialFollowedCompanies);
  const [applicationFilter, setApplicationFilter] = useState("ALL");
  const activeApplications = applications.filter((application) => !["REJECTED", "HIRED"].includes(application.status)).length;
  const shortlistedApplications = applications.filter((application) => application.status === "SHORTLISTED").length;
  const visibleApplications = applications.filter((application) => {
    if (applicationFilter === "IN_PROGRESS") return !["REJECTED", "HIRED"].includes(application.status);
    if (applicationFilter === "INTERVIEW") return application.interviews.some((interview) => interview.status === "SCHEDULED");
    if (applicationFilter === "COMPLETED") return ["REJECTED", "HIRED"].includes(application.status);
    return applicationFilter === "ALL" || application.status === applicationFilter;
  });
  const scheduledInterviews = applications.reduce(
    (total, application) => total + application.interviews.filter((interview) => interview.status === "SCHEDULED").length,
    0,
  );
  const upcomingInterviews = applications.flatMap((application) => application.interviews
    .filter((interview) => interview.status === "SCHEDULED" && new Date(interview.scheduledAt).getTime() >= Date.now())
    .map((interview) => ({ ...interview, companyName: application.job.companyName, jobId: application.job.id })))
    .sort((first, second) => first.scheduledAt.localeCompare(second.scheduledAt));
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [location, setLocation] = useState(profile.location ?? "");
  const [headline, setHeadline] = useState(profile.headline ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [skills, setSkills] = useState(profile.skills.join(", "));
  const [profileVisible, setProfileVisible] = useState(profile.profileVisible);
  const [emailNotifications, setEmailNotifications] = useState(profile.emailNotifications);
  const [careerPreferences, setCareerPreferences] = useState(profile.careerPreferences);
  const [jobTitlePreferences, setJobTitlePreferences] = useState(profile.careerPreferences.jobTitles.join(", "));
  const [locationPreferences, setLocationPreferences] = useState(profile.careerPreferences.locations.join(", "));
  const [employmentTypePreferences, setEmploymentTypePreferences] = useState(profile.careerPreferences.employmentTypes.join(", "));
  const [workModePreferences, setWorkModePreferences] = useState(profile.careerPreferences.workModes.join(", "));
  const [cvName, setCvName] = useState(profile.cvFileName);
  const [alerts, setAlerts] = useState<JobAlert[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<{ id: string; name: string }[]>([]);
  const [salaryCategory, setSalaryCategory] = useState("ALL");
  const [salaryExpectation, setSalaryExpectation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const profileFields = [name.trim(), phone.trim(), location.trim(), headline.trim(), bio.trim(), skills.trim(), cvName];
  const completedProfileFields = profileFields.filter(Boolean).length;
  const profileCompletion = Math.round((completedProfileFields / profileFields.length) * 100);
  const nextProfileStep = !headline.trim()
    ? "Add a professional headline"
    : !skills.trim()
      ? "Add your key skills"
      : !cvName
        ? "Upload your CV"
        : !bio.trim()
          ? "Add a short introduction"
          : "Keep your profile up to date";
  const sectionTitles: Record<string, string> = {
    overview: "Your dashboard",
    applications: "Application activity",
    saved: "Saved jobs",
    companies: "Followed companies",
    alerts: "Job alerts",
    profile: "My profile",
    portfolio: "My portfolio",
    cv: "My CV",
    notifications: "Notifications",
  };
  const scoredRecommendations = recommendedJobs
    .map((job) => getJobMatch(job, skills, location, careerPreferences))
    .filter((recommendation) => recommendation.score > 0 &&
      !applications.some((application) => application.job.id === recommendation.job.id) &&
      !savedJobs.some((savedJob) => savedJob.job.id === recommendation.job.id))
    .sort((first, second) => second.score - first.score)
    .slice(0, 4);
  const salaryCategories = [...new Set(recommendedJobs.map((job) => job.category))]
    .filter(Boolean)
    .sort((first, second) => first.localeCompare(second));
  const salaryJobs = recommendedJobs.flatMap((job) => {
    if (
      job.demo ||
      (salaryCategory !== "ALL" && job.category !== salaryCategory) ||
      job.salaryMin === null ||
      job.salaryMax === null ||
      !Number.isFinite(job.salaryMin) ||
      !Number.isFinite(job.salaryMax) ||
      job.salaryMin <= 0 ||
      job.salaryMax < job.salaryMin
    ) {
      return [];
    }

    return [{ minimum: job.salaryMin, maximum: job.salaryMax }];
  });
  const salaryReference = salaryJobs.length
    ? {
        minimum: median(salaryJobs.map((job) => job.minimum)),
        maximum: median(salaryJobs.map((job) => job.maximum)),
      }
    : null;
  const salaryTarget = salaryExpectation ? Number(salaryExpectation) : null;
  const salaryAssessment = salaryReference &&
    salaryReference.minimum !== null &&
    salaryReference.maximum !== null &&
    salaryTarget !== null &&
    Number.isFinite(salaryTarget) &&
    salaryTarget > 0
    ? salaryTarget < salaryReference.minimum
      ? "below"
      : salaryTarget > salaryReference.maximum
        ? "above"
        : "within"
    : null;

  useEffect(() => {
    fetch("/api/job-alerts")
      .then(async (response) => {
        const result = (await response.json()) as { alerts?: JobAlert[]; error?: string };
        if (!response.ok || !result.alerts) throw new Error(result.error ?? "Job alerts could not be loaded.");
        setAlerts(result.alerts);
      })
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "Job alerts could not be loaded.");
      });
  }, []);

  useEffect(() => {
    fetch("/api/job-categories")
      .then(async (response) => {
        const result = (await response.json()) as { categories?: { id: string; name: string }[]; error?: string };
        if (!response.ok || !result.categories) throw new Error(result.error ?? "Job categories could not be loaded.");
        setCategoryOptions(result.categories);
      })
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "Job categories could not be loaded.");
      });
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone: phone || null,
          location: location || null,
          headline: headline || null,
          bio: bio || null,
          skills: skills.split(",").map((skill) => skill.trim()).filter(Boolean),
          profileVisible,
          emailNotifications,
          careerPreferences,
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Your profile could not be saved.");
        return;
      }

      setMessage("Your profile has been saved.");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function createAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/job-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          query: form.get("query") || null,
          location: form.get("location") || null,
          category: form.get("category") || null,
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Job alert could not be saved.");
        return;
      }

      const refreshed = await fetch("/api/job-alerts");
      const refreshedResult = (await refreshed.json()) as { alerts?: JobAlert[]; error?: string };
      if (!refreshed.ok || !refreshedResult.alerts) {
        setError(refreshedResult.error ?? "Job alert was saved but matches could not be loaded.");
        return;
      }
      setAlerts(refreshedResult.alerts);
      formElement.reset();
      setMessage("Job alert saved. Matching jobs are shown below.");
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function removeAlert(id: string) {
    try {
      const response = await fetch(`/api/job-alerts/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        setError(result.error ?? "Job alert could not be removed.");
        return;
      }

      setAlerts((items) => items.filter((item) => item.id !== id));
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function submitReview(event: FormEvent<HTMLFormElement>, applicationId: string) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId,
          rating: Number(form.get("rating")),
          title: form.get("title"),
          body: form.get("body"),
          anonymous: form.get("anonymous") === "on",
        }),
      });
      const result = (await response.json()) as { error?: string; review?: { id: string; status: string } };
      if (!response.ok || !result.review) {
        setError(result.error ?? "Your review could not be submitted.");
        return;
      }
      setApplications((current) => current.map((application) => application.id === applicationId
        ? { ...application, review: result.review! }
        : application));
      formElement.reset();
      setMessage("Review submitted for moderation.");
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function uploadCv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/profile/cv", { method: "POST", body: form });
      const result = (await response.json()) as { error?: string; fileName?: string };
      if (!response.ok || !result.fileName) {
        setError(result.error ?? "Your CV could not be uploaded.");
        return;
      }
      setCvName(result.fileName);
      setMessage("Your CV has been uploaded.");
      formElement.reset();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removeCv() {
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/profile/cv", { method: "DELETE" });
      if (!response.ok) {
        setError("Your CV could not be removed. Please try again.");
        return;
      }
      setCvName(null);
      setMessage("Your CV has been removed.");
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function removeSavedJob(jobId: string) {
    try {
      const response = await fetch(`/api/jobs/${jobId}/save`, { method: "DELETE" });
      if (!response.ok) {
        setError("This saved job could not be removed. Please try again.");
        return;
      }
      setSavedJobs((items) => items.filter((item) => item.job.id !== jobId));
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function unfollowCompany(companyId: string) {
    try {
      const response = await fetch(`/api/companies/${companyId}/follow`, { method: "DELETE" });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        setError(result.error ?? "This company could not be unfollowed.");
        return;
      }
      setFollowedCompanies((items) => items.filter((item) => item.id !== companyId));
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  return (
    <main className="dashboard-shell">
      <div className="dashboard-layout">
      <DashboardSidebar role="JOB_SEEKER" section={section} />
      <div className="dashboard-content">
      <div className="dashboard-heading">
        <p className="section-kicker">YOUR CAKREE SPACE</p>
        <h1>{section === "overview" ? `Welcome, ${profile.name.split(" ")[0]}.` : sectionTitles[section]}</h1>
        <p>{section === "overview" ? "Keep your profile ready and stay close to the roles you care about." : `Manage ${sectionTitles[section].toLowerCase()} and keep moving toward your next opportunity.`}</p>
      </div>
      {section === "overview" && <div className="dashboard-shortcuts"><Link href="/jobs">Find jobs <span aria-hidden="true">↗</span></Link><Link href="/career-resources">Career resources</Link></div>}
      {(error || message) && <p className={error ? "form-error" : "form-success"} role={error ? "alert" : "status"}>{error || message}</p>}
      {section === "overview" && <>
      <section aria-label="Profile readiness" className="profile-readiness">
        <div className="profile-readiness-copy">
          <span className="readiness-mark" aria-hidden="true">✦</span>
          <div>
            <p className="section-kicker">YOUR PROFILE READINESS</p>
            <h2>{profileCompletion === 100 ? "Your profile is looking great." : "Take one more step toward being discovered."}</h2>
            <p>{profileCompletion === 100 ? "Your key profile details are filled in. Keep them current as your experience grows." : `Next up: ${nextProfileStep.toLowerCase()}. A complete profile gives employers a clearer view of what you bring.`}</p>
          </div>
        </div>
        <div aria-label={`Profile ${profileCompletion}% complete`} className="readiness-progress">
          <div aria-hidden="true" className="readiness-progress-track"><span style={{ width: `${profileCompletion}%` }} /></div>
          <strong>{profileCompletion}%</strong>
          <a href="#candidate-profile">{profileCompletion === 100 ? "Review profile" : "Complete profile"} <span aria-hidden="true">→</span></a>
        </div>
      </section>
      <section aria-labelledby="job-matches-title" className="job-match-section">
        <div className="job-match-heading">
          <div><p className="section-kicker">PERSONALIZED FOR YOU</p><h2 id="job-matches-title">Your best job matches</h2><p>Recommendations use your skills, location, and career preferences.</p></div>
          <Link className="text-link" href="/jobs">Explore all jobs →</Link>
        </div>
        {scoredRecommendations.length > 0 ? <div className="job-match-grid">{scoredRecommendations.map(({ job, score, matchedSkills, locationMatches }) => (
          <Link className="job-match-card" href={`/jobs/${job.id}`} key={job.id}>
            <div className="job-match-card-top"><span className="job-match-score">{score}% match</span><span>{job.featured && <FeaturedBadge />}{job.demo && <DemoBadge />}</span></div>
            <strong>{job.title}</strong>
            <span className="job-match-company">{job.company}{job.companyVerified && <VerifiedBadge />}</span>
            <span className="job-match-meta">{job.location} · {job.employment}</span>
            <span className="job-match-reason">{matchedSkills.length ? `Matches your ${matchedSkills.slice(0, 3).join(", ")} skills` : locationMatches ? "Matches your preferred location" : "Recommended for you"}</span>
          </Link>
        ))}</div> : <div className="job-match-empty">
          <p>{skills.trim() || location.trim() ? "We couldn’t find a close match in current openings yet. Keep your profile current and check back soon." : "Add skills or a preferred location to your profile to get personalized job matches."}</p>
          <Link className="button button-outline" href="/dashboard/profile">Update profile</Link>
        </div>}
      </section>
      <div aria-label="Application overview" className="application-overview">
        <div><strong>{applications.length}</strong><span>Total applications</span></div>
        <div><strong>{activeApplications}</strong><span>Still in progress</span></div>
        <div><strong>{shortlistedApplications}</strong><span>Shortlisted</span></div>
        <div><strong>{scheduledInterviews}</strong><span>Interviews scheduled</span></div>
      </div>
      {upcomingInterviews.length > 0 && <section aria-labelledby="upcoming-interviews-title" className="upcoming-interviews">
        <div className="upcoming-interviews-heading">
          <span className="upcoming-interviews-icon" aria-hidden="true">◷</span>
          <div><p className="section-kicker">COMING UP</p><h2 id="upcoming-interviews-title">Your next interviews</h2></div>
        </div>
        <div className="upcoming-interview-list">{upcomingInterviews.map((interview) => (
          <article className="upcoming-interview" key={interview.id}>
            <div><strong>{interview.jobTitle}</strong><p>{interview.companyName} · {formatDateTime(interview.scheduledAt)}</p></div>
            {interview.meetingUrl
              ? <a className="button button-outline" href={interview.meetingUrl} rel="noreferrer" target="_blank">Join interview <span aria-hidden="true">↗</span></a>
              : interview.location && <span className="upcoming-interview-location">{interview.location}</span>}
          </article>
        ))}</div>
      </section>}
      </>}
      {section === "overview" && <div className="dashboard-quick-links">
        <Link href="/dashboard/applications"><strong>Applications</strong><span>Follow interview and hiring updates →</span></Link>
        <Link href="/dashboard/saved"><strong>Saved jobs</strong><span>Return to roles you want to explore →</span></Link>
        <Link href="/dashboard/alerts"><strong>Job alerts</strong><span>Get new opportunities that fit →</span></Link>
        <Link href="/dashboard/profile"><strong>My profile</strong><span>Keep your professional details current →</span></Link>
      </div>}
      <div className={`dashboard-columns${["overview", "profile", "portfolio", "companies", "applications", "saved", "alerts", "cv", "notifications"].includes(section) ? " dashboard-single-column" : ""}`}>
        <div className="dashboard-main-column">
          {section === "profile" &&
          <section className="dashboard-card" id="candidate-profile">
            <div className="dashboard-card-heading"><div><p className="section-kicker">YOUR STORY</p><h2>Candidate profile</h2></div><span className="profile-badge">{profile.email}</span></div>
            <ProfilePictureEditor initialPictureUrl={profile.profilePictureUrl} name={name} />
            <form className="dashboard-form" onSubmit={saveProfile}>
              <label>Full name<input maxLength={80} minLength={2} onChange={(event) => setName(event.target.value)} required value={name} /></label>
              <label>Email address<input disabled value={profile.email} /></label>
              <label>Phone number<input maxLength={30} onChange={(event) => setPhone(event.target.value)} placeholder="+8801XXXXXXXXX" value={phone} /></label>
              <label>Preferred location<input maxLength={100} onChange={(event) => setLocation(event.target.value)} placeholder="Dhaka or open to remote" value={location} /></label>
              <label className="full-width">Professional headline<input maxLength={140} onChange={(event) => setHeadline(event.target.value)} placeholder="e.g. Product designer making useful things" value={headline} /></label>
              <label className="full-width">About you<textarea maxLength={3000} onChange={(event) => setBio(event.target.value)} placeholder="Share a little about your experience and what you’re looking for." rows={4} value={bio} /></label>
              <label className="full-width">Skills <span className="label-hint">Separate skills with commas</span><input maxLength={1200} onChange={(event) => setSkills(event.target.value)} placeholder="Figma, user research, prototyping" value={skills} /></label>
              <div className="full-width career-preferences-fields">
                <h3>Career preferences</h3>
                <p className="label-hint">Used to personalize job recommendations. Separate multiple values with commas.</p>
                <label>Target job titles<input maxLength={800} onChange={(event) => {
                  setJobTitlePreferences(event.target.value);
                  setCareerPreferences((current) => ({ ...current, jobTitles: splitList(event.target.value, 80) }));
                }} placeholder="Product Designer, UX Researcher" value={jobTitlePreferences} /></label>
                <label>Preferred locations<input maxLength={800} onChange={(event) => {
                  setLocationPreferences(event.target.value);
                  setCareerPreferences((current) => ({ ...current, locations: splitList(event.target.value, 80) }));
                }} placeholder="Dhaka, Remote" value={locationPreferences} /></label>
                <label>Employment types<input maxLength={400} onChange={(event) => {
                  setEmploymentTypePreferences(event.target.value);
                  setCareerPreferences((current) => ({ ...current, employmentTypes: splitList(event.target.value, 40) }));
                }} placeholder="Full-time, Internship" value={employmentTypePreferences} /></label>
                <label>Work modes<input maxLength={200} onChange={(event) => {
                  setWorkModePreferences(event.target.value);
                  setCareerPreferences((current) => ({ ...current, workModes: splitList(event.target.value, 40) }));
                }} placeholder="Remote, Hybrid" value={workModePreferences} /></label>
                <label>Minimum monthly salary (BDT)<input inputMode="numeric" max="100000000" min="0" onChange={(event) => setCareerPreferences((current) => ({ ...current, minimumSalary: event.target.value ? Number(event.target.value) : null }))} type="number" value={careerPreferences.minimumSalary ?? ""} /></label>
                <label>Experience level<input maxLength={80} onChange={(event) => setCareerPreferences((current) => ({ ...current, experienceLevel: event.target.value || null }))} placeholder="Mid-level" value={careerPreferences.experienceLevel ?? ""} /></label>
                <label className="full-width">Education requirement<input maxLength={120} onChange={(event) => setCareerPreferences((current) => ({ ...current, educationRequirement: event.target.value || null }))} placeholder="Bachelor’s degree or equivalent" value={careerPreferences.educationRequirement ?? ""} /></label>
                <fieldset className="career-category-options full-width">
                  <legend>Preferred job categories</legend>
                  {categoryOptions.length > 0 ? categoryOptions.map((category) => <label className="visibility-option" key={category.id}>
                    <input checked={careerPreferences.categories.includes(category.name)} className="visibility-checkbox" onChange={(event) => setCareerPreferences((current) => ({
                      ...current,
                      categories: event.target.checked
                        ? [...current.categories, category.name]
                        : current.categories.filter((name) => name !== category.name),
                    }))} type="checkbox" />
                    {category.name}
                  </label>) : <span className="label-hint">No job categories are available yet.</span>}
                </fieldset>
              </div>
              <label className="full-width"><span>Employer search visibility</span><span className="visibility-option"><input checked={profileVisible} className="visibility-checkbox" onChange={(event) => setProfileVisible(event.target.checked)} type="checkbox" /><span>Allow employers to find my name, profile picture, headline, location, bio, and skills. Contact details and CV stay private. Employers you apply to can also see your profile picture.</span></span></label>
              <label className="full-width"><span>Email updates</span><span className="visibility-option"><input checked={emailNotifications} className="visibility-checkbox" onChange={(event) => setEmailNotifications(event.target.checked)} type="checkbox" /><span>Send me interview and application updates, plus matching job-alert emails.</span></span></label>
              <button className="button button-primary" disabled={busy} type="submit">{busy ? "Saving..." : "Save profile"}</button>
            </form>
            <NotificationPreferences
              key={`${phone}:${phone === (profile.phone ?? "") ? profile.phoneVerifiedAt : "unverified"}`}
              phone={phone}
              savedPhone={profile.phone ?? ""}
              phoneVerifiedAt={phone === (profile.phone ?? "") ? profile.phoneVerifiedAt : null}
              smsNotifications={profile.smsNotifications && phone === (profile.phone ?? "")}
            />
          </section>}

          {section === "portfolio" && <CandidatePortfolioEditor
            initialPortfolio={initialPortfolio}
            name={profile.name}
            profileHeadline={profile.headline}
          />}

          {section === "companies" && <section className="dashboard-card">
            <div className="dashboard-card-heading"><div><p className="section-kicker">COMPANY UPDATES</p><h2>Followed companies</h2></div><span className="count-badge">{followedCompanies.length}</span></div>
            {followedCompanies.length ? <div className="dashboard-list">{followedCompanies.map((company) => (
              <article className="activity-row" key={company.id}>
                <div><Link className="activity-title" href={`/companies/${company.id}`}>{company.name}</Link>{company.bio && <p>{company.bio}</p>}{company.website && <a className="text-link" href={company.website} rel="noreferrer" target="_blank">Company website ↗</a>}</div>
                <button className="subtle-button" onClick={() => void unfollowCompany(company.id)} type="button">Unfollow</button>
              </article>
            ))}</div> : <div className="dashboard-empty"><p>Follow companies to keep track of their profiles and new job posts.</p><Link className="text-link" href="/companies">Explore companies →</Link></div>}
          </section>}

          {section === "applications" &&
          <section className="dashboard-card" id="candidate-applications">
            <div className="dashboard-card-heading"><div><p className="section-kicker">YOUR APPLICATIONS</p><h2>Application activity</h2></div><span className="count-badge">{applications.length}</span></div>
            {applications.length > 0 && <div aria-label="Filter applications" className="application-filters">
              {[
                { value: "ALL", label: "All", count: applications.length },
                { value: "IN_PROGRESS", label: "In progress", count: activeApplications },
                { value: "SHORTLISTED", label: "Shortlisted", count: shortlistedApplications },
                { value: "INTERVIEW", label: "Interview", count: applications.filter((application) => application.interviews.some((interview) => interview.status === "SCHEDULED")).length },
                { value: "COMPLETED", label: "Completed", count: applications.filter((application) => ["REJECTED", "HIRED"].includes(application.status)).length },
              ].map((filter) => <button aria-pressed={applicationFilter === filter.value} className="application-filter" key={filter.value} onClick={() => setApplicationFilter(filter.value)} type="button">{filter.label}<span>{filter.count}</span></button>)}
            </div>}
            {applications.length ? visibleApplications.length ? <div className="dashboard-list">{visibleApplications.map((application) => (
              <article className="activity-row" key={application.id}>
                <div><Link className="activity-title" href={`/jobs/${application.job.id}`}>{application.job.title}</Link><p>{application.job.companyName} · {application.job.location}</p>{application.interviews.filter((interview) => interview.status === "SCHEDULED").map((interview) => <p key={interview.id}>Interview: {formatDateTime(interview.scheduledAt)}{interview.location ? ` · ${interview.location}` : ""}{interview.meetingUrl ? <> · <a className="text-link" href={interview.meetingUrl} rel="noreferrer" target="_blank">Join meeting</a></> : ""}{interview.notes ? ` · ${interview.notes}` : ""}</p>)}
                  {application.status === "HIRED" && application.reviewEligible && !application.review && <form className="stacked-form no-print" onSubmit={(event) => submitReview(event, application.id)}>
                    <strong>Review your experience with {application.job.companyName}</strong>
                    <label>Rating<select defaultValue="5" name="rating">{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}</select></label>
                    <label>Review title<input maxLength={120} minLength={3} name="title" required /></label>
                    <label>Review<textarea maxLength={3000} minLength={20} name="body" required rows={3} /></label>
                    <label className="visibility-option"><input className="visibility-checkbox" name="anonymous" type="checkbox" /> Post anonymously</label>
                    <button className="button button-outline" type="submit">Submit review</button>
                  </form>}
                  {application.review && <p className="label-hint">Review status: {application.review.status.toLowerCase()}</p>}
                </div>
                <div className="activity-status"><span className={`status-pill status-${application.status.toLowerCase()}`}>{statusLabel(application.status)}</span><small>{formatDate(application.createdAt)}</small></div>
                <ol aria-label="Application progress" className="application-progress">
                  <li className="application-progress-complete"><span>Submitted</span></li>
                  <li className={application.cvViewedAt ? "application-progress-complete" : ""}><span>{application.cvViewedAt ? "CV viewed" : "Awaiting CV review"}</span></li>
                  <li className={["SHORTLISTED", "HIRED"].includes(application.status) ? "application-progress-complete" : ""}><span>Shortlisted</span></li>
                  <li className={application.interviews.some((interview) => interview.status === "SCHEDULED") ? "application-progress-complete" : ""}><span>Interview</span></li>
                  <li className={["HIRED", "REJECTED"].includes(application.status) ? "application-progress-complete" : ""}><span>{application.status === "HIRED" ? "Selected" : application.status === "REJECTED" ? "Rejected" : "Decision"}</span></li>
                </ol>
              </article>
            ))}</div> : <div className="dashboard-empty"><p>No applications in this view yet.</p><button className="subtle-button" onClick={() => setApplicationFilter("ALL")} type="button">Show all applications</button></div> : <div className="dashboard-empty"><p>You haven’t applied for a role yet.</p><Link className="text-link" href="/jobs">Explore open jobs →</Link></div>}
          </section>}

          {section === "saved" &&
          <section className="dashboard-card" id="candidate-saved">
            <div className="dashboard-card-heading"><div><p className="section-kicker">SAVED FOR LATER</p><h2>Saved jobs</h2></div><span className="count-badge">{savedJobs.length}</span></div>
            {savedJobs.length ? <div className="dashboard-list">{savedJobs.map((saved) => (
              <article className="activity-row" key={saved.id}>
                <div><Link className="activity-title" href={`/jobs/${saved.job.id}`}>{saved.job.title}</Link><p>{saved.job.companyName} · {saved.job.location}</p></div>
                <button className="subtle-button" onClick={() => removeSavedJob(saved.job.id)} type="button">Remove</button>
              </article>
            ))}</div> : <div className="dashboard-empty"><p>Save interesting roles and they’ll be waiting here.</p><Link className="text-link" href="/jobs">Find a job →</Link></div>}
          </section>}

          {section === "alerts" &&
          <section className="dashboard-card" id="candidate-alerts">
            <div className="dashboard-card-heading"><div><p className="section-kicker">STAY IN THE LOOP</p><h2>Job alerts</h2></div><span className="count-badge">{alerts.length}</span></div>
            <form className="dashboard-form" onSubmit={createAlert}>
              <label>Alert name<input maxLength={80} minLength={2} name="name" placeholder="Remote product jobs" required /></label>
              <label>Keywords<input maxLength={100} name="query" placeholder="Designer, React..." /></label>
              <label>Location<input maxLength={100} name="location" placeholder="Dhaka or Remote" /></label>
              <label>Category<select defaultValue="" name="category"><option value="">Any category</option>{categoryOptions.map((item) => <option key={item.id}>{item.name}</option>)}</select></label>
              <button className="button button-outline" type="submit">Save job alert</button>
            </form>
            {alerts.length ? <div className="dashboard-list">{alerts.map((alert) => (
              <article className="activity-row" key={alert.id}>
                <div><strong>{alert.name}</strong><p>{alert.matches.length ? alert.matches.map((job) => <span key={job.id}><Link className="text-link" href={`/jobs/${job.id}`}>{job.title}</Link> · {job.companyName} · {job.location}<br /></span>) : "No matching jobs yet. New matches will appear here."}</p></div>
                <button className="subtle-button" onClick={() => removeAlert(alert.id)} type="button">Remove</button>
              </article>
            ))}</div> : <div className="dashboard-empty"><p>Save a search to see matching jobs here whenever you return.</p></div>}
          </section>}
        </div>

        <aside className="dashboard-side-column">
          {section === "overview" &&
          <section aria-labelledby="salary-calculator-title" className="dashboard-card salary-calculator-card">
            <div className="dashboard-card-heading"><div><p className="section-kicker">CAREER PLANNING</p><h2 id="salary-calculator-title">Salary expectation</h2></div></div>
            <p className="salary-calculator-intro">Compare your monthly target with salary ranges on current recommended jobs.</p>
            <div className="dashboard-form">
              <label>Job category<select onChange={(event) => setSalaryCategory(event.target.value)} value={salaryCategory}><option value="ALL">All recommended roles</option>{salaryCategories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label>Target monthly salary (BDT)<input inputMode="numeric" min="1" onChange={(event) => setSalaryExpectation(event.target.value)} placeholder="e.g. 50000" step="1000" type="number" value={salaryExpectation} /></label>
            </div>
            {salaryReference && salaryReference.minimum !== null && salaryReference.maximum !== null
              ? <div className="salary-benchmark">
                  <span>Typical listed range · {salaryJobs.length} {salaryJobs.length === 1 ? "job" : "jobs"}</span>
                  <strong>৳{salaryReference.minimum.toLocaleString("en-BD")} – ৳{salaryReference.maximum.toLocaleString("en-BD")}</strong>
                  {salaryAssessment === "below" && <p>Your target is below the listed range. Consider your experience and the role requirements when setting expectations.</p>}
                  {salaryAssessment === "within" && <p>Your target is within the listed range.</p>}
                  {salaryAssessment === "above" && <p>Your target is above the listed range. Be ready to explain the experience and skills that support it.</p>}
                  {!salaryAssessment && <p>Enter a target salary to compare it with these listings.</p>}
                  <small>Based on employer-posted ranges in your recommendations, not a guaranteed market rate.</small>
                </div>
              : <p className="salary-benchmark-empty">No recommended jobs in this category currently include a complete salary range.</p>}
          </section>}
          {section === "cv" &&
          <section className="dashboard-card">
            <p className="section-kicker">CAREER TOOLS</p><h2>Build your resume</h2>
            <p>Turn your profile and experience into a polished, printable resume.</p>
            <Link className="button button-outline" href="/resume">Open resume builder</Link>
          </section>}
          {section === "cv" &&
          <section className="dashboard-card cv-card">
            <p className="section-kicker">YOUR CV</p><h2>Make it easy to say yes.</h2>            <p>Upload a PDF or DOCX CV (up to 5 MB). Employers can access it when you apply for their job.</p>
            {cvName ? <div className="cv-file"><a href="/api/profile/cv">{cvName}</a><button className="subtle-button" onClick={removeCv} type="button">Remove</button></div> : <p className="cv-empty">No CV uploaded yet</p>}
            <form className="cv-upload" onSubmit={uploadCv}>
              <label className="upload-field">Choose a CV<input accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" name="cv" required type="file" /></label>
              <button className="button button-outline" disabled={busy} type="submit">{busy ? "Uploading..." : "Upload CV"}</button>
            </form>
          </section>}
          {section === "overview" && <section className="dashboard-tip"><p className="section-kicker">A QUICK TIP</p><h2>Keep your profile fresh.</h2><p>A clear headline and a few relevant skills help employers understand what you bring.</p></section>}
        </aside>
      </div>
      {section === "notifications" && <NotificationPanel notifications={notifications} />}
      </div>
      </div>
    </main>
  );
}

function EmployerDashboard({
  section,
  categories,
  profile,
  initialJobs,
  plan: initialPlan,
  jobPostsCreated: initialJobPostsCreated,
  analytics,
  paymentConfigured,
  planExpiresAt,
  notifications,
}: {
  section: string;
  categories: { id: string; name: string }[];
  profile: EmployerProfile;
  initialJobs: EmployerJob[];
  plan: EmployerPlanKey;
  jobPostsCreated: number;
  analytics: EmployerJobAnalytics[] | null;
  paymentConfigured: boolean;
  planExpiresAt: string | null;
  notifications: DashboardNotification[];
}) {
  const [jobs, setJobs] = useState(initialJobs);
  const [applicantSearch, setApplicantSearch] = useState("");
  const [applicationStatusFilter, setApplicationStatusFilter] = useState("ALL");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [companyName, setCompanyName] = useState(profile.companyName ?? "");
  const [companyBio, setCompanyBio] = useState(profile.companyBio ?? "");
  const [website, setWebsite] = useState(profile.website ?? "");
  const [verification, setVerification] = useState(profile.companyVerification);
  const [legalCompanyName, setLegalCompanyName] = useState(profile.companyVerification?.legalCompanyName ?? "");
  const [registrationAuthority, setRegistrationAuthority] = useState(profile.companyVerification?.registrationAuthority ?? "RJSC");
  const [registrationNumber, setRegistrationNumber] = useState(profile.companyVerification?.registrationNumber ?? "");
  const [emailNotifications, setEmailNotifications] = useState(profile.emailNotifications);
  const [plan, setPlan] = useState<EmployerPlanKey>(initialPlan);
  const [jobPostsCreated, setJobPostsCreated] = useState(initialJobPostsCreated);
  const [candidateResults, setCandidateResults] = useState<{
    id: string;
    name: string;
    headline: string | null;
    profilePictureUrl: string | null;
    location: string | null;
    bio: string | null;
    skills: string[];
  }[]>([]);
  const [candidateSearchError, setCandidateSearchError] = useState("");
  const paymentResult = useSearchParams().get("payment");
  const paymentMessages: Record<string, string> = {
    success: "bKash payment verified. Your package is active for 30 days.",
    cancelled: "Checkout was cancelled. Your package was not changed.",
    failed: "Payment was not verified, so your package was not changed.",
    expired: "The checkout session expired. Please start again.",
    pending: "Payment is still being verified. Refresh this dashboard in a moment.",
    invalid: "The payment callback could not be matched to an order.",
  };
  const paymentMessage = paymentResult ? paymentMessages[paymentResult] : undefined;

  async function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName, companyBio: companyBio || null, website: website || null, emailNotifications }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Company profile could not be saved.");
        return;
      }
      setMessage("Company profile saved.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/company-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ legalCompanyName, registrationAuthority, registrationNumber }),
      });
      const result = (await response.json()) as {
        error?: string;
        verification?: EmployerProfile["companyVerification"];
      };
      if (!response.ok || !result.verification) {
        setError(result.error ?? "Your verification request could not be submitted.");
        return;
      }
      setVerification(result.verification);
      setMessage("Company registration details submitted for review.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function createJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const payload = {
      title: form.get("title"),
      category: form.get("category"),
      details: form.get("details"),
    };
    try {
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string; job?: Omit<EmployerJob, "applications"> };
      if (!response.ok || !result.job) {
        setError(result.error ?? "The job could not be published.");
        return;
      }
      setJobs((current) => [{ ...result.job!, applications: [] }, ...current]);
      setJobPostsCreated((current) => current + 1);
      formElement.reset();
      setMessage("Your job is live and accepting applications.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function updateJobStatus(jobId: string, status: "ACTIVE" | "CLOSED") {
    try {
      const response = await fetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Could not update job status.");
        return;
      }
      setJobs((current) => current.map((job) => job.id === jobId ? { ...job, status } : job));
      setMessage(status === "CLOSED" ? "Job closed." : "Job reopened.");
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function updateApplication(applicationId: string, status: string) {
    try {
      const response = await fetch(`/api/applications/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Could not update applicant status.");
        return;
      }
      setJobs((current) => current.map((job) => ({
        ...job,
        applications: job.applications.map((application) => application.id === applicationId
          ? { ...application, status }
          : application),
      })));
      setMessage("Applicant status updated.");
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function scheduleInterview(event: FormEvent<HTMLFormElement>, applicationId: string) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const localDate = String(form.get("scheduledAt") ?? "");
    const scheduledAt = new Date(localDate);
    if (!localDate || !Number.isFinite(scheduledAt.getTime())) {
      setError("Choose a valid interview date and time.");
      return;
    }
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/applications/${applicationId}/interviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledAt: scheduledAt.toISOString(),
          location: form.get("location") || null,
          meetingUrl: form.get("meetingUrl") || null,
          notes: form.get("notes") || null,
        }),
      });
      const result = (await response.json()) as { error?: string; interview?: EmployerJob["applications"][number]["interviews"][number] };
      if (!response.ok || !result.interview) {
        setError(result.error ?? "Interview could not be scheduled.");
        return;
      }
      setJobs((current) => current.map((job) => ({
        ...job,
        applications: job.applications.map((application) => application.id === applicationId
          ? { ...application, interviews: [...application.interviews, result.interview!] }
          : application),
      })));
      formElement.reset();
      setMessage("Interview scheduled and candidate notified.");
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function searchCandidates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const query = String(form.get("query") ?? "").trim();
    const location = String(form.get("location") ?? "").trim();
    if (query) params.set("q", query);
    if (location) params.set("location", location);
    setCandidateSearchError("");
    try {
      const response = await fetch(`/api/candidates?${params.toString()}`);
      const result = (await response.json()) as { candidates?: typeof candidateResults; error?: string };
      if (!response.ok || !result.candidates) {
        setCandidateSearchError(result.error ?? "Candidate search could not be completed.");
        return;
      }
      setCandidateResults(result.candidates);
    } catch {
      setCandidateSearchError("Could not reach the server. Please try again.");
    }
  }

  async function changePlan(nextPlan: EmployerPlanKey) {
    setError("");
    setMessage("");
    try {
      const isPaid = nextPlan !== "FREE";
      const response = await fetch(isPaid ? "/api/employer/payments" : "/api/employer/plan", {
        method: isPaid ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: nextPlan }),
      });
      const result = (await response.json()) as { error?: string; checkoutUrl?: string };
      if (!response.ok) {
        setError(result.error ?? "Package could not be changed.");
        return;
      }
      if (isPaid) {
        if (!result.checkoutUrl) {
          setError("bKash did not return a checkout link. Your package has not changed.");
          return;
        }
        window.location.assign(result.checkoutUrl);
        return;
      }
      setPlan(nextPlan);
      setMessage("Package changed to Free.");
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  const allApplications = jobs.flatMap((job) => job.applications);
  const totalApplications = allApplications.length;
  const activeJobCount = jobs.filter((job) => job.status === "ACTIVE").length;
  const totalJobPostLimit = EMPLOYER_PLANS[plan].totalJobPostLimit;
  const totalJobPostLimitReached = totalJobPostLimit !== null && jobPostsCreated >= totalJobPostLimit;
  const inReviewCount = allApplications.filter((application) => ["SUBMITTED", "REVIEWING"].includes(application.status)).length;
  const shortlistedCount = allApplications.filter((application) => application.status === "SHORTLISTED").length;
  const interviewCount = allApplications.filter((application) => application.interviews.some((interview) => interview.status === "SCHEDULED")).length;
  const pipelineStages = [
    { value: "SUBMITTED", label: "New", count: allApplications.filter((application) => application.status === "SUBMITTED").length },
    { value: "REVIEWING", label: "In review", count: allApplications.filter((application) => application.status === "REVIEWING").length },
    { value: "SHORTLISTED", label: "Shortlisted", count: shortlistedCount },
    { value: "HIRED", label: "Hired", count: allApplications.filter((application) => application.status === "HIRED").length },
  ];
  const hiringFocus = inReviewCount > 0
    ? {
        title: `${inReviewCount} application${inReviewCount === 1 ? "" : "s"} need your attention.`,
        description: "Review new candidates and keep your hiring pipeline moving.",
        href: "#employer-applications",
        action: "Review applicants",
      }
    : activeJobCount === 0
      ? {
          title: "Your next great hire starts with a job post.",
          description: "Share an opening with candidates across Bangladesh.",
          href: "#employer-post-job",
          action: "Post your first job",
        }
      : {
          title: "Your active openings are ready for candidates.",
          description: "Search profiles from job seekers who opted into employer discovery.",
          href: "#employer-candidates",
          action: "Find candidates",
        };
  const sectionTitles: Record<string, string> = {
    overview: "Hiring overview",
    "post-job": "Post a job2",
    jobs: "Job postings",
    applicants: "Applicants",
    analytics: "Job analytics",
    candidates: "Find candidates",
    company: "Company profile",
    verification: "Company verification",
    plan: "Hiring package",
    notifications: "Notifications",
  };
  const singleColumnSections = ["overview", "post-job", "jobs", "applicants", "analytics", "candidates", "company", "verification", "plan", "notifications"];

  return (
    <main className="dashboard-shell">
      <div className="dashboard-layout">
      <DashboardSidebar role="EMPLOYER" section={section} />
      <div className="dashboard-content">
      <div className="dashboard-heading">
        <p className="section-kicker">EMPLOYER WORKSPACE</p>
        <h1>{section === "overview" ? `${profile.companyName || "Your company"} dashboard` : sectionTitles[section]}</h1>
        <p>{section === "overview" ? "Post openings and keep your hiring moving." : `Manage ${sectionTitles[section].toLowerCase()} and keep your hiring moving.`}</p>
      </div>
      {section === "overview" && <div className="dashboard-quick-links">
        <Link href="/dashboard/post-job"><strong>Post a job1</strong><span>Publish a new opportunity →</span></Link>
        <Link href="/dashboard/jobs"><strong>Job postings</strong><span>Manage your active openings →</span></Link>
        <Link href="/dashboard/applicants"><strong>Applicants</strong><span>Review candidates and schedule interviews →</span></Link>
        <Link href="/dashboard/candidates"><strong>Find candidates</strong><span>Search profiles shared for discovery →</span></Link>
      </div>}
      {(error || message || paymentMessage) && <p className={error ? "form-error" : "form-success"} role={error ? "alert" : "status"}>{error || message || paymentMessage}</p>}
      {section === "overview" && <>
      <div className="employer-stats"><div><strong>{activeJobCount}</strong><span>Active jobs</span></div><div><strong>{totalApplications}</strong><span>Applications</span></div><div><strong>{inReviewCount}</strong><span>To review</span></div><div><strong>{shortlistedCount}</strong><span>Shortlisted</span></div></div>
      <div className="hiring-focus">
        <div><strong>{hiringFocus.title}</strong><p>{hiringFocus.description}</p></div>
        <a href={hiringFocus.href}>{hiringFocus.action} →</a>
      </div>
      <section aria-label="Hiring pipeline" className="hiring-pipeline">
        <div className="hiring-pipeline-heading"><div><p className="section-kicker">HIRING PIPELINE</p><h2>See where candidates are</h2></div><a href="#employer-applications">Manage applicants <span aria-hidden="true">→</span></a></div>
        <div className="hiring-pipeline-stages">
          {pipelineStages.map((stage) => <button aria-pressed={applicationStatusFilter === stage.value} className="hiring-pipeline-stage" key={stage.value} onClick={() => { setApplicationStatusFilter(stage.value); document.getElementById("employer-applications")?.scrollIntoView({ behavior: "smooth" }); }} type="button">
            <span className="hiring-pipeline-stage-label">{stage.label}</span><strong>{stage.count}</strong><span className="hiring-pipeline-track"><span style={{ width: `${totalApplications ? Math.max(5, (stage.count / totalApplications) * 100) : 0}%` }} /></span>
          </button>)}
          <div className="hiring-pipeline-stage hiring-pipeline-interviews"><span className="hiring-pipeline-stage-label">Interviews scheduled</span><strong>{interviewCount}</strong><span className="hiring-pipeline-stage-note">Across all your openings</span></div>
        </div>
      </section>
      </>}
      <div className={`dashboard-columns employer-columns${singleColumnSections.includes(section) ? " dashboard-single-column" : ""}`}>
        <div className="dashboard-main-column">
          {section === "analytics" && (analytics
            ? <JobAnalyticsPanel analytics={analytics} />
            : <section className="dashboard-card">
              <p className="section-kicker">GROWTH FEATURE</p>
              <h2>Understand what’s working</h2>
              <p className="plan-feature-copy">See job views, apply clicks, and application conversion for every opening over the last 30 days.</p>
              <Link className="button button-primary" href="/dashboard/plan">Explore the Growth package</Link>
            </section>)}
          {section === "post-job" &&
          <section className="dashboard-card" id="employer-post-job">
            <form className="dashboard-form" onSubmit={createJob}>
              <label className="full-width">Job title<input maxLength={140} minLength={3} name="title" placeholder="e.g. Senior Product Designer" required /></label>
              <label>Category<select defaultValue="" name="category" required><option disabled value="">Select a category</option>{categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}</select></label>
              {categories.length === 0 && <p className="form-error full-width">No active job categories are available. Please contact the administrator.</p>}
              <label className="full-width">Job post details <span className="label-hint">Complete each section in order. The deadline cannot be more than one month from posting.</span><textarea maxLength={10000} minLength={30} name="details" required rows={24} defaultValue={JOB_POST_DETAILS_TEMPLATE} /></label>
              <p className="label-hint">Package usage: {activeJobCount} / {EMPLOYER_PLANS[plan].activeJobLimit} active jobs{totalJobPostLimit !== null ? ` · ${jobPostsCreated} / ${totalJobPostLimit} lifetime posts` : ""}</p>
              <button className="button button-primary" disabled={busy || categories.length === 0 || activeJobCount >= EMPLOYER_PLANS[plan].activeJobLimit || totalJobPostLimitReached} type="submit">{categories.length === 0 ? "No job categories available" : activeJobCount >= EMPLOYER_PLANS[plan].activeJobLimit ? "Active-job limit reached" : totalJobPostLimitReached ? "Free post limit reached" : busy ? "Publishing..." : "Publish job"}</button>
            </form>
          </section>}

          {(section === "jobs" || section === "applicants") &&
          <section className="dashboard-card" id="employer-applications">
            <div className="dashboard-card-heading"><div><p className="section-kicker">YOUR OPENINGS</p><h2>Job postings</h2></div><span className="count-badge">{jobs.length}</span></div>
            {section === "applicants" && jobs.length > 0 && <div className="applicant-filters">
              <label>Find an applicant<input onChange={(event) => setApplicantSearch(event.target.value)} placeholder="Name, email, skills, or job title" value={applicantSearch} /></label>
              <label>Application stage<select onChange={(event) => setApplicationStatusFilter(event.target.value)} value={applicationStatusFilter}>
                <option value="ALL">All stages</option>
                {["SUBMITTED", "REVIEWING", "SHORTLISTED", "REJECTED", "HIRED"].map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
              </select></label>
            </div>}
            {jobs.length ? <div className="dashboard-list">{jobs.map((job) => {
              const normalizedSearch = applicantSearch.trim().toLowerCase();
              const visibleApplications = job.applications.filter((application) => {
                const matchesStatus = applicationStatusFilter === "ALL" || application.status === applicationStatusFilter;
                const searchable = `${application.applicant.name} ${application.applicant.email} ${application.applicant.headline ?? ""} ${application.applicant.skills.join(" ")} ${job.title}`.toLowerCase();
                return matchesStatus && (!normalizedSearch || searchable.includes(normalizedSearch));
              });
              return (
              <article className="employer-job-card" key={job.id}>
                <div className="employer-job-heading"><div><h3><Link href={`/jobs/${job.id}`}>{job.title}</Link>{job.featured && <FeaturedBadge />}</h3><p>{job.location} · {job.employment} · {job.salary} / month</p></div><span className={`status-pill status-${job.status.toLowerCase()}`}>{statusLabel(job.status)}</span></div>
                <div className="applicant-list-heading"><strong>{job.applications.length} {job.applications.length === 1 ? "application" : "applications"}</strong><button className="subtle-button" onClick={() => updateJobStatus(job.id, job.status === "ACTIVE" ? "CLOSED" : "ACTIVE")} type="button">{job.status === "ACTIVE" ? "Close job" : "Reopen job"}</button></div>
                {section === "jobs" && <p className="applicant-filter-empty"><Link className="text-link" href="/dashboard/applicants">Review applicants →</Link></p>}
                {section === "applicants" && (visibleApplications.length > 0 ? <div className="applicant-list">{visibleApplications.map((application) => (
                  <div className="applicant-row" key={application.id}>
                    <div className="applicant-profile"><ProfileAvatar className="applicant-profile-avatar" name={application.applicant.name} pictureUrl={application.applicant.profilePictureUrl} /><div><strong>{application.applicant.name}</strong><p>{application.applicant.headline || application.applicant.location || application.applicant.email}</p>{application.applicant.skills.length > 0 && <small>{application.applicant.skills.join(" · ")}</small>}{application.coverLetter && <blockquote>{application.coverLetter}</blockquote>}{application.applicant.cvFileName && <a className="cv-download-link" href={`/api/applications/${application.id}/cv`}>Download CV · {application.applicant.cvFileName}</a>}
                      {application.interviews.filter((interview) => interview.status === "SCHEDULED").map((interview) => <p key={interview.id}>Interview: {formatDateTime(interview.scheduledAt)}{interview.location ? ` · ${interview.location}` : ""}{interview.meetingUrl ? <> · <a className="text-link" href={interview.meetingUrl} rel="noreferrer" target="_blank">Meeting link</a></> : ""}</p>)}
                      <form className="stacked-form" onSubmit={(event) => scheduleInterview(event, application.id)}>
                        <label>Schedule an interview<input min={localDateTimeMinimum()} name="scheduledAt" required type="datetime-local" /></label>
                        <label>Location<input maxLength={200} name="location" placeholder="Office / video call" /></label>
                        <label>Meeting URL<input maxLength={500} name="meetingUrl" placeholder="https://..." type="url" /></label>
                        <label>Candidate note<textarea maxLength={2000} name="notes" rows={2} /></label>
                        <button className="button button-outline" type="submit">Schedule interview</button>
                      </form>
                    </div></div>
                    <label className="status-select-label">Application status<select aria-label={`Status for ${application.applicant.name}`} onChange={(event) => updateApplication(application.id, event.target.value)} value={application.status}>{["SUBMITTED", "REVIEWING", "SHORTLISTED", "REJECTED", "HIRED"].map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></label>
                  </div>
                ))}</div> : job.applications.length > 0
                  ? <p className="applicant-filter-empty">No applicants match these filters.</p>
                  : <p className="applicant-filter-empty">No applications yet. Applicants will appear here when they apply.</p>)}
              </article>
              );
            })}</div> : <div className="dashboard-empty"><p>No openings yet. Add your first role above to meet candidates.</p></div>}
          </section>}
        </div>
        <aside className="dashboard-side-column">
          {section === "overview" && <section className="dashboard-card">
            <p className="section-kicker">YOUR HIRING PACKAGE</p><h2>{EMPLOYER_PLANS[plan].name}</h2>
            <p>{activeJobCount} of {EMPLOYER_PLANS[plan].activeJobLimit} active job slots used.{totalJobPostLimit !== null ? ` ${jobPostsCreated} of ${totalJobPostLimit} lifetime job posts used.` : ""}</p>
            <Link className="button button-outline" href="/dashboard/plan">View package options</Link>
          </section>}
          {section === "candidates" &&
          <section className="dashboard-card" id="employer-candidates">
            <p className="section-kicker">RECRUITING TOOLS</p><h2>Search candidates</h2>
            <p>Only candidates who have opted into employer discovery are shown. CVs and contact details remain private until they apply.</p>
            <form className="stacked-form" onSubmit={searchCandidates}>
              <label>Skills or keywords<input maxLength={100} name="query" placeholder="React, designer, accountant" /></label>
              <label>Location<input maxLength={100} name="location" placeholder="Dhaka, Chattogram..." /></label>
              <button className="button button-outline" type="submit">Search profiles</button>
            </form>
            {candidateSearchError && <p className="form-error" role="alert">{candidateSearchError}</p>}
            {candidateResults.length > 0 && <div className="dashboard-list">{candidateResults.map((candidate) => (
              <article className="activity-row" key={candidate.id}>
                <ProfileAvatar className="candidate-result-avatar" name={candidate.name} pictureUrl={candidate.profilePictureUrl} />
                <div><strong>{candidate.name}</strong><p>{candidate.headline || candidate.location || "Candidate"}</p>{candidate.bio && <small>{candidate.bio}</small>}{candidate.skills.length > 0 && <p>{candidate.skills.join(" · ")}</p>}</div>
              </article>
            ))}</div>}
            {candidateResults.length === 0 && <p className="cv-empty">Search results appear here. Candidates control their visibility from their profile.</p>}
          </section>}
          {section === "plan" &&
          <section className="dashboard-card" id="employer-plan">
            <p className="section-kicker">HIRING PACKAGES</p><h2>{EMPLOYER_PLANS[plan].name} package</h2>
            <p>{activeJobCount} of {EMPLOYER_PLANS[plan].activeJobLimit} active job slots used.{totalJobPostLimit !== null ? ` ${jobPostsCreated} of ${totalJobPostLimit} lifetime job posts used.` : ""}{planExpiresAt ? ` Expires ${formatDate(planExpiresAt)}.` : ""}</p>
            {EMPLOYER_PLANS[plan].featuredListings && <p className="verification-state"><FeaturedBadge /> Active job listings are highlighted in search until your Growth package expires.</p>}
            {EMPLOYER_PLANS[plan].analyticsDashboard && <p className="verification-state">Growth also includes a 30-day analytics dashboard for job views, apply clicks, and applications.</p>}
            <div className="dashboard-list">{(Object.keys(EMPLOYER_PLANS) as EmployerPlanKey[]).map((key) => (
              <article className="activity-row" key={key}>
                <div><strong>{EMPLOYER_PLANS[key].name}</strong><p>{EMPLOYER_PLANS[key].price === 0 ? "Free" : `৳${EMPLOYER_PLANS[key].price.toLocaleString("en-BD")} / month`} · {EMPLOYER_PLANS[key].activeJobLimit} active job{EMPLOYER_PLANS[key].activeJobLimit === 1 ? "" : "s"}{EMPLOYER_PLANS[key].totalJobPostLimit !== null ? ` · ${EMPLOYER_PLANS[key].totalJobPostLimit} lifetime posts` : ""} · up to 1 month per job{EMPLOYER_PLANS[key].featuredListings ? " · featured listing placement" : ""}{EMPLOYER_PLANS[key].analyticsDashboard ? " · 30-day job analytics" : ""}</p></div>
                <button className="subtle-button" disabled={plan === key || (key !== "FREE" && !paymentConfigured)} onClick={() => changePlan(key)} type="button">{plan === key ? "Current" : key === "FREE" ? "Downgrade" : paymentConfigured ? "Pay with bKash" : "Configure bKash"}</button>
              </article>
            ))}</div>
            <p className="demo-notice">{paymentConfigured ? "Paid plans activate only after bKash confirms the exact amount, currency, and invoice. Set up bKash sandbox credentials before production." : "bKash checkout is disabled until server credentials, a token encryption key, and a public HTTPS SITE_URL are configured."}</p>
          </section>}
          {section === "company" &&
          <section className="dashboard-card" id="employer-company">
            <p className="section-kicker">YOUR COMPANY</p><h2>Company profile</h2>
            <ProfilePictureEditor initialPictureUrl={profile.profilePictureUrl} name={profile.name} />
            {verification?.status === "VERIFIED" && <p className="verification-state"><VerifiedBadge /> Your company registration has been reviewed.</p>}
            {profile.companyName && <p><Link className="text-link" href={`/companies/${profile.id}`}>View public profile →</Link></p>}
            <form className="stacked-form company-form" onSubmit={saveCompany}>
              <label>Company name<input maxLength={120} minLength={2} onChange={(event) => setCompanyName(event.target.value)} required value={companyName} /></label>
              <label>Website<input onChange={(event) => setWebsite(event.target.value)} placeholder="https://example.com" type="url" value={website} /></label>
              <label>About your company<textarea maxLength={3000} onChange={(event) => setCompanyBio(event.target.value)} placeholder="Share what your team does." rows={5} value={companyBio} /></label>
              <label className="visibility-option"><input checked={emailNotifications} className="visibility-checkbox" onChange={(event) => setEmailNotifications(event.target.checked)} type="checkbox" /> Send application and interview updates to this account by email.</label>
              <button className="button button-outline" disabled={busy} type="submit">Save company profile</button>
            </form>
          </section>}
          {section === "verification" &&
          <section className="dashboard-card">
            <p className="section-kicker">BUILD TRUST</p><h2>Company verification</h2>
            {verification?.status === "PENDING" && <p className="verification-state">Your request is awaiting admin review.</p>}
            {verification?.status === "REJECTED" && <p className="form-error">Your request was not approved.{verification.reviewNote ? ` ${verification.reviewNote}` : " Update the details and submit again."}</p>}
            {verification?.status !== "VERIFIED" && <form className="stacked-form company-form" onSubmit={submitVerification}>
              <p>Submit your company’s registration details. Our team will review them before a verified badge is shown publicly. These details are visible only to administrators.</p>
              <label>Legal company name<input maxLength={160} minLength={2} onChange={(event) => setLegalCompanyName(event.target.value)} required value={legalCompanyName} /></label>
              <label>Registration authority<select onChange={(event) => setRegistrationAuthority(event.target.value)} value={registrationAuthority}>
                <option value="RJSC">RJSC registration</option>
                <option value="TRADE_LICENSE">Trade license</option>
                <option value="TIN_BIN">TIN / BIN</option>
                <option value="OTHER">Other</option>
              </select></label>
              <label>Registration number<input maxLength={100} minLength={3} onChange={(event) => setRegistrationNumber(event.target.value)} required value={registrationNumber} /></label>
              <button className="button button-outline" disabled={busy} type="submit">{busy ? "Submitting..." : verification?.status === "REJECTED" ? "Resubmit for review" : verification?.status === "PENDING" ? "Update submitted details" : "Request verification"}</button>
            </form>}
          </section>}
        </aside>
      </div>
      {section === "notifications" && <NotificationPanel notifications={notifications} />}
      </div>
      </div>
    </main>
  );
}

function JobAnalyticsPanel({ analytics }: { analytics: EmployerJobAnalytics[] }) {
  const views = analytics.reduce((total, job) => total + job.views, 0);
  const applyClicks = analytics.reduce((total, job) => total + job.applyClicks, 0);
  const applications = analytics.reduce((total, job) => total + job.applications, 0);
  const applicationRate = views ? `${((applications / views) * 100).toFixed(1)}%` : "0%";

  return (
    <section aria-labelledby="job-analytics-heading" className="dashboard-card">
      <div className="dashboard-card-heading">
        <div><p className="section-kicker">GROWTH ANALYTICS</p><h2 id="job-analytics-heading">Candidate engagement</h2></div>
        <span className="profile-badge">Last 30 days</span>
      </div>
      <div className="job-analytics-summary">
        <div><strong>{views}</strong><span>Job views</span></div>
        <div><strong>{applyClicks}</strong><span>Apply clicks</span></div>
        <div><strong>{applications}</strong><span>Applications</span></div>
        <div><strong>{applicationRate}</strong><span>View-to-application rate</span></div>
      </div>
      {analytics.length > 0
        ? <div className="job-analytics-list">{analytics.map((job) => (
          <article className="job-analytics-row" key={job.id}>
            <div className="job-analytics-title">
              <strong><Link href={`/jobs/${job.id}`}>{job.title}</Link></strong>
              <span className={`status-pill status-${job.status.toLowerCase()}`}>{statusLabel(job.status)}</span>
            </div>
            <div className="job-analytics-metrics">
              <div><span>Views</span><strong>{job.views}</strong></div>
              <div><span>Apply clicks</span><strong>{job.applyClicks}</strong></div>
              <div><span>Applications</span><strong>{job.applications}</strong></div>
              <div><span>Apply rate</span><strong>{job.views ? `${((job.applications / job.views) * 100).toFixed(1)}%` : "0%"}</strong></div>
            </div>
          </article>
        ))}</div>
        : <div className="dashboard-empty"><p>Post a job to start collecting candidate engagement data.</p><Link className="text-link" href="/dashboard/post-job">Post a job →</Link></div>}
      <p className="job-analytics-note">Views and apply clicks are counted for active Growth listings. Application counts come from submitted applications.</p>
    </section>
  );
}

function getJobMatch(
  job: RecommendedJob,
  skillsText: string,
  preferredLocation: string,
  preferences: CareerPreferences,
) {
  const skills = [...new Set(skillsText.split(",").map((skill) => skill.trim().toLowerCase()).filter(Boolean))];
  const searchableText = `${job.title} ${job.category} ${job.tags.join(" ")}`.toLowerCase();
  const matchedSkills = skills.filter((skill) => searchableText.includes(skill));
  const locations = [...preferences.locations, ...(preferredLocation.trim() ? [preferredLocation.trim()] : [])];
  const locationMatches = locations.some((item) => job.location.toLowerCase().includes(item.toLowerCase()));
  const titles = preferences.jobTitles.filter((title) => job.title.toLowerCase().includes(title.toLowerCase()));
  const categoryMatches = preferences.categories.some((category) => job.category.toLowerCase() === category.toLowerCase());
  const employmentMatches = preferences.employmentTypes.some((type) => job.employment.toLowerCase() === type.toLowerCase());
  const workModeMatches = preferences.workModes.some((mode) => job.workMode.toLowerCase() === mode.toLowerCase());
  const salaryMatches = preferences.minimumSalary === null ||
    (job.salaryMax !== null && job.salaryMax >= preferences.minimumSalary);
  const experienceMatches = !preferences.experienceLevel ||
    job.experienceLevel?.toLowerCase().includes(preferences.experienceLevel.toLowerCase());
  const educationMatches = !preferences.educationRequirement ||
    job.educationRequirement?.toLowerCase().includes(preferences.educationRequirement.toLowerCase());
  const score = Math.round(
    (skills.length ? (matchedSkills.length / skills.length) * 35 : 0) +
    (preferences.jobTitles.length ? (titles.length / preferences.jobTitles.length) * 25 : 0) +
    (locations.length ? (locationMatches ? 15 : 0) : 0) +
    (preferences.categories.length ? (categoryMatches ? 10 : 0) : 0) +
    (preferences.employmentTypes.length ? (employmentMatches ? 5 : 0) : 0) +
    (preferences.workModes.length ? (workModeMatches ? 5 : 0) : 0) +
    (preferences.minimumSalary !== null ? (salaryMatches ? 3 : 0) : 0) +
    (preferences.experienceLevel ? (experienceMatches ? 1 : 0) : 0) +
    (preferences.educationRequirement ? (educationMatches ? 1 : 0) : 0),
  );
  return { job, score, matchedSkills, locationMatches };
}

function NotificationPanel({ notifications }: { notifications: DashboardNotification[] }) {
  const [items, setItems] = useState(notifications);
  const [error, setError] = useState("");

  async function markAllRead() {
    setError("");
    try {
      const response = await fetch("/api/notifications", { method: "PATCH" });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        setError(result.error ?? "Notifications could not be marked as read.");
        return;
      }
      setItems([]);
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  return (
    <section className="dashboard-card">
      <div className="dashboard-card-heading"><div><p className="section-kicker">UPDATES</p><h2>Notifications</h2></div>{items.length > 0 && <button className="subtle-button" onClick={markAllRead} type="button">Mark all read</button>}</div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {items.length > 0 ? <div className="dashboard-list">{items.map((notification) => (
        <article className="activity-row" key={notification.id}>
          <div><strong>{notification.href ? <Link className="activity-title" href={notification.href}>{notification.title}</Link> : notification.title}</strong><p>{notification.message}</p><small>{formatDate(notification.createdAt)}</small></div>
        </article>
      ))}</div> : <div className="dashboard-empty"><p>You’re all caught up. New application and interview updates will appear here.</p></div>}
    </section>
  );
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    ACTIVE: "Active",
    CLOSED: "Closed",
    SUBMITTED: "Submitted",
    REVIEWING: "Reviewing",
    SHORTLISTED: "Shortlisted",
    REJECTED: "Not selected",
    HIRED: "Hired",
  };
  return labels[status] ?? status;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium" }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function localDateTimeMinimum() {
  const localNow = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return localNow.toISOString().slice(0, 16);
}
