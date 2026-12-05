import { getFinderDirectory } from "@/lib/finder/search";

export async function GET() {
  try {
    return Response.json(await getFinderDirectory(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "CUNY’s college or semester directory is unavailable. Try again." }, { status: 503 });
  }
}
