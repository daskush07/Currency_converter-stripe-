// Centralized API helper for making authenticated requests to the backend

const API_BASE = '/api';

/**
 * Get the stored JWT token
 */
export function getToken() {
    return localStorage.getItem('token');
}

/**
 * Store the JWT token
 */
export function setToken(token) {
    localStorage.setItem('token', token);
}

/**
 * Remove the JWT token (logout)
 */
export function removeToken() {
    localStorage.removeItem('token');
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated() {
    return !!getToken();
}

/**
 * Build headers with optional auth
 */
function getHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
}

/**
 * Make a GET request
 */
export async function apiGet(path) {
    const res = await fetch(`${API_BASE}${path}`, {
        headers: getHeaders(),
    });

    if (!res.ok) {
        const error = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(error.message || 'Request failed');
    }

    return res.json();
}

/**
 * Make a POST request
 */
export async function apiPost(path, body) {
    const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(body),
    });

    if (!res.ok) {
        const error = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(error.message || 'Request failed');
    }

    return res.json();
}
