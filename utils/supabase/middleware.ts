import { type NextRequest } from "next/server";
import { createSupabaseMiddlewareClient } from "@/lib/supabase/middleware";

export const createClient = (request: NextRequest) =>
  createSupabaseMiddlewareClient(request);
