import axios from 'axios';
import { useAuthStore } from '../store/useAuthStore';

const normalizeApiBaseUrl = (raw) => {
  const value = (raw || '/api').trim().replace(/\/+$/, '');
  if (!value || value === '/api') return '/api';
  if (/^https?:\/\//i.test(value) && !value.endsWith('/api')) {
    return `${value}/api`;
  }
  return value;
};

const API_BASE_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 35000,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (!['/login', '/register', '/'].includes(currentPath)) {
        useAuthStore.getState().logout();
        window.location.href = '/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

export const extractErrorMessage = (error, fallback = 'Something went wrong') =>
  error?.response?.data?.message || error?.message || fallback;

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (payload) => api.put('/auth/profile', payload).then((r) => r.data),
  changePassword: (payload) => api.put('/auth/password', payload).then((r) => r.data)
};

export const workflowsApi = {
  list: (params) => api.get('/workflows', { params }).then((r) => r.data),
  get: (id) => api.get(`/workflows/${id}`).then((r) => r.data),
  create: (payload) => api.post('/workflows', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/workflows/${id}`, payload).then((r) => r.data),
  toggle: (id, isActive) => api.patch(`/workflows/${id}/toggle`, { isActive }).then((r) => r.data),
  duplicate: (id) => api.post(`/workflows/${id}/duplicate`).then((r) => r.data),
  validate: (id, payload) =>
    id
      ? api.post(`/workflows/${id}/validate`, payload).then((r) => r.data)
      : api.post('/workflows/validate', payload).then((r) => r.data),
  remove: (id) => api.delete(`/workflows/${id}`).then((r) => r.data),
  execute: (id, payload) => api.post(`/workflows/${id}/execute`, payload || {}).then((r) => r.data),
  executions: (id, params) => api.get(`/workflows/${id}/executions`, { params }).then((r) => r.data)
};

export const executionsApi = {
  list: (params) => api.get('/executions', { params }).then((r) => r.data),
  stats: () => api.get('/executions/stats').then((r) => r.data),
  get: (id) => api.get(`/executions/${id}`).then((r) => r.data),
  cancel: (id) => api.post(`/executions/${id}/cancel`).then((r) => r.data),
  retry: (id) => api.post(`/executions/${id}/retry`).then((r) => r.data)
};

export const approvalsApi = {
  list: (params) => api.get('/approvals', { params }).then((r) => r.data),
  get: (id) => api.get(`/approvals/${id}`).then((r) => r.data),
  approve: (id, comment = '') => api.post(`/approvals/${id}/approve`, { comment }).then((r) => r.data),
  reject: (id, comment = '') => api.post(`/approvals/${id}/reject`, { comment }).then((r) => r.data)
};

export const credentialsApi = {
  list: (params) => api.get('/credentials', { params }).then((r) => r.data),
  create: (payload) => api.post('/credentials', payload).then((r) => r.data),
  remove: (id) => api.delete(`/credentials/${id}`).then((r) => r.data)
};

export const mcpApi = {
  listServers: () => api.get('/mcp/servers').then((r) => r.data),
  addServer: (payload) => api.post('/mcp/servers', payload).then((r) => r.data),
  connect: (id) => api.post(`/mcp/servers/${id}/connect`).then((r) => r.data),
  disconnect: (id) => api.post(`/mcp/servers/${id}/disconnect`).then((r) => r.data),
  updatePermissions: (id, payload) => api.put(`/mcp/servers/${id}/permissions`, payload).then((r) => r.data),
  invoke: (id, payload) => api.post(`/mcp/servers/${id}/invoke`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/mcp/servers/${id}`).then((r) => r.data)
};

export const systemApi = {
  health: () => api.get('/health').then((r) => r.data),
  tools: () => api.get('/tools').then((r) => r.data),
  integrationsStatus: () => api.get('/integrations/status').then((r) => r.data),
  testIntegration: (provider) => api.post(`/integrations/test/${provider}`).then((r) => r.data),
  queueStatus: () => api.get('/queue/status').then((r) => r.data)
};
