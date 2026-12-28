import { NextResponse } from "next/server";
import { getDataMode } from "@/lib/env";

export function okJson<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "X-Urja-Data-Mode": getDataMode(),
    },
  });
}

export function errJson(
  code: string,
  message: string,
  status = 400,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    {
      status,
      headers: {
        "X-Urja-Data-Mode": getDataMode(),
      },
    }
  );
}
