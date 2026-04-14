# Architecture

## Project Structure

**App Router (Next.js 15+)**: Server Components handle data fetching at the edge for performance, Client Components handle interactive UI (forms, state). API routes bridge client components to server operations that need authentication or external APIs.

**Supabase**: Single provider for auth (SSR-compatible cookies), database, and real-time. RLS policies enforce data isolation at the row level based on auth.uid().

**Data Layer**: `lib/actions/` contains server-side data fetching functions called from Server Components. `lib/supabase/` has separate server (cookies) and client (browser) clients to avoid mixing contexts.

**UI**: shadcn/ui components for consistent design system. Custom components in `components/` layer business logic.

**Why**: Server Components eliminate client-side hydration for data fetching, improving initial load time. Separate server/client Supabase clients prevent runtime errors from mixing SSR and browser contexts.

## Multi-Tenant SaaS Change

**Current**: RLS policies use `auth.uid()` for row-level isolation. This assumes single-tenant per user.

**Production Change**: Add `tenant_id` to all tables and include tenant context in auth session (via custom claims or separate table). RLS policies would check `auth.uid()` AND tenant_id. Add tenant middleware to inject tenant context into all requests. This prevents cross-tenant data leaks and enables per-tenant rate limiting, billing, and isolation.

## 10,000 AI Queries Per Day

**What Breaks**: OpenAI API rate limits and latency. Current implementation streams directly from API route with no queuing or caching. 10k queries/day = ~416/hour peak, which could hit rate limits during spikes.

**Fix**:
1. **Message Queue**: Redis/SQS to queue AI requests, process asynchronously with workers
2. **Rate Limiting**: Per-user token bucket to prevent abuse
3. **Caching**: Cache identical queries (Redis) with 1-hour TTL
4. **Batch Processing**: Group similar queries to reduce API calls
5. **Connection Pooling**: Reuse OpenAI connections across workers
6. **Fallback**: Queue overflow to cheaper models or offline processing

**Priority**: Queue + rate limiting first (prevents rate limit errors), then caching (reduces costs), then batch processing (optimizes throughput).
