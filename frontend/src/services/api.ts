import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

export type MessageSource = 'BITRIX24' | 'HHRU';

export interface Employee {
  id: string;
  externalId: string;
  source: MessageSource;
  name: string;
  department: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  losadaIndex: number | null;
  effectiveness: 'excellent' | 'good' | 'needs_improvement' | 'critical' | 'insufficient_data';
  description: string;
  stats: {
    positive: number;
    negative: number;
    neutral: number;
    total: number;
  };
}

export interface EmployeeDetail extends Employee {
  trends: TrendPoint[];
}

export interface TrendPoint {
  date: string;
  index: number | null;
  positiveCount: number;
  negativeCount: number;
}

export interface Message {
  id: string;
  externalId: string;
  source: MessageSource;
  content: string;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  score: number;
  reason: string | null;
  messageDate: string;
}

export interface Overview {
  overall: {
    losadaIndex: number | null;
    effectiveness: string;
    description: string;
    stats: {
      positive: number;
      negative: number;
      neutral: number;
      total: number;
    };
  };
  employees: {
    total: number;
    byEffectiveness: {
      excellent: number;
      good: number;
      needsImprovement: number;
      critical: number;
    };
  };
  lastSync: {
    status: string;
    startedAt: string;
    completedAt: string | null;
    messagesCount: number;
  } | null;
}

export interface SyncStatus {
  isSyncing: boolean;
  lastSync: {
    id: string;
    status: string;
    startedAt: string;
    completedAt: string | null;
    messagesCount: number;
    error: string | null;
  } | null;
}

export const getEmployees = (period?: string) =>
  api.get<Employee[]>('/employees', { params: { period } }).then(res => res.data);

export const getEmployee = (id: string, period?: string) =>
  api.get<EmployeeDetail>(`/employees/${id}`, { params: { period } }).then(res => res.data);

export const getEmployeeMessages = (id: string, page = 1, sentiment?: string) =>
  api.get<{ messages: Message[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(
    `/employees/${id}/messages`,
    { params: { page, sentiment } }
  ).then(res => res.data);

export const getOverview = (period?: string) =>
  api.get<Overview>('/analytics/overview', { params: { period } }).then(res => res.data);

export const getTrends = (days = 30, employeeId?: string) =>
  api.get<TrendPoint[]>('/analytics/trends', { params: { days, employeeId } }).then(res => res.data);

export const startSync = (source?: 'bitrix24' | 'hhru') =>
  api.post('/sync', { source }).then(res => res.data);

export const getSyncStatus = () =>
  api.get<SyncStatus>('/sync/status').then(res => res.data);

export default api;
