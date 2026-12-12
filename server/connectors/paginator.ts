import { executeHttpRequest } from './httpClient';
import { getJsonPath } from './jsonPath';

export type PaginationStrategy =
  | 'odata_next_link'
  | 'scim'
  | 'link_header'
  | 'cursor'
  | 'page_offset'
  | 'none';

export interface PaginatedFetchConfig {
  baseUrl: string;
  endpointPath: string;
  itemsPath: string; // e.g. 'value' (Graph), 'Resources' (SCIM), 'data', or '$' for root array
  pagination: PaginationStrategy;
  pageSize?: number;
  maxPages?: number;
  maxRecords?: number;
  /** For cursor pagination */
  cursorResponsePath?: string;
  cursorQueryParam?: string;
  /** For page/offset pagination */
  pageQueryParam?: string;
  limitQueryParam?: string;
  headers?: Record<string, string>;
  queryParams?: Record<string, string>;
  allowPrivateNetwork?: boolean;
  fetchImpl?: typeof fetch;
}

export interface PaginatedFetchResult {
  items: Record<string, unknown>[];
  pagesFetched: number;
  truncated: boolean;
  warnings: string[];
  lastStatus: number;
}

function joinUrl(baseUrl: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanBase}${cleanPath}`;
}

function appendQueryParams(rawUrl: string, params: Record<string, string>): string {
  const entries = Object.entries(params);
  if (entries.length === 0) return rawUrl;
  const u = new URL(rawUrl);
  for (const [k, v] of entries) {
    if (!u.searchParams.has(k)) {
      u.searchParams.set(k, v);
    }
  }
  return u.toString();
}

function extractLinkHeaderNext(linkHeader: string | undefined): string | null {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(',')) {
    const match = part.match(/<([^>]+)>\s*;\s*rel=["']?next["']?/i);
    if (match?.[1]) return match[1];
  }
  return null;
}

function extractItemsArray(payload: unknown, itemsPath: string): Record<string, unknown>[] {
  let raw: unknown;
  if (!itemsPath || itemsPath === '$' || itemsPath === '.') {
    raw = payload;
  } else {
    raw = getJsonPath(payload, itemsPath);
  }
  if (!Array.isArray(raw)) {
    if (Array.isArray(payload)) raw = payload;
    else return [];
  }
  return (raw as unknown[]).filter(
    (entry): entry is Record<string, unknown> =>
      Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry)
  );
}

export async function fetchPaginatedCollection(
  cfg: PaginatedFetchConfig
): Promise<PaginatedFetchResult> {
  const maxPages = Math.min(Math.max(cfg.maxPages ?? 50, 1), 200);
  const maxRecords = Math.min(Math.max(cfg.maxRecords ?? 5000, 1), 25_000);
  const pageSize = Math.min(Math.max(cfg.pageSize ?? 100, 1), 999);

  const items: Record<string, unknown>[] = [];
  const warnings: string[] = [];
  let pagesFetched = 0;
  let truncated = false;
  let lastStatus = 200;

  let nextUrl: string | null = appendQueryParams(
    joinUrl(cfg.baseUrl, cfg.endpointPath),
    cfg.queryParams ?? {}
  );

  // Set initial pagination query parameters for SCIM / offset strategies
  if (cfg.pagination === 'scim') {
    const u = new URL(nextUrl);
    if (!u.searchParams.has('startIndex')) u.searchParams.set('startIndex', '1');
    if (!u.searchParams.has('count')) u.searchParams.set('count', String(pageSize));
    nextUrl = u.toString();
  } else if (cfg.pagination === 'page_offset') {
    const u = new URL(nextUrl);
    const pageParam = cfg.pageQueryParam || 'page';
    const limitParam = cfg.limitQueryParam || 'limit';
    if (!u.searchParams.has(pageParam)) u.searchParams.set(pageParam, '1');
    if (!u.searchParams.has(limitParam)) u.searchParams.set(limitParam, String(pageSize));
    nextUrl = u.toString();
  }

  let currentStartIndex = 1;
  let currentPageNumber = 1;

  while (nextUrl && pagesFetched < maxPages && items.length < maxRecords) {
    pagesFetched += 1;
    const res = await executeHttpRequest({
      method: 'GET',
      url: nextUrl,
      headers: cfg.headers,
      allowPrivateNetwork: cfg.allowPrivateNetwork,
      fetchImpl: cfg.fetchImpl,
    });
    lastStatus = res.status;

    if (!res.ok) {
      throw new Error(
        `GET ${nextUrl} failed with HTTP ${res.status}: ${res.rawText.slice(0, 260)}`
      );
    }

    const pageItems = extractItemsArray(res.json, cfg.itemsPath);
    for (const entry of pageItems) {
      if (items.length >= maxRecords) {
        truncated = true;
        break;
      }
      items.push(entry);
    }

    if (items.length >= maxRecords) {
      truncated = true;
      warnings.push(`Reached maxRecords safety cap (${maxRecords}).`);
      break;
    }

    // Determine next page URL
    const bodyObj = (res.json ?? {}) as Record<string, unknown>;
    if (cfg.pagination === 'none') {
      nextUrl = null;
    } else if (cfg.pagination === 'odata_next_link') {
      const nextLink = bodyObj['@odata.nextLink'];
      nextUrl =
        typeof nextLink === 'string' && nextLink.length > 0
          ? appendQueryParams(nextLink, cfg.queryParams ?? {})
          : null;
    } else if (cfg.pagination === 'scim') {
      const totalResults = Number(bodyObj.totalResults ?? 0);
      const itemsPerPage = Number(bodyObj.itemsPerPage ?? pageItems.length);
      const startIndex = Number(bodyObj.startIndex ?? currentStartIndex);
      if (itemsPerPage > 0 && startIndex + itemsPerPage <= totalResults) {
        currentStartIndex = startIndex + itemsPerPage;
        const u = new URL(joinUrl(cfg.baseUrl, cfg.endpointPath));
        for (const [k, v] of Object.entries(cfg.queryParams ?? {})) {
          u.searchParams.set(k, v);
        }
        u.searchParams.set('startIndex', String(currentStartIndex));
        u.searchParams.set('count', String(pageSize));
        nextUrl = u.toString();
      } else {
        nextUrl = null;
      }
    } else if (cfg.pagination === 'link_header') {
      const nextLink = extractLinkHeaderNext(res.headers.link);
      nextUrl = nextLink ? appendQueryParams(joinUrl(cfg.baseUrl, nextLink), cfg.queryParams ?? {}) : null;
    } else if (cfg.pagination === 'cursor') {
      const cursorPath = cfg.cursorResponsePath || 'next_cursor';
      const cursorParam = cfg.cursorQueryParam || 'cursor';
      const nextCursor = getJsonPath(bodyObj, cursorPath);
      if (typeof nextCursor === 'string' && nextCursor.length > 0) {
        const u = new URL(joinUrl(cfg.baseUrl, cfg.endpointPath));
        for (const [k, v] of Object.entries(cfg.queryParams ?? {})) {
          u.searchParams.set(k, v);
        }
        u.searchParams.set(cursorParam, nextCursor);
        nextUrl = u.toString();
      } else {
        nextUrl = null;
      }
    } else if (cfg.pagination === 'page_offset') {
      if (pageItems.length >= pageSize) {
        currentPageNumber += 1;
        const u = new URL(joinUrl(cfg.baseUrl, cfg.endpointPath));
        for (const [k, v] of Object.entries(cfg.queryParams ?? {})) {
          u.searchParams.set(k, v);
        }
        u.searchParams.set(cfg.pageQueryParam || 'page', String(currentPageNumber));
        u.searchParams.set(cfg.limitQueryParam || 'limit', String(pageSize));
        nextUrl = u.toString();
      } else {
        nextUrl = null;
      }
    }

    if (nextUrl && pagesFetched >= maxPages) {
      truncated = true;
      warnings.push(`Reached maxPages safety cap (${maxPages}).`);
    }
  }

  return { items, pagesFetched, truncated, warnings, lastStatus };
}
