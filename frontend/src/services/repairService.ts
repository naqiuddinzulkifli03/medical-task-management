import { api } from './apiClient';

export interface RepairRequest {
  id: string;
  requestId: string;
  // Optional explicit queue ordering (1-based). Lower number = higher priority
  queueOrder?: number;
  // NEW: origin and optional inventory link
  origin?: 'repair_request' | 'inventory';
  inventoryItemId?: string;
  hospitalName: string;
  departmentName: string;
  equipmentType: string;
  modelNumber: string;
  serialNumber: string;
  urgencyLevel: 'normal' | 'urgent' | 'critical';
  status: 'pending' | 'approved' | 'rejected' | 'in_progress' | 'awaiting_parts' | 'completed' | 'closed';
  submissionDate: string;
  incidentDate?: string;
  problemDescription: string;
  contactPerson: string;
  contactNumber: string;
  email: string;
  read?: boolean;
  createdAt?: string;
  updatedAt?: string;
  assignedTechnician?: any;
  adminReviewNotes?: string;
  initialReport?: string;
  finalReport?: string;
  // URL to an admin-uploaded PDF report, if any
  reportPdfUrl?: string;
  statusHistory?: Array<{
    _id?: string;
    status: string;
    timestamp: string;
    updatedBy?: string;
    notes?: string;
  }>;
  // Optional IER metadata uploaded by admin
  ierUploaded?: boolean;
  ierDocumentUrl?: string;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  nextCursor?: string | null;
}

export interface ReviewRequestData {
  decision: 'approved' | 'rejected';
  adminNotes?: string;
  technicianId?: string;
}

export interface TechnicianProgressData {
  status: 'in_progress' | 'awaiting_parts' | 'completed';
  initialReport?: string;
  notes?: string;
}

export interface FinalReportData {
  finalReport: string;
  outcome?: string;
  partsReplaced?: string[];
  totalCost?: number;
  finalNotes?: string;
}

function formatTimestamp(ts?: string) {
  if (!ts) return undefined as any;
  try { return new Date(ts).toISOString(); } catch { return ts as any; }
}

export const repairService = {
  transformResponse(request: any): RepairRequest {
    const normalizedId = request.requestId || request.id || request._id;
    return {
      id: request.id || request._id || request.requestId,
      requestId: normalizedId,
      queueOrder: typeof request.queueOrder === 'number' ? request.queueOrder : undefined,
      hospitalName: request.hospitalName,
      departmentName: request.departmentName,
      equipmentType: request.equipmentType,
      modelNumber: request.modelNumber,
      serialNumber: request.serialNumber,
      urgencyLevel: request.urgencyLevel,
      status: request.status,
      submissionDate: formatTimestamp(request.submissionDate),
      incidentDate: formatTimestamp(request.incidentDate),
      problemDescription: request.problemDescription,
      contactPerson: request.contactPerson,
      contactNumber: request.contactNumber,
      email: request.email,
      // NEW: origin and optional inventory link
      origin: request.origin,
      inventoryItemId: typeof request.inventoryItemId === 'string' ? request.inventoryItemId : (request.inventoryItemId?._id || undefined),
      createdAt: formatTimestamp(request.createdAt),
      updatedAt: formatTimestamp(request.updatedAt),
      assignedTechnician: request.assignedTechnician,
      adminReviewNotes: request.adminReviewNotes,
      initialReport: request.initialReport,
      finalReport: request.finalReport,
      reportPdfUrl: request.reportPdfUrl,
      // Include IER fields if present in response
      ierUploaded: request.ierUploaded,
      ierDocumentUrl: request.ierDocumentUrl,
      statusHistory: Array.isArray(request.statusHistory) ? request.statusHistory.map((h: any) => ({
        _id: h._id,
        status: h.status,
        timestamp: formatTimestamp(h.timestamp),
        updatedBy: typeof h.updatedBy === 'object' ? (h.updatedBy?.username || h.updatedBy?._id) : h.updatedBy,
        notes: h.notes
      })) : []
    } as RepairRequest;
  },

  async createRepairRequest(data: Omit<RepairRequest, 'id' | 'requestId' | 'status' | 'submissionDate' | 'read' | 'createdAt' | 'updatedAt'>): Promise<RepairRequest> {
    try {
      const response = await api.post<ApiResponse<RepairRequest>>(`/repair-requests`, data);
      return this.transformResponse(response.data.data);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to create repair request');
    }
  },

  async getPendingRepairRequests(): Promise<RepairRequest[]> {
    try {
      const response = await api.get<ApiResponse<RepairRequest[]>>(`/repair-requests/pending`);
      const readRequests = JSON.parse(localStorage.getItem('readRequests') || '{}');
      return response.data.data.map(request => ({
        ...this.transformResponse(request),
        read: readRequests[request.requestId] || false
      }));
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch pending repair requests');
    }
  },

  // New: paginated pending requests with filters
  async getPendingRepairRequestsPaged(params?: { status?: string[]; limit?: number; cursor?: string; sortBy?: string; sortOrder?: 'asc'|'desc' }): Promise<{ items: RepairRequest[]; nextCursor: string | null }>{
    try {
      const q = new URLSearchParams();
      if (params?.status?.length) q.set('status', params.status.join(','));
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.cursor) q.set('cursor', params.cursor);
      if (params?.sortBy) q.set('sortBy', params.sortBy);
      if (params?.sortOrder) q.set('sortOrder', params.sortOrder);
      const url = `/repair-requests/pending${q.toString() ? `?${q.toString()}` : ''}`;
      const response = await api.get<ApiResponse<RepairRequest[]> & { nextCursor?: string | null }>(url);
      const readRequests = JSON.parse(localStorage.getItem('readRequests') || '{}');
      const items = (response.data.data || []).map(request => ({
        ...this.transformResponse(request),
        read: readRequests[request.requestId] || false
      }));
      return { items, nextCursor: (response.data as any).nextCursor || null };
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch pending repair requests');
    }
  },

  async getAllRepairRequests(): Promise<RepairRequest[]> {
    try {
      const response = await api.get<ApiResponse<RepairRequest[]>>(`/repair-requests`);
      const readRequests = JSON.parse(localStorage.getItem('readRequests') || '{}');
      return response.data.data.map(request => ({
        ...this.transformResponse(request),
        read: readRequests[request.requestId] || false
      }));
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch repair requests');
    }
  },

  // New: paginated all requests for admin
  async getAllRepairRequestsPaged(params?: { status?: string[]; limit?: number; cursor?: string; sortBy?: string; sortOrder?: 'asc'|'desc' }): Promise<{ items: RepairRequest[]; nextCursor: string | null }>{
    try {
      const q = new URLSearchParams();
      if (params?.status?.length) q.set('status', params.status.join(','));
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.cursor) q.set('cursor', params.cursor);
      if (params?.sortBy) q.set('sortBy', params.sortBy);
      if (params?.sortOrder) q.set('sortOrder', params.sortOrder);
      const url = `/repair-requests${q.toString() ? `?${q.toString()}` : ''}`;
      const response = await api.get<ApiResponse<RepairRequest[]> & { nextCursor?: string | null }>(url);
      const readRequests = JSON.parse(localStorage.getItem('readRequests') || '{}');
      const items = (response.data.data || []).map(request => ({
        ...this.transformResponse(request),
        read: readRequests[request.requestId] || false
      }));
      return { items, nextCursor: (response.data as any).nextCursor || null };
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch all repair requests');
    }
  },

  // New: staff-only paginated fetch of my requests
  async getMyRepairRequests(params?: { status?: string[]; limit?: number; cursor?: string; sortBy?: string; sortOrder?: 'asc'|'desc' }): Promise<{ items: RepairRequest[]; nextCursor: string | null }>{
    try {
      const q = new URLSearchParams();
      if (params?.status?.length) q.set('status', params.status.join(','));
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.cursor) q.set('cursor', params.cursor);
      if (params?.sortBy) q.set('sortBy', params.sortBy);
      if (params?.sortOrder) q.set('sortOrder', params.sortOrder);
      const url = `/repair-requests/mine${q.toString() ? `?${q.toString()}` : ''}`;
      const response = await api.get<ApiResponse<RepairRequest[]> & { nextCursor?: string | null }>(url);
      const readRequests = JSON.parse(localStorage.getItem('readRequests') || '{}');
      const items = (response.data.data || []).map(request => ({
        ...this.transformResponse(request),
        read: readRequests[request.requestId] || false
      }));
      return { items, nextCursor: (response.data as any).nextCursor || null };
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch my repair requests');
    }
  },

  async getRepairRequest(id: string): Promise<RepairRequest> {
    try {
      const response = await api.get<ApiResponse<RepairRequest>>(`/repair-requests/${id}`);
      const readRequests = JSON.parse(localStorage.getItem('readRequests') || '{}');
      return {
        ...this.transformResponse(response.data.data),
        read: readRequests[response.data.data.requestId] || false
      };
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch repair request');
    }
  },

  async updateRepairRequest(id: string, data: Partial<RepairRequest>): Promise<RepairRequest> {
    try {
      const response = await api.put<ApiResponse<RepairRequest>>(`/repair-requests/${id}`, data);
      return this.transformResponse(response.data.data);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to update repair request');
    }
  },

  async deleteRepairRequest(id: string): Promise<void> {
    try {
      await api.delete(`/repair-requests/${id}`);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to delete repair request');
    }
  },

  async reviewRequest(requestId: string, reviewData: ReviewRequestData): Promise<RepairRequest> {
    try {
      const response = await api.post<ApiResponse<RepairRequest>>(
        `/repair-requests/${requestId}/review`, 
        reviewData
      );
      return this.transformResponse(response.data.data);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to review repair request');
    }
  },

  async updateTechnicianProgress(requestId: string, progressData: TechnicianProgressData): Promise<RepairRequest> {
    try {
      const response = await api.post<ApiResponse<RepairRequest>>(
        `/repair-requests/${requestId}/progress`,
        progressData
      );
      return this.transformResponse(response.data.data);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to update repair progress');
    }
  },

  // New: resubmit a rejected request
  async resubmitRequest(requestId: string, notes?: string): Promise<RepairRequest> {
    try {
      const response = await api.post<ApiResponse<RepairRequest>>(
        `/repair-requests/${requestId}/resubmit`,
        { notes }
      );
      return this.transformResponse(response.data.data);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to resubmit repair request');
    }
  },

  // Mark a request as read in local storage
  markAsRead(requestId: string) {
    const key = 'readRequests';
    const readRequests = JSON.parse(localStorage.getItem(key) || '{}');
    readRequests[requestId] = true;
    localStorage.setItem(key, JSON.stringify(readRequests));
  },

  // Mark request as unread
  markAsUnread(requestId: string) {
    const key = 'readRequests';
    const readRequests = JSON.parse(localStorage.getItem(key) || '{}');
    delete readRequests[requestId];
    localStorage.setItem(key, JSON.stringify(readRequests));
  },

  // Get unread count
  getUnreadCount(requests: RepairRequest[]): number {
    const readRequests = JSON.parse(localStorage.getItem('readRequests') || '{}');
    return requests.filter(request => !readRequests[request.requestId]).length;
  },

  // Check if a request is read
  isRead(requestId: string): boolean {
    const readRequests = JSON.parse(localStorage.getItem('readRequests') || '{}');
    return Boolean(readRequests[requestId]);
  },

  // Get full read map
  getReadMap(): Record<string, boolean> {
    try {
      return JSON.parse(localStorage.getItem('readRequests') || '{}');
    } catch {
      return {};
    }
  },

  async generateFinalReport(requestId: string, reportData: FinalReportData): Promise<RepairRequest> {
    try {
      const response = await api.post<ApiResponse<RepairRequest>>(
        `/repair-requests/${requestId}/final-report`, 
        reportData
      );
      return this.transformResponse(response.data.data);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to generate final report');
    }
  },

  async uploadReportPdf(requestId: string, file: File, type: 'final' | 'ier' = 'final'): Promise<RepairRequest> {
    const buffer = await file.arrayBuffer();
    // Convert ArrayBuffer to base64 without spread to support older TS targets
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);
    try {
      const response = await api.post<ApiResponse<RepairRequest>>(
        `/repair-requests/${requestId}/upload-pdf?type=${type}`,
        { fileName: file.name, fileBase64: base64 }
      );
      return this.transformResponse(response.data.data);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to upload PDF');
    }
  },

  async deleteStatusHistoryEntry(requestId: string, entryId: string): Promise<RepairRequest> {
    try {
      const response = await api.delete<ApiResponse<RepairRequest>>(`/repair-requests/${requestId}/status-history/${entryId}`);
      return this.transformResponse(response.data.data);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to delete history entry');
    }
  },

  // Admin: set explicit repair queue order by requestId sequence
  async setRepairQueueOrder(order: string[]): Promise<void> {
    if (!Array.isArray(order) || order.length === 0) throw new Error('Order must be a non-empty array');
    try {
      await api.post<ApiResponse<RepairRequest[]>>('/repair-requests/reorder', { order });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to reorder queue');
    }
  },
};