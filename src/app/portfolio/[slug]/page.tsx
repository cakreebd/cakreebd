import { notFound } from "next/navigation";
import { Suspense } from "react";
import SiteHeader from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { parsePortfolioRecord } from "@/lib/portfolio";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ slug: string }> };

export default function CandidatePortfolioPage({ params }: PageProps) {
  return <Suspense fallback={<main className="route-loading" aria-label="Loading portfolio" />}><PortfolioContent params={params} /></Suspense>;
}

async function PortfolioContent({ params }: PageProps) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const portfolio = await prisma.candidatePortfolio.findFirst({
    where: { slug, isPublic: true },
    select: {
      headline: true,
      summary: true,
      website: true,
      links: true,
      projects: true,
      user: {
        select: {
          name: true,
          headline: true,
          location: true,
          skills: true,
        },
      },
    },
  });
  if (!portfolio) notFound();

  const data = parsePortfolioRecord({ ...portfolio, slug, isPublic: true });
  let skills: string[];
  try {
    const parsed: unknown = JSON.parse(portfolio.user.skills);
    if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
      throw new Error("Portfolio skills have an invalid format.");
    }
    skills = parsed;
  } catch (error) {
    throw new Error("Could not load portfolio skills.", { cause: error });
  }
  return (
    <>
      <SiteHeader user={user} />
      <main className="page-shell public-portfolio">
        <header className="public-portfolio-hero">
          <p className="section-kicker">CANDIDATE PORTFOLIO</p>
          <h1>{portfolio.user.name}</h1>
          <p>{data.headline || portfolio.user.headline || "Professional profile"}</p>
          {portfolio.user.location && <span>{portfolio.user.location}</span>}
          {data.summary && <p className="public-portfolio-summary">{data.summary}</p>}
        </header>
        {skills.length > 0 && <section className="dashboard-card">
          <p className="section-kicker">EXPERTISE</p><h2>Skills</h2>
          <ul className="portfolio-skills">{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
        </section>}
        {data.projects.length > 0 && <section className="dashboard-card">
          <p className="section-kicker">SELECTED WORK</p><h2>Projects</h2>
          <div className="portfolio-project-grid">{data.projects.map((project, index) => (
            <article className="portfolio-project" key={`${project.title}-${index}`}>
              <h3>{project.title}</h3>
              <p>{project.description}</p>
              {project.url && <a className="text-link" href={project.url} rel="noreferrer" target="_blank">View project ↗</a>}
            </article>
          ))}</div>
        </section>}
        {(data.website || data.links.length > 0) && <section className="dashboard-card">
          <p className="section-kicker">AROUND THE WEB</p><h2>Links</h2>
          <ul className="portfolio-links">
            {data.website && <li><a href={data.website} rel="noreferrer" target="_blank">Personal website ↗</a></li>}
            {data.links.map((link, index) => <li key={`${link.url}-${index}`}><a href={link.url} rel="noreferrer" target="_blank">{link.label} ↗</a></li>)}
          </ul>
        </section>}
      </main>
    </>
  );
}
