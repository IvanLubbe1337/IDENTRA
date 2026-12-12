const BLOCKED_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

function isSafeKey(key: string): boolean {
  return key.length > 0 && !BLOCKED_SEGMENTS.has(key);
}

/**
 * Splits a dot/bracket JSONPath like `emails[primary==true].value` or `groups[*].value`
 * into tokens while stripping optional leading `$.`.
 */
function parsePathTokens(rawPath: string): string[] {
  const cleaned = rawPath.trim().replace(/^\$\.?/, '');
  if (!cleaned) return [];
  const tokens: string[] = [];
  let buf = '';
  let inBracket = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === '[') {
      if (buf) {
        tokens.push(buf);
        buf = '';
      }
      inBracket = true;
      buf += ch;
    } else if (ch === ']') {
      buf += ch;
      tokens.push(buf);
      buf = '';
      inBracket = false;
    } else if (ch === '.' && !inBracket) {
      if (buf) {
        tokens.push(buf);
        buf = '';
      }
    } else {
      buf += ch;
    }
  }
  if (buf) tokens.push(buf);
  return tokens;
}

function evalToken(current: unknown, token: string): unknown {
  if (current === null || current === undefined) return undefined;

  if (token.startsWith('[') && token.endsWith(']')) {
    const inner = token.slice(1, -1).trim();
    if (!Array.isArray(current)) return undefined;

    if (inner === '*') {
      return current;
    }

    // Numeric index: [0]
    if (/^\d+$/.test(inner)) {
      return current[Number.parseInt(inner, 10)];
    }

    // Simple equality filter: [primary==true] or [type==work] or [type=="work"]
    const eqMatch = inner.match(/^([a-zA-Z0-9_$-]+)\s*==\s*["']?([^"']+)["']?$/);
    if (eqMatch) {
      const [, field, expectedRaw] = eqMatch;
      if (!isSafeKey(field)) return undefined;
      const expectedLower = expectedRaw.toLowerCase();
      return current.find((item) => {
        if (!item || typeof item !== 'object') return false;
        const val = (item as Record<string, unknown>)[field];
        if (val === undefined || val === null) return false;
        return String(val).toLowerCase() === expectedLower;
      });
    }

    return undefined;
  }

  // Handle wildcard propagation when previous token was `[*]`
  if (Array.isArray(current)) {
    if (!isSafeKey(token)) return undefined;
    const projected: unknown[] = [];
    for (const item of current) {
      if (item && typeof item === 'object' && Object.prototype.hasOwnProperty.call(item, token)) {
        const val = (item as Record<string, unknown>)[token];
        if (val !== undefined) projected.push(val);
      }
    }
    return projected;
  }

  if (typeof current === 'object') {
    if (!isSafeKey(token)) return undefined;
    // Allow literal property names containing dots (e.g. SCIM extension URN keys)
    const rec = current as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(rec, token)) {
      return rec[token];
    }
    // Case-insensitive fallback for APIs with inconsistent casing
    const lowerToken = token.toLowerCase();
    for (const [k, v] of Object.entries(rec)) {
      if (k.toLowerCase() === lowerToken && isSafeKey(k)) {
        return v;
      }
    }
  }

  return undefined;
}

/**
 * Safe, zero-eval JSONPath getter.
 * Also supports SCIM extension URN keys via exact property lookup before tokenization.
 */
export function getJsonPath(obj: unknown, pathExpr: string): unknown {
  if (obj === null || obj === undefined || !pathExpr) return undefined;
  const trimmed = pathExpr.trim();
  if (!trimmed || trimmed === '$' || trimmed === '.') return obj;

  // Direct key check (handles keys with colons/dots like `@odata.nextLink` or SCIM URNs)
  if (
    typeof obj === 'object' &&
    !Array.isArray(obj) &&
    isSafeKey(trimmed) &&
    Object.prototype.hasOwnProperty.call(obj, trimmed)
  ) {
    return (obj as Record<string, unknown>)[trimmed];
  }

  // Support SCIM extension prefix `urn:ietf:params:scim:schemas:extension:enterprise:2.0:User.department`
  if (trimmed.startsWith('urn:') && typeof obj === 'object' && !Array.isArray(obj)) {
    const rec = obj as Record<string, unknown>;
    for (const key of Object.keys(rec)) {
      if (trimmed === key) return rec[key];
      if (trimmed.startsWith(`${key}.`)) {
        const remainder = trimmed.slice(key.length + 1);
        return getJsonPath(rec[key], remainder);
      }
    }
  }

  const tokens = parsePathTokens(trimmed);
  let cur: unknown = obj;
  for (const token of tokens) {
    cur = evalToken(cur, token);
    if (cur === undefined) return undefined;
  }
  return cur;
}

/**
 * Sets a nested dot path safely on a target plain object (for outbound payload building).
 */
export function setJsonPath(target: Record<string, unknown>, pathExpr: string, value: unknown): void {
  const tokens = parsePathTokens(pathExpr);
  if (tokens.length === 0) return;

  let cur: Record<string, unknown> = target;
  for (let i = 0; i < tokens.length - 1; i += 1) {
    const seg = tokens[i];
    if (seg.startsWith('[') || !isSafeKey(seg)) return;
    const next = cur[seg];
    if (!next || typeof next !== 'object' || Array.isArray(next)) {
      cur[seg] = {};
    }
    cur = cur[seg] as Record<string, unknown>;
  }
  const leaf = tokens[tokens.length - 1];
  if (!leaf.startsWith('[') && isSafeKey(leaf)) {
    cur[leaf] = value;
  }
}

/**
 * Renders `{{path.to.value}}` placeholders inside strings (URLs, headers, JSON strings).
 * When `encodeUriComponent` is true (for URL path segments), safely URI-encodes values.
 */
export function renderTemplateString(
  template: string,
  context: Record<string, unknown>,
  options?: { encodeUriComponent?: boolean }
): string {
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, expr: string) => {
    const val = getJsonPath(context, expr.trim());
    if (val === undefined || val === null) return '';
    const str = typeof val === 'string' ? val : String(val);
    return options?.encodeUriComponent ? encodeURIComponent(str) : str;
  });
}

/**
 * Recursively renders `{{path}}` placeholders inside a JSON template object/array.
 * Preserves native booleans/numbers/arrays when an entire string value is a single `{{path}}`.
 */
export function renderTemplateJson(
  template: unknown,
  context: Record<string, unknown>,
  depth = 0
): unknown {
  if (depth > 10 || template === null || template === undefined) return template;

  if (typeof template === 'string') {
    const exactMatch = template.trim().match(/^\{\{\s*([^}]+?)\s*\}\}$/);
    if (exactMatch) {
      const val = getJsonPath(context, exactMatch[1].trim());
      return val !== undefined ? val : '';
    }
    return renderTemplateString(template, context);
  }

  if (Array.isArray(template)) {
    return template.map((item) => renderTemplateJson(item, context, depth + 1));
  }

  if (typeof template === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(template as Record<string, unknown>)) {
      if (!isSafeKey(k)) continue;
      out[k] = renderTemplateJson(v, context, depth + 1);
    }
    return out;
  }

  return template;
}

export interface DiscoveredFieldSchema {
  path: string;
  sampleValue: string;
  valueType: string;
}

/**
 * Flattens sample JSON objects into candidate JSONPaths + example values for the Onboarding UI.
 */
export function discoverJsonPaths(
  samples: Record<string, unknown>[],
  maxFields = 60
): DiscoveredFieldSchema[] {
  const found = new Map<string, DiscoveredFieldSchema>();

  const walk = (value: unknown, prefix: string, depth: number) => {
    if (found.size >= maxFields || depth > 4 || value === null || value === undefined) return;

    if (Array.isArray(value)) {
      if (value.length === 0) return;
      const first = value[0];
      if (first && typeof first === 'object' && !Array.isArray(first)) {
        for (const [k, v] of Object.entries(first as Record<string, unknown>)) {
          if (!isSafeKey(k)) continue;
          const p = `${prefix}[*].${k}`;
          if (typeof v !== 'object' || v === null) {
            if (!found.has(p)) {
              found.set(p, {
                path: p,
                sampleValue: String(v ?? '').slice(0, 80),
                valueType: `array<${typeof v}>`,
              });
            }
          }
        }
      } else if (prefix && !found.has(prefix)) {
        found.set(prefix, {
          path: prefix,
          sampleValue: value.slice(0, 3).map(String).join(', ').slice(0, 80),
          valueType: `array<${typeof first}>`,
        });
      }
      return;
    }

    if (typeof value === 'object') {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (!isSafeKey(k)) continue;
        const nextPath = prefix ? `${prefix}.${k}` : k;
        if (v !== null && typeof v === 'object') {
          walk(v, nextPath, depth + 1);
        } else if (!found.has(nextPath)) {
          found.set(nextPath, {
            path: nextPath,
            sampleValue: String(v ?? '').slice(0, 80),
            valueType: v === null ? 'null' : typeof v,
          });
        }
      }
    }
  };

  for (const sample of samples.slice(0, 5)) {
    walk(sample, '', 0);
  }

  return Array.from(found.values()).sort((a, b) => a.path.localeCompare(b.path));
}
