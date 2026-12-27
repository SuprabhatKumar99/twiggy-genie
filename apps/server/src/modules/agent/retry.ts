// Retry a single generation before dispatching its tool calls, never a whole turn.
export function generationRetryDelay(
  error: unknown,
  attempt: number,
  visible: boolean,
  cancelled: boolean,
  remainingMs: number,
) {
  if (visible || cancelled || attempt >= 2 || !(error instanceof Error)) return;
  const status = Number("status" in error ? error.status : 0);
  if (
    ![429, 500, 502, 503, 504].includes(status) &&
    error.name !== "AbortError" &&
    error.name !== "TimeoutError"
  )
    return;
  const delay = (status === 429 ? 16000 : 1600) * (attempt + 1);
  return delay + 1000 < remainingMs ? delay : undefined;
}
