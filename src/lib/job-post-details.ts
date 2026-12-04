const SECTION_NAMES = [
  "Deadline",
  "Salary",
  "Vacancy",
  "Job Location",
  "Requirements",
  "Responsibilities & Context",
  "Skills & Expertise",
  "Salary & Benefits",
  "Workplace",
  "Employment Status",
] as const;

export const JOB_POST_DETAILS_TEMPLATE = [
  "Deadline",
  "Within 1 month of posting",
  "",
  "Salary",
  "Negotiable",
  "",
  "Vacancy",
  "",
  "Job Location",
  "",
  "Requirements",
  "- Education:",
  "- Experience:",
  "- Additional Requirements:",
  "",
  "Responsibilities & Context",
  "",
  "Skills & Expertise",
  "",
  "Salary & Benefits",
  "",
  "Workplace",
  "On-site",
  "",
  "Employment Status",
  "Full-time",
].join("\n");

export type ParsedJobPostDetails = {
  description: string;
  requirements: string;
  benefits: string | null;
  tags: string[];
  location: string;
  employmentType: "Full-time" | "Part-time" | "Contract" | "Internship" | "Temporary" | null;
  workMode: "On-site" | "Hybrid" | "Remote" | null;
  experienceLevel: "Entry level" | "1-2 years" | "3-5 years" | "6-10 years" | "10+ years" | null;
  educationRequirement: "Secondary" | "Diploma" | "Bachelor's" | "Master's" | "Doctorate" | null;
  salaryNegotiable: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  deadlineDate: string | null;
  errors: string[];
};

function normalizeHeading(value: string) {
  return value.trim().replace(/:$/, "").toLowerCase();
}

function matchingOption<T extends string>(value: string, options: readonly T[]): T | null {
  const normalize = (item: string) => item.trim().toLowerCase().replace(/[\s_-]+/g, "");
  const normalized = normalize(value);
  return options.find((option) => normalize(option) === normalized) ?? null;
}

function requirementValue(requirements: string, name: string) {
  const line = requirements.split(/\r?\n/).find((item) =>
    new RegExp(`^\\s*(?:[-*•]\\s*)?${name}\\s*:`, "i").test(item),
  );
  return line?.replace(new RegExp(`^\\s*(?:[-*•]\\s*)?${name}\\s*:`, "i"), "").trim() ?? "";
}

function parseDeadline(value: string) {
  const trimmed = value.trim();
  if (!trimmed || /within\s+(?:one|1)\s+month/i.test(trimmed)) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return undefined;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day)
    ? trimmed
    : undefined;
}

export function parseJobPostDetails(value: string): ParsedJobPostDetails {
  const sections = new Map<string, string[]>();
  let currentSection = "";

  for (const line of value.split(/\r?\n/)) {
    const heading = SECTION_NAMES.find((name) => normalizeHeading(line) === name.toLowerCase());
    if (heading) {
      currentSection = heading;
      sections.set(currentSection, []);
      continue;
    }
    if (currentSection) sections.get(currentSection)?.push(line);
  }

  const section = (name: (typeof SECTION_NAMES)[number]) =>
    (sections.get(name) ?? []).join("\n").trim();
  const errors = SECTION_NAMES
    .filter((name) => !sections.has(name))
    .map((name) => `Include the "${name}" section.`);
  const deadlineInput = section("Deadline");
  const deadlineDate = parseDeadline(deadlineInput);
  if (deadlineDate === undefined) {
    errors.push("Enter the deadline as YYYY-MM-DD or use “Within 1 month of posting”.");
  }

  const location = section("Job Location");
  if (location.length < 2 || location.length > 100) {
    errors.push("Enter a job location between 2 and 100 characters.");
  }

  const vacancy = section("Vacancy");
  if (!vacancy || vacancy.length > 80) {
    errors.push("Enter the number of vacancies or a short vacancy description.");
  }

  const requirementText = section("Requirements");
  if (requirementText.replace(/[-*•]?\s*(Education|Experience|Additional Requirements)\s*:/gi, "").trim().length < 10) {
    errors.push("Add at least 10 characters under Additional Requirements.");
  }
  if (requirementText.length > 5000) errors.push("Keep Requirements to 5,000 characters or fewer.");
  const benefits = section("Salary & Benefits");
  if (benefits.length > 3000) errors.push("Keep Salary & Benefits to 3,000 characters or fewer.");
  if (section("Responsibilities & Context").length < 30) {
    errors.push("Add at least 30 characters under Responsibilities & Context.");
  }

  const salaryText = section("Salary");
  const amountValues = [...salaryText.matchAll(/\d[\d,]*/g)]
    .map((match) => Number(match[0].replace(/,/g, "")));
  if (amountValues.some((amount) => !Number.isSafeInteger(amount))) {
    errors.push("Enter salary amounts as whole BDT values.");
  }
  const amounts = amountValues.filter(Number.isSafeInteger);
  if (amounts.length > 2) errors.push("Enter one salary or a minimum and maximum monthly salary.");
  if (amounts.some((amount) => amount <= 0)) errors.push("Salary amounts must be greater than zero.");
  const salaryNegotiable = amounts.length === 0 || /negotiable/i.test(salaryText);
  const salaryMin = salaryNegotiable ? null : amounts[0] ?? null;
  const salaryMax = salaryNegotiable ? null : amounts[1] ?? amounts[0] ?? null;
  if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) {
    errors.push("The minimum salary cannot be higher than the maximum.");
  }

  const employmentStatus = section("Employment Status");
  const normalizedEmploymentStatus = employmentStatus.trim().toLowerCase().replace(/[\s_-]+/g, "");
  const employmentType = normalizedEmploymentStatus === "permanent"
    ? "Full-time"
    : matchingOption(employmentStatus, [
        "Full-time",
        "Part-time",
        "Contract",
        "Internship",
        "Temporary",
      ] as const);
  if (!employmentType) errors.push("Choose a supported Employment Status.");

  const workplace = section("Workplace").toLowerCase();
  const workMode = /^hybrid\b/.test(workplace)
      ? "Hybrid"
      : /^(?:remote|work from home)\b/.test(workplace)
        ? "Remote"
        : /^(?:on-site|onsite|office)\b/.test(workplace)
        ? "On-site"
        : null;
  if (!workMode) errors.push("Workplace must include On-site, Hybrid, or Remote.");

  const experience = requirementValue(requirementText, "Experience");
  const experienceLevel = matchingOption(experience, [
    "Entry level",
    "1-2 years",
    "3-5 years",
    "6-10 years",
    "10+ years",
  ] as const);
  const education = requirementValue(requirementText, "Education").toLowerCase();
  const educationRequirement = education.includes("doctor")
    ? "Doctorate"
    : education.includes("master")
      ? "Master's"
      : education.includes("bachelor")
        ? "Bachelor's"
        : education.includes("diploma")
          ? "Diploma"
          : education.includes("secondary")
            ? "Secondary"
            : null;

  const skills = section("Skills & Expertise");
  const tags = [...new Set(skills.split(/[,\n;]/).map((tag) => tag.trim()).filter(Boolean))];
  if (tags.length > 12) errors.push("List no more than 12 skills.");
  if (tags.some((tag) => tag.length > 40)) errors.push("Keep each skill to 40 characters or fewer.");

  const description = value.trim();
  if (description.length < 30 || description.length > 10000) {
    errors.push("Job details must be between 30 and 10,000 characters.");
  }

  return {
    description,
    requirements: requirementText,
    benefits: benefits || null,
    tags,
    location,
    employmentType,
    workMode,
    experienceLevel,
    educationRequirement,
    salaryNegotiable,
    salaryMin,
    salaryMax,
    deadlineDate: deadlineDate ?? null,
    errors,
  };
}

export function hasFormattedJobPostDetails(value: string) {
  return /^Deadline\s*:?\s*$/im.test(value) &&
    /^Responsibilities\s*&\s*Context\s*:?\s*$/im.test(value);
}
