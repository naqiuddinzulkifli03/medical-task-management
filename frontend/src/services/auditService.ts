import { api } from './apiClient';

export interface AuditLogEntry {
  _id: string;
  action: string;
  entityType: string;
  entityId?: string;
  description?: string;
  user?: { _id: string; name?: string; email?: string } | string;
  ipAddress?: string;
  userAgent?: string;
  status?: string;
  severity?: string;
  createdAt: string;
  changes?: any;
}

export interface AuditLogQuery {
  page?: number;
  limit?: number;
  action?: string;
  entityType?: string;
  entityId?: string;
  userId?: string;
  status?: string;
  severity?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

interface AuditLogResponse {
  success: boolean;
  data: AuditLogEntry[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages?: number;
  };
}

export async function fetchAuditLogs(params: AuditLogQuery = {}) {
  const response = await api.get('/audit-logs', { params });
  const payload = response.data as AuditLogResponse;

  const logs: AuditLogEntry[] = Array.isArray(payload.data) ? payload.data : [];
  const pagination = payload.pagination || { page: 1, limit: params.limit ?? 10, total: logs.length };

  return {
    logs,
    total: Number(pagination.total ?? logs.length ?? 0),
    page: Number(pagination.page ?? 1),
    limit: Number(pagination.limit ?? params.limit ?? 10)
  };
}

// New: fetch all logs across pages for current filters
export async function fetchAuditLogsAll(params: AuditLogQuery = {}) {
  // First call to discover total and limit
  const first = await fetchAuditLogs({ ...params, page: 1, limit: params.limit ?? 50 });
  let allLogs: AuditLogEntry[] = [...first.logs];
  const total = Number(first.total || allLogs.length || 0);
  const limit = Number(first.limit || params.limit || 50);
  const pages = Math.max(1, Math.ceil(total / limit));

  for (let p = 2; p <= pages; p++) {
    const res = await fetchAuditLogs({ ...params, page: p, limit });
    allLogs = allLogs.concat(res.logs);
  }

  return { logs: allLogs, total, page: 1, limit };
}