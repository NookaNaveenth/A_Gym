import { gymService, HttpError } from '../engine/gymService';
import {
  exportCollectionExcel,
  exportCollectionPdf,
  exportPaidUnpaidExcel,
  exportPaidUnpaidPdf,
  exportPaymentHistoryExcel,
  exportPaymentHistoryPdf,
  exportPendingExcel,
  exportPendingPdf,
} from '../engine/exportService';

function requireSession() {
  const token = localStorage.getItem('arnold_gym_token');
  if (!token) {
    localStorage.removeItem('arnold_gym_token');
    localStorage.removeItem('arnold_gym_user');
    if (typeof window !== 'undefined' && !window.location.hash.startsWith('#/login')) {
      window.location.hash = '#/login';
    }
    throw new HttpError(401, 'Authentication required');
  }
}

function toAxiosError(err) {
  if (err instanceof HttpError) {
    const error = new Error(err.message);
    error.response = {
      status: err.status,
      data: { message: err.message },
    };
    return error;
  }
  const error = new Error(err?.message || 'Unexpected error');
  error.response = {
    status: 500,
    data: { message: error.message },
  };
  return error;
}

async function handleRequest(method, url, body, config = {}) {
  const cleanPath = url.split('?')[0];
  const params = config?.params || {};

  try {
    if (method === 'POST' && cleanPath === '/auth/login') {
      const data = await gymService.login(body || {});
      return { data, headers: {} };
    }

    requireSession();

    if (method === 'GET' && cleanPath === '/settings') {
      return { data: await gymService.getSettings(), headers: {} };
    }

    if (method === 'GET' && cleanPath === '/dashboard') {
      return { data: await gymService.getDashboard(params), headers: {} };
    }

    if (method === 'GET' && cleanPath === '/members/next-code') {
      return { data: await gymService.getNextMemberCode(), headers: {} };
    }

    if (method === 'GET' && cleanPath === '/members') {
      return { data: await gymService.listMembers(params), headers: {} };
    }

    if (method === 'POST' && cleanPath === '/members') {
      return { data: await gymService.createMember(body), headers: {} };
    }

    const memberActionMatch = cleanPath.match(/^\/members\/(\d+)\/(deactivate|reactivate)$/);
    if (method === 'POST' && memberActionMatch) {
      const [, id, action] = memberActionMatch;
      const data =
        action === 'deactivate'
          ? await gymService.deactivateMember(id)
          : await gymService.reactivateMember(id);
      return { data, headers: {} };
    }

    const memberIdMatch = cleanPath.match(/^\/members\/(\d+)$/);
    if (memberIdMatch) {
      const [, id] = memberIdMatch;
      if (method === 'GET') {
        return { data: await gymService.getMemberDetails(id), headers: {} };
      }
      if (method === 'PUT') {
        return { data: await gymService.updateMember(id, body), headers: {} };
      }
      if (method === 'DELETE') {
        await gymService.deleteMember(id);
        return { data: null, headers: {} };
      }
    }

    if (method === 'GET' && cleanPath === '/payments/installments') {
      return { data: await gymService.listInstallments(params), headers: {} };
    }

    if (method === 'POST' && cleanPath === '/payments/record') {
      return { data: await gymService.recordPayment(body), headers: {} };
    }

    if (method === 'GET' && cleanPath === '/payments/history') {
      return { data: await gymService.getPaymentHistory(params), headers: {} };
    }

    const reverseMatch = cleanPath.match(/^\/payments\/(\d+)\/reverse$/);
    if (method === 'POST' && reverseMatch) {
      const [, id] = reverseMatch;
      return { data: await gymService.reversePayment(id, body), headers: {} };
    }

    if (method === 'GET' && cleanPath === '/payments/export/excel') {
      const [gym, payments] = await Promise.all([
        gymService.getSettings(),
        gymService.getPaymentHistory(params),
      ]);
      return {
        data: exportPaymentHistoryExcel(gym, payments),
        headers: { 'content-disposition': 'attachment; filename="arnold-strong-gym-payment-history.xlsx"' },
      };
    }

    if (method === 'GET' && cleanPath === '/payments/export/pdf') {
      const [gym, payments] = await Promise.all([
        gymService.getSettings(),
        gymService.getPaymentHistory(params),
      ]);
      return {
        data: exportPaymentHistoryPdf(gym, payments),
        headers: { 'content-disposition': 'attachment; filename="arnold-strong-gym-payment-history.pdf"' },
      };
    }

    if (method === 'GET' && cleanPath === '/reports/collection') {
      return { data: await gymService.getCollectionReport(params), headers: {} };
    }

    if (method === 'GET' && cleanPath === '/reports/paid-unpaid') {
      return { data: await gymService.getPaidUnpaidReport(params), headers: {} };
    }

    if (method === 'GET' && cleanPath === '/reports/pending') {
      return { data: await gymService.getPendingReport(), headers: {} };
    }

    if (method === 'GET' && (cleanPath === '/reports/export/excel' || cleanPath === '/reports/export/pdf')) {
      const isExcel = cleanPath.endsWith('/excel');
      const ext = isExcel ? 'xlsx' : 'pdf';
      const type = String(params.type || '').toUpperCase();
      const now = new Date();
      const m = Number(params.month) || now.getMonth() + 1;
      const y = Number(params.year) || now.getFullYear();
      const gym = await gymService.getSettings();

      let blob;
      let filename;
      if (type === 'COLLECTION') {
        const report = await gymService.getCollectionReport({ month: m, year: y });
        blob = isExcel ? exportCollectionExcel(gym, report) : exportCollectionPdf(gym, report);
        filename = `arnold-strong-gym-collection-${y}-${String(m).padStart(2, '0')}.${ext}`;
      } else if (type === 'PAID_UNPAID') {
        const report = await gymService.getPaidUnpaidReport({ month: m, year: y });
        blob = isExcel ? exportPaidUnpaidExcel(gym, report) : exportPaidUnpaidPdf(gym, report);
        filename = `arnold-strong-gym-paid-unpaid-${y}-${String(m).padStart(2, '0')}.${ext}`;
      } else if (type === 'PENDING') {
        const report = await gymService.getPendingReport();
        blob = isExcel ? exportPendingExcel(gym, report) : exportPendingPdf(gym, report);
        filename = `arnold-strong-gym-pending-payments.${ext}`;
      } else {
        throw new HttpError(400, `Unsupported report type: ${params.type}`);
      }

      return {
        data: blob,
        headers: { 'content-disposition': `attachment; filename="${filename}"` },
      };
    }

    throw new HttpError(404, `Unknown local route: ${method} ${cleanPath}`);
  } catch (err) {
    throw toAxiosError(err);
  }
}

const apiClient = {
  get: (url, config) => handleRequest('GET', url, null, config),
  post: (url, body, config) => handleRequest('POST', url, body, config),
  put: (url, body, config) => handleRequest('PUT', url, body, config),
  delete: (url, config) => handleRequest('DELETE', url, null, config),
};

export function extractErrorMessage(err, fallback = 'Something went wrong') {
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback
  );
}

export async function downloadBlob(url, params = {}, defaultFilename = 'download') {
  const response = await apiClient.get(url, {
    params,
    responseType: 'blob',
  });
  const disposition = response.headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : defaultFilename;

  const blob = response.data instanceof Blob ? response.data : new Blob([response.data]);
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export default apiClient;
