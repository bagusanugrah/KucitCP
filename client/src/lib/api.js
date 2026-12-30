const TOKEN_KEY = 'kucitcp_token';
let disconnectHandler = null;

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function registerDisconnectHandler(fn) {
  disconnectHandler = fn;
}

export class ApiError extends Error {
  constructor(message, { status = 400, code = 'ERROR' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.isDisconnect = code === 'SSH_DISCONNECTED' || status === 401 || status === 503;
  }
}

export async function apiRequest(url, { method = 'GET', body, headers = {}, isFormData = false, silentDisconnect = false } = {}) {
  const token = getToken();
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  if (!isFormData && body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: reqHeaders,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    const err = new ApiError('Cannot reach the local KucitCP service', {
      status: 503,
      code: 'LOCAL_OFFLINE',
    });
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json().catch(() => ({})) : {};

  if (!res.ok) {
    const code = data?.code || (res.status === 401 ? 'SSH_DISCONNECTED' : 'SERVER_ERROR');
    const message = data?.error || data?.message || `Request failed (HTTP ${res.status})`;
    const err = new ApiError(message, { status: res.status, code });

    if ((code === 'SSH_DISCONNECTED' || res.status === 401) && !silentDisconnect) {
      setToken('');
      if (typeof disconnectHandler === 'function') {
        disconnectHandler(message);
      }
    }
    throw err;
  }

  return data;
}

export const api = {
  get: (url, opts) => apiRequest(url, { ...opts, method: 'GET' }),
  post: (url, body, opts) => apiRequest(url, { ...opts, method: 'POST', body }),
  put: (url, body, opts) => apiRequest(url, { ...opts, method: 'PUT', body }),
  del: (url, opts) => apiRequest(url, { ...opts, method: 'DELETE' }),
  upload: (url, formData, opts) => apiRequest(url, { ...opts, method: 'POST', body: formData, isFormData: true }),
};
