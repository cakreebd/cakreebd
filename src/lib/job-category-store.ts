import { JOB_CATEGORIES } from "@/lib/job-categories";
import { prisma } from "@/lib/prisma";

async function ensureDefaultCategories() {
  if (await prisma.jobCategory.count() > 0) return;

  await Promise.all(JOB_CATEGORIES.map((category) =>
    prisma.jobCategory.upsert({
      where: { name: category.name },
      create: { name: category.name },
      update: {},
    }),
  ));
}

export async function getActiveJobCategories() {
  await ensureDefaultCategories();
  return prisma.jobCategory.findMany({
    where: { active: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export async function getAllJobCategories() {
  await ensureDefaultCategories();
  return prisma.jobCategory.findMany({
    select: { id: true, name: true, active: true, createdAt: true },
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
}
