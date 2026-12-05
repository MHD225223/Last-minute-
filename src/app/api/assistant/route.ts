import { connection } from "next/server";
import { answerQuestion } from "@/lib/copilot/chat";
import { inputErrorResponse, jsonResponse, requestJson } from "@/lib/copilot/http";
import { readChat } from "@/lib/copilot/input";
import { configuredProvider } from "@/lib/copilot/model";

/** Configuration only. Opening the drawer sends no question or academic context to a provider. */
export async function GET() {
  await connection();
  return jsonResponse({ provider: configuredProvider() });
}

export async function POST(request: Request) {
  try {
    const input = readChat(await requestJson(request));
    if (!input) return jsonResponse({ error: "Send a short question without student identifiers or document text." }, 400);
    return jsonResponse(await answerQuestion(input, request.signal));
  } catch (error) {
    return inputErrorResponse(error);
  }
}
