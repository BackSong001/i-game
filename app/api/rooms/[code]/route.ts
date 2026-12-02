import { roomRequest } from "@/game/rooms";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  return roomRequest(request, (await context.params).code);
}

export const POST = GET;
