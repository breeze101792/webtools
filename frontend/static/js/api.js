export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const AUTH_PREFIX = "/api/auth/";

async function parse(response) {
  try {
    return await response.json();
  } catch (cause) {
    throw new ApiError(response.status, "Unexpected response from the portal");
  }
}

export async function request(method, url, body, options = {}) {
  const fetchOptions = {
    ...options,
    method,
    credentials: "same-origin",
    headers: { ...(options.headers || {}) },
  };
  if (body !== undefined) {
    fetchOptions.headers["Content-Type"] = "application/json";
    fetchOptions.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, fetchOptions);
  } catch (cause) {
    throw new ApiError(0, "Cannot reach the portal");
  }

  if (response.status === 401 && !url.startsWith(AUTH_PREFIX)) {
    window.location.assign("/login");
    throw new ApiError(401, "Session expired");
  }

  const payload = await parse(response);
  if (!response.ok || !payload.ok) {
    throw new ApiError(response.status, payload.error || "Request failed");
  }
  return payload.data;
}

export async function probe(url) {
  let response;
  try {
    response = await fetch(url, { method: "HEAD", credentials: "same-origin" });
  } catch (cause) {
    throw new ApiError(0, "Cannot reach the portal");
  }

  if (response.status === 401) {
    window.location.assign("/login");
    throw new ApiError(401, "Session expired");
  }
  if (response.ok) {
    return;
  }

  let message = "Could not load the tool";
  try {
    const payload = await response.json();
    message = payload.error || message;
  } catch (cause) {
    // Non-JSON failure: keep the generic message.
  }
  throw new ApiError(response.status, message);
}
