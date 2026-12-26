import { NextRequest, NextResponse } from "next/server";
import { resolveForwardedClientIp } from "@/lib/proxyIp";

const BACKEND_CANDIDATES = process.env.BACKEND_URL
  ? [process.env.BACKEND_URL]
  : ["http://127.0.0.1:8004", "http://127.0.0.1:8000"];

const MAX_BODY_BYTES = 1024 * 1024;

const FORWARDED_HEADERS = [
  "authorization",
  "x-tenant-id",
  "x-api-key",
  "x-admin-key",
  "stripe-signature",
  "webhook-id",
  "webhook-timestamp",
  "webhook-signature",
];

function buildForwardHeaders(req: NextRequest, withJsonContentType = false): Record<string, string> {
  const out: Record<string, string> = {};
  if (withJsonContentType) {
    out["Content-Type"] = req.headers.get("content-type") || "application/json";
  }
  for (const name of FORWARDED_HEADERS) {
    const val = req.headers.get(name);
    if (val) out[name] = val;
  }
  // Forward one validated IP (the right-most proxy-added entry), never the
  // raw client header. Missing/invalid values fall back to the backend peer.
  const clientIp = resolveForwardedClientIp(req.headers);
  if (clientIp) out["x-forwarded-for"] = clientIp;
  return out;
}

function bodyTooLargeResponse(): NextResponse {
  return NextResponse.json(
    { detail: "Request body is too large (1 MB limit)." },
    { status: 413 }
  );
}

function forwardResponse(res: Response): Response {
  return new Response(res.body, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}

async function fetchBackend(pathWithQuery: string, init: RequestInit): Promise<Response> {
  let lastError: unknown;
  for (const base of BACKEND_CANDIDATES) {
    try {
      return await fetch(`${base}/${pathWithQuery}`, { ...init, cache: "no-store" });
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("All backend candidates unreachable");
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  try {
    const res = await fetchBackend(`${path.join("/")}${req.nextUrl.search}`, {
      headers: buildForwardHeaders(req),
    });
    return forwardResponse(res);
  } catch (err: unknown) {
    return NextResponse.json(
      { detail: `Proxy GET failed: ${(err as Error).message}` },
      { status: 502 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const joined = path.join("/");
  if (joined === "rag/ingest") {
    return NextResponse.json(
      { detail: "Ingestion endpoint is blocked via web proxy" },
      { status: 403 }
    );
  }
  const declaredLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return bodyTooLargeResponse();
  }
  try {
    const bodyText = await req.text();
    if (new TextEncoder().encode(bodyText).byteLength > MAX_BODY_BYTES) {
      return bodyTooLargeResponse();
    }
    const res = await fetchBackend(`${joined}${req.nextUrl.search}`, {
      method: "POST",
      headers: buildForwardHeaders(req, true),
      body: bodyText,
    });
    if (res.headers.get("Content-Type")?.includes("text/event-stream") && res.body) {
      return new Response(res.body, {
        status: res.status,
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    return forwardResponse(res);
  } catch (err: unknown) {
    return NextResponse.json(
      { detail: `Proxy POST failed: ${(err as Error).message}` },
      { status: 502 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  try {
    const res = await fetchBackend(`${path.join("/")}${req.nextUrl.search}`, {
      method: "DELETE",
      headers: buildForwardHeaders(req),
    });
    return forwardResponse(res);
  } catch (err: unknown) {
    return NextResponse.json(
      { detail: `Proxy DELETE failed: ${(err as Error).message}` },
      { status: 502 }
    );
  }
}
