import type { AuthResponse, Project, Task, TaskPriority, TaskStatus } from '@/types';

const BASE_URL = import.meta.env.VITE_API_URL || '';

function getToken(): string | null {
  return localStorage.getItem('tf_token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 204) return undefined as T;

  let data: any = null;
  try {
    data = await res.json();
  } catch (err) {
    if (!res.ok) {
      const message = res.statusText || 'Request failed';
      const error = new Error(message) as Error & { status?: number };
      error.status = res.status;
      throw error;
    }
    throw err;
  }

  if (!res.ok) {
    const err = new Error(data?.error || 'Request failed') as Error & { fields?: Record<string, string>; status: number };
    err.fields = data?.fields;
    err.status = res.status;
    throw err;
  }

  return data as T;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export const authApi = {
  register: (name: string, email: string, password: string) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
};

// ── Projects ──────────────────────────────────────────────────────────────────

export const projectsApi = {
  list: () =>
    request<{ projects: Project[] }>('/projects'),

  get: (id: string) =>
    request<Project>(`/projects/${id}`),

  create: (name: string, description?: string) =>
    request<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    }),

  update: (id: string, name: string, description?: string) =>
    request<Project>(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name, description }),
    }),

  delete: (id: string) =>
    request<void>(`/projects/${id}`, { method: 'DELETE' }),

  stats: (id: string) =>
    request<{ by_status: Record<string, number>; by_assignee: Record<string, { name: string; count: number }> }>(
      `/projects/${id}/stats`
    ),
};

// ── Tasks ─────────────────────────────────────────────────────────────────────

export const tasksApi = {
  list: (projectId: string, params?: { status?: string; assignee?: string; page?: number }) => {
    const q = new URLSearchParams();
    if (params?.status) q.set('status', params.status);
    if (params?.assignee) q.set('assignee', params.assignee);
    if (params?.page) q.set('page', String(params.page));
    return request<{ tasks: Task[]; pagination: { total: number; page: number; limit: number } }>(
      `/projects/${projectId}/tasks?${q.toString()}`
    );
  },

  create: (projectId: string, data: {
    title: string;
    description?: string;
    priority?: TaskPriority;
    assignee_id?: string;
    due_date?: string;
  }) =>
    request<Task>(`/projects/${projectId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (taskId: string, data: {
    title?: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    assignee_id?: string;
    due_date?: string;
  }) =>
    request<Task>(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  delete: (taskId: string) =>
    request<void>(`/tasks/${taskId}`, { method: 'DELETE' }),
};
