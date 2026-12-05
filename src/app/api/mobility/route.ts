import { isSameOriginRequest } from "@/lib/request-origin";
import { boundedJson, handleMobility } from "@/lib/mobility/service";
import { MobilityError } from "@/lib/mobility/time";
import type { MobilityResponse } from "@/lib/mobility/types";

function reply(body: MobilityResponse, status = 200) {
  return Response.json(body, {
    status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return reply({ kind: "error", message: "Open the commute planner to request a route." }, 403);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return reply({ kind: "error", message: "Send the trip as JSON." }, 415);
  }
  let input: unknown;
  try {
    input = await boundedJson(request, 2048);
  } catch (error) {
    return reply({ kind: "error", message: "The trip request could not be read." }, error instanceof RangeError ? 413 : 400);
  }
  try {
    return reply(await handleMobility(input, request.signal));
  } catch (error) {
    if (error instanceof MobilityError) return reply({ kind: "error", message: error.message }, error.status);
    return reply({ kind: "error", message: "The provider could not return a usable response. Try again or use the official directions." }, 502);
  }
}
