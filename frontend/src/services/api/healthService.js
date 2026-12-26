const DEFAULT_API_BASE_URL = 'http://localhost:8080';

export function getApiBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  return (configured || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
}

async function parseJsonSafely(response) {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function requestJson(path, userSignal, timeoutMs = 5000) {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path}`;
  const signal = userSignal
    ? AbortSignal.any([userSignal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);

  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new Error(`Request to ${url} timed out after ${timeoutMs}ms.`, { cause: err });
    }
    throw new Error(`Unable to reach backend at ${url}.`, { cause: err });
  }

  const payload = await parseJsonSafely(response);
  if (!response.ok) {
    const error = new Error(
      payload?.message || `Backend responded with HTTP ${response.status} ${response.statusText}`,
    );
    error.httpStatus = response.status;
    error.payload = payload;
    throw error;
  }

  return {
    httpStatus: response.status,
    payload,
  };
}

export async function fetchBackendHealth(userSignal) {
  return requestJson('/api/health', userSignal);
}

export async function probeNotFoundError(userSignal) {
  return requestJson('/api/non-existent-health-probe', userSignal);
}
