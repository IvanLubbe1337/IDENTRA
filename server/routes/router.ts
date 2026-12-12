import type { ServerResponse } from 'node:http';
import { isDatabaseConfigured } from '../db/client';
import { sendJson, type ApiRequest } from '../http';
import {
  handleAdoptAccount,
  handleAuthLogin,
  handleAuthLogout,
  handleAuthMe,
  handleBootstrap,
  handleBulkFindings,
  handleBulkReviews,
  handleHealth,
  handleListAuditLogs,
  handleListFindings,
  handleListImports,
  handleListReviews,
  handleRevokeAssignment,
} from './governanceRoutes';
import {
  handleAdPreviewOrImport,
  handleCollectorScriptDownload,
  handleCreateSystem,
  handleGetAdConfig,
  handleListSystems,
  handlePutAdConfig,
  handleRotateIngestSecret,
  handleSignedPushIngest,
  handleTestSystemConnection,
} from './systemsRoutes';
import {
  handleApiPreviewOrImport,
  handleCreateProvisioningJob,
  handleDiscardProvisioningJob,
  handleDiscoverApiSchema,
  handleExecuteProvisioningJob,
  handleGetApiConfig,
  handleListApiPresets,
  handleListProvisioningJobs,
  handlePutApiConfig,
} from './apiConnectorRoutes';

export async function handleApiRequest(req: ApiRequest, res: ServerResponse): Promise<void> {
  const method = (req.method ?? 'GET').toUpperCase();
  const url = new URL(req.url ?? '/', 'http://localhost');
  const pathname = url.pathname.replace(/\/+$/, '') || '/';

  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    // Health & auth/me work even before DATABASE_URL is configured
    if (pathname === '/api/health' && method === 'GET') {
      await handleHealth(req, res);
      return;
    }
    if (pathname === '/api/auth/me' && method === 'GET') {
      await handleAuthMe(req, res);
      return;
    }

    if (!isDatabaseConfigured()) {
      sendJson(res, 503, {
        error: 'DATABASE_URL is not configured. Configure Supabase or local PostgreSQL in .env.local / Vercel Settings.',
        code: 'DB_UNCONFIGURED',
      });
      return;
    }

    // Auth
    if (pathname === '/api/auth/login' && method === 'POST') {
      await handleAuthLogin(req, res);
      return;
    }
    if (pathname === '/api/auth/logout' && method === 'POST') {
      await handleAuthLogout(req, res);
      return;
    }

    // Bootstrap
    if (pathname === '/api/bootstrap' && method === 'GET') {
      await handleBootstrap(req, res);
      return;
    }

    // Systems & Active Directory / API / SCIM / Entra ID Onboarding
    if (pathname === '/api/systems/presets' && method === 'GET') {
      await handleListApiPresets(req, res);
      return;
    }
    if (pathname === '/api/systems' && method === 'GET') {
      await handleListSystems(req, res);
      return;
    }
    if (pathname === '/api/systems' && method === 'POST') {
      await handleCreateSystem(req, res);
      return;
    }

    const sysApiConfigMatch = pathname.match(/^\/api\/systems\/([^/]+)\/api-config$/);
    if (sysApiConfigMatch) {
      if (method === 'GET') {
        await handleGetApiConfig(req, res, sysApiConfigMatch[1]);
        return;
      }
      if (method === 'PUT') {
        await handlePutApiConfig(req, res, sysApiConfigMatch[1]);
        return;
      }
    }

    const sysDiscoverMatch = pathname.match(/^\/api\/systems\/([^/]+)\/discover$/);
    if (sysDiscoverMatch && method === 'POST') {
      await handleDiscoverApiSchema(req, res, sysDiscoverMatch[1]);
      return;
    }

    const sysApiPreviewMatch = pathname.match(/^\/api\/systems\/([^/]+)\/api-preview$/);
    if (sysApiPreviewMatch && method === 'POST') {
      await handleApiPreviewOrImport(req, res, sysApiPreviewMatch[1], true);
      return;
    }

    const sysApiImportMatch = pathname.match(/^\/api\/systems\/([^/]+)\/api-import$/);
    if (sysApiImportMatch && method === 'POST') {
      await handleApiPreviewOrImport(req, res, sysApiImportMatch[1], false);
      return;
    }

    const sysAdConfigMatch = pathname.match(/^\/api\/systems\/([^/]+)\/ad-config$/);
    if (sysAdConfigMatch) {
      if (method === 'GET') {
        await handleGetAdConfig(req, res, sysAdConfigMatch[1]);
        return;
      }
      if (method === 'PUT') {
        await handlePutAdConfig(req, res, sysAdConfigMatch[1]);
        return;
      }
    }

    const sysTestMatch = pathname.match(/^\/api\/systems\/([^/]+)\/test$/);
    if (sysTestMatch && method === 'POST') {
      await handleTestSystemConnection(req, res, sysTestMatch[1]);
      return;
    }

    const sysPreviewMatch = pathname.match(/^\/api\/systems\/([^/]+)\/ad-preview$/);
    if (sysPreviewMatch && method === 'POST') {
      await handleAdPreviewOrImport(req, res, sysPreviewMatch[1], true);
      return;
    }

    const sysImportMatch = pathname.match(/^\/api\/systems\/([^/]+)\/import$/);
    if (sysImportMatch && method === 'POST') {
      await handleAdPreviewOrImport(req, res, sysImportMatch[1], false);
      return;
    }

    const sysCollectorMatch = pathname.match(/^\/api\/systems\/([^/]+)\/collector-script$/);
    if (sysCollectorMatch && method === 'GET') {
      await handleCollectorScriptDownload(req, res, sysCollectorMatch[1]);
      return;
    }

    const sysRotateMatch = pathname.match(/^\/api\/systems\/([^/]+)\/rotate-ingest-secret$/);
    if (sysRotateMatch && method === 'POST') {
      await handleRotateIngestSecret(req, res, sysRotateMatch[1]);
      return;
    }

    // Signed On-Prem PowerShell Push-Ingest API
    const ingestMatch = pathname.match(/^\/api\/integrations\/([^/]+)\/ingest$/);
    if (ingestMatch && method === 'POST') {
      await handleSignedPushIngest(req, res, ingestMatch[1]);
      return;
    }

    // Core Spine: Reviews, Findings, Accounts, Assignments, Imports, Audit Logs
    if (pathname === '/api/reviews' && method === 'GET') {
      await handleListReviews(req, res);
      return;
    }
    if (pathname === '/api/reviews/bulk' && method === 'POST') {
      await handleBulkReviews(req, res);
      return;
    }
    if (pathname === '/api/findings' && method === 'GET') {
      await handleListFindings(req, res);
      return;
    }
    if (pathname === '/api/findings/bulk' && method === 'POST') {
      await handleBulkFindings(req, res);
      return;
    }
    if (pathname === '/api/accounts/adopt' && method === 'POST') {
      await handleAdoptAccount(req, res);
      return;
    }
    const revokeAssignMatch = pathname.match(/^\/api\/assignments\/([^/]+)\/revoke$/);
    if (revokeAssignMatch && method === 'POST') {
      await handleRevokeAssignment(req, res, revokeAssignMatch[1]);
      return;
    }
    if (pathname === '/api/provisioning/jobs' && method === 'GET') {
      await handleListProvisioningJobs(req, res);
      return;
    }
    if (pathname === '/api/provisioning/jobs' && method === 'POST') {
      await handleCreateProvisioningJob(req, res);
      return;
    }
    const provExecMatch = pathname.match(/^\/api\/provisioning\/jobs\/([^/]+)\/execute$/);
    if (provExecMatch && method === 'POST') {
      await handleExecuteProvisioningJob(req, res, provExecMatch[1]);
      return;
    }
    const provDiscardMatch = pathname.match(/^\/api\/provisioning\/jobs\/([^/]+)\/discard$/);
    if (provDiscardMatch && method === 'POST') {
      await handleDiscardProvisioningJob(req, res, provDiscardMatch[1]);
      return;
    }
    if (pathname === '/api/imports' && method === 'GET') {
      await handleListImports(req, res);
      return;
    }
    if (pathname === '/api/audit-logs' && method === 'GET') {
      await handleListAuditLogs(req, res);
      return;
    }

    sendJson(res, 404, { error: `API route not found: ${method} ${pathname}` });
  } catch (err) {
    console.error(`[IDENTRA API Error] ${method} ${pathname}:`, err);
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
