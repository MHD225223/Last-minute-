import { readInput } from "@/lib/finder/location";
import { findHomeCourse, InvalidFinderInput } from "@/lib/finder/search";

export async function GET(request: Request) {
  try {
    const result = await findHomeCourse(readInput(new URL(request.url).searchParams));
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const invalid = error instanceof InvalidFinderInput;
    return Response.json(
      { error: invalid ? error.message : "CUNY’s transfer or class directory could not complete this search. Try again." },
      { status: invalid ? 400 : 503 },
    );
  }
}
