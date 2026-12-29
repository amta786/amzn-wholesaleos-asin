export async function parseApiResponse<T = Record<string, any>>(
  resp: Response
): Promise<T> {
  const contentType = resp.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return (await resp.json()) as T;
  }
  const text = (await resp.text()).trim();
  if (!resp.ok) {
    throw new Error(
      resp.status === 404
        ? "API endpoint not found (404). Make sure the backend API is deployed and running."
        : text.slice(0, 180) || `Server returned HTTP ${resp.status}.`
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      "Received a non-JSON response from the server. Please verify the API route is reachable."
    );
  }
}
