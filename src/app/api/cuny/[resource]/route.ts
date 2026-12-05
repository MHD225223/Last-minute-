import { getDirectory, getSections, getSubjects } from "@/lib/cuny/service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ resource: string }> },
) {
  const { resource } = await params;
  const query = new URL(request.url).searchParams;
  const college = query.get("college") ?? "";
  const term = query.get("term") ?? "";
  if (!["directory", "subjects", "sections"].includes(resource))
    return Response.json({ error: "Unknown resource." }, { status: 404 });
  if (
    resource !== "directory" &&
    (!/^[A-Z0-9]{1,8}$/.test(college) || !/^\d{4}$/.test(term))
  )
    return Response.json(
      { error: "Choose a valid college and semester." },
      { status: 400 },
    );
  try {
    const result =
      resource === "directory"
        ? await getDirectory()
        : resource === "subjects"
          ? { subjects: await getSubjects(college, term) }
          : await getSections(college, term, query.get("subject") ?? "");
    return Response.json(result, {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json(
      {
        error:
          "The official search could not complete this request. Check your filters or try again later.",
      },
      { status: 503 },
    );
  }
}
