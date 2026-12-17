const API_BASE = import.meta.env.VITE_API_URL || "/api";
export const SESSION_KEY = "fundora:session";

// The session lives in sessionStorage so it ends when the tab or browser is closed.
// Remove any token left behind by older builds in localStorage so a returning visitor
// never resumes a previous login.
try {
  localStorage.removeItem(SESSION_KEY);
} catch {
  // Storage may be unavailable in private or locked-down browsers.
}

export class ApiError extends Error {
  constructor(message, status = 0, details = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function readSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeSession(session) {
  try {
    if (!session?.token) {
      sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // If session storage cannot be written, keep the login only in memory.
  }
}

export function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

async function request(path, options = {}) {
  const { method = "GET", body, signal, auth = true } = options;
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (auth) {
    const session = readSession();
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError("Could not reach the Fundora server. Is the backend running?", 0);
  }

  const text = await response.text();
  let data = null;
  let jsonParsed = false;
  if (text) {
    try {
      data = JSON.parse(text);
      jsonParsed = true;
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const details = Array.isArray(data?.details) ? data.details : [];
    // A 500 with no JSON body comes from the dev proxy when the API server is not running.
    const unreachable = response.status >= 500 && !jsonParsed;
    const message = unreachable
      ? "Could not reach the Fundora server. Is the backend running?"
      : data?.error || `Request failed (${response.status})`;
    throw new ApiError(message, unreachable ? 0 : response.status, details);
  }
  return data;
}

export const api = {
  get(path, options) {
    return request(path, options);
  },
  post(path, body, options = {}) {
    return request(path, { ...options, method: "POST", body });
  },
  patch(path, body, options = {}) {
    return request(path, { ...options, method: "PATCH", body });
  },
  delete(path, options = {}) {
    return request(path, { ...options, method: "DELETE" });
  }
};

export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    search.set(key, value);
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

export async function uploadToCloudinary(file, type) {
  const signature = await api.post("/media/signature", { type });
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", signature.apiKey);
  form.append("timestamp", String(signature.timestamp));
  form.append("folder", signature.folder);
  form.append("signature", signature.signature);
  if (signature.transformation) form.append("transformation", signature.transformation);

  let response;
  try {
    response = await fetch(signature.uploadUrl, { method: "POST", body: form });
  } catch {
    throw new ApiError("The upload could not be completed. Check your connection and try again.", 0);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok || !payload?.secure_url) {
    throw new ApiError("The file could not be uploaded. Check the file type and size, then try again.", response.status);
  }
  return payload.secure_url;
}

export async function fileDurationSeconds(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = video.duration;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(duration) ? duration : null);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    video.src = url;
  });
}
