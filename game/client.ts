import type { RoomView } from "./state";

export class RequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function requestRoom(path: string, payload?: object, signal?: AbortSignal): Promise<RoomView> {
  const response = await fetch(path, {
    method: payload ? "POST" : "GET",
    cache: "no-store",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    signal,
  });
  const result = await response.json().catch(() => null) as RoomView | { error: string } | null;
  if (!response.ok || !result || !("revision" in result)) {
    throw new RequestError((result && "error" in result && result.error) || "연결이 끊겼어요. 잠시 후 다시 시도해 주세요.", response.status);
  }
  return result;
}

export function errorText(error: unknown) {
  return error instanceof RequestError ? error.message : "연결을 확인하고 다시 시도해 주세요.";
}
