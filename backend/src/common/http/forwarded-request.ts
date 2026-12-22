import type { Request as ExpressRequest, Response as ExpressResponse } from "express";
import { rawBody } from "../guards/internal-request.guard";

export function forwardedRequest(raw: ExpressRequest) {
  const publicOrigin = process.env.AFTR_PUBLIC_ORIGIN!;
  const url = new URL(publicOrigin);
  url.search = raw.originalUrl.includes("?") ? raw.originalUrl.slice(raw.originalUrl.indexOf("?")) : "";
  const headers = new Headers();
  for (const name of ["authorization", "content-type", "origin", "sec-fetch-site"]) {
    const value = raw.get(name);
    if (value) headers.set(name, value);
  }
  return new Request(url, { method: raw.method, headers, ...(raw.method === "POST" && { body: Uint8Array.from(rawBody(raw)) }) });
}


export async function sendResponse(response: ExpressResponse, result: Response) {
  for (const name of ["content-type", "content-disposition", "location"]) {
    const value = result.headers.get(name);
    if (value) response.setHeader(name, value);
  }
  response.status(result.status).send(Buffer.from(await result.arrayBuffer()));
}

