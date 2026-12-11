import { Suspense } from "react";
import { redirect } from "next/navigation";
import AdminDashboard from "@/components/admin-dashboard";
import SiteHeader from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { getAllJobCategories } from "@/lib/job-category-store";

export default function AdminPage() {
  return <AdminSectionPage section="overview" />;
}

export function AdminSectionPage({ section }: { section: string }) {
  return <Suspense fallback={<main className="route-loading" aria-label="Loading admin dashboard" />}><AdminContent section={section} /></Suspense>;
}

async function AdminContent({ section }: { section: string }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");
  if (!["overview", "verifications", "reviews", "jobs", "job-reports", "categories", "employers", "users"].includes(section)) redirect("/admin");
  const categories = section === "categories" ? await getAllJobCategories() : [];
  return <><SiteHeader user={user} /><AdminDashboard section={section} initialCategories={categories.map((category) => ({
    ...category,
    createdAt: category.createdAt.toISOString(),
  }))} /></>;
}
