import { extractAudit, readLines } from "@/lib/copilot/audit";
import { inputErrorResponse, jsonResponse, requestJson } from "@/lib/copilot/http";

export async function POST(request: Request) {
  try {
    const lines = readLines(await requestJson(request));
    if (!lines) return jsonResponse({ error: "Select 1–80 individual course lines, up to 240 characters each, without student identifiers." }, 400);
    return jsonResponse(await extractAudit(lines, request.signal));
  } catch (error) {
    return inputErrorResponse(error);
  }
}
