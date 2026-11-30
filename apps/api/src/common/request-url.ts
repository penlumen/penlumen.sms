import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';

/**
 * The address each request reached this API at (scheme and host, as the
 * proxy in front saw it), so links and the OpenID issuer match the domain in
 * use without configuring one: the same API can serve several schools'
 * domains.
 */
const store = new AsyncLocalStorage<{ base: string }>();

export function requestUrlMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value)?.split(',')[0]?.trim();
  const proto =
    first(req.headers['x-forwarded-proto']) || req.protocol || 'http';
  const host = first(req.headers['x-forwarded-host']) || req.headers.host;
  const base =
    host && /^[a-z0-9.\-:\[\]]+$/i.test(host) ? `${proto}://${host}` : '';
  store.run({ base }, () => next());
}

/** This request's base address (e.g. https://api.school.com), or ''. */
export const requestBaseUrl = () => store.getStore()?.base || '';
