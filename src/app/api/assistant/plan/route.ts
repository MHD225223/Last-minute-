import { inputErrorResponse, jsonResponse, requestJson } from "@/lib/copilot/http";
import { readOrderRequest, suggestOrder } from "@/lib/copilot/plan-order";

export async function POST(request: Request) {
  try {
    const input = readOrderRequest(await requestJson(request));
    if (!input) return jsonResponse({ error: "Choose a priority and up to 40 unique reviewed courses with their credits and prerequisites." }, 400);
    const { status, body } = await suggestOrder(input, request.signal);
    return jsonResponse(body, status);
  } catch (error) {
    return inputErrorResponse(error);
  }
}
