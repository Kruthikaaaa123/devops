/**
 * CampusGuard Frontend API Client
 * Automatically works both in local separated dev (localhost:8080 -> localhost:5000)
 * and behind Nginx / Kubernetes reverse proxy (/api).
 */
(function (global) {
  function resolveApiBase() {
    if (global.CAMPUSGUARD_API_URL) {
      return global.CAMPUSGUARD_API_URL.replace(/\/+$/, '');
    }
    const { hostname, port, protocol } = global.location;
    // When served on port 8080 (local live/http server) or file://, call backend on port 5000
    if (protocol === 'file:') {
      return 'http://localhost:5000/api';
    }
    if (port === '8080' || port === '5500' || port === '3000') {
      return `${protocol}//${hostname}:5000/api`;
    }
    // Behind Nginx / Kubernetes Ingress / Podman reverse proxy
    return '/api';
  }

  const API_BASE = resolveApiBase();
  const BACKEND_ORIGIN = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : '';

  function getToken() {
    return localStorage.getItem('cg_token');
  }

  function setSession(token, user) {
    localStorage.setItem('cg_token', token);
    localStorage.setItem('cg_user', JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem('cg_token');
    localStorage.removeItem('cg_user');
  }

  function getStoredUser() {
    try {
      const raw = localStorage.getItem('cg_user');
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  }

  async function request(path, options = {}) {
    const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
    const headers = new Headers(options.headers || {});
    const token = getToken();

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const isFormData = options.body instanceof FormData;
    if (!isFormData && options.body && typeof options.body === 'object' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
      options.body = JSON.stringify(options.body);
    }

    const response = await fetch(url, {
      ...options,
      headers
    });

    let payload = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      payload = await response.json();
    } else {
      const text = await response.text();
      payload = { success: response.ok, message: text || response.statusText };
    }

    if (!response.ok) {
      if (response.status === 401 && !options.skipAuthRedirect) {
        clearSession();
      }
      const errMsg = payload && payload.errors && payload.errors.length
        ? `${payload.message}: ${payload.errors.map((e) => e.message).join(' ')}`
        : (payload && payload.message) || `Request failed (${response.status})`;
      const error = new Error(errMsg);
      error.status = response.status;
      error.payload = payload;
      throw error;
    }

    return payload;
  }

  function resolveAssetUrl(relativePath) {
    if (!relativePath) return '';
    if (relativePath.startsWith('http://') || relativePath.startsWith('https://')) {
      return relativePath;
    }
    return `${BACKEND_ORIGIN}${relativePath}`;
  }

  function showAlert(containerId, message, type = 'danger') {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `
      <div class="alert alert-${type} alert-dismissible fade show" role="alert">
        ${escapeHtml(message)}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
      </div>
    `;
  }

  function clearAlert(containerId) {
    const el = document.getElementById(containerId);
    if (el) el.innerHTML = '';
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime()) ? dateStr : d.toLocaleString();
  }

  function statusBadge(status) {
    const cls = status === 'In Progress' ? 'status-InProgress' : `status-${status}`;
    return `<span class="badge-status ${cls}">${escapeHtml(status)}</span>`;
  }

  function priorityBadge(priority) {
    return `<span class="badge-status priority-${escapeHtml(priority)}">${escapeHtml(priority)}</span>`;
  }

  global.CampusAPI = {
    API_BASE,
    BACKEND_ORIGIN,
    getToken,
    setSession,
    clearSession,
    getStoredUser,
    request,
    resolveAssetUrl,
    showAlert,
    clearAlert,
    escapeHtml,
    formatDate,
    statusBadge,
    priorityBadge
  };
})(window);
