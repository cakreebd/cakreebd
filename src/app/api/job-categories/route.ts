import { NextResponse } from "next/server";
import { getActiveJobCategories } from "@/lib/job-category-store";

export async function GET() {
  return NextResponse.json({ categories: await getActiveJobCategories() });
}
