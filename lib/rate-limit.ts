// Simple in-memory rate limiter
// For production with multiple instances, use Redis-based rate limiting

interface RateLimitEntry {
  count: number
  resetTime: number
}

const rateLimitMap = new Map<string, RateLimitEntry>()

export function rateLimit(
  identifier: string,
  maxRequests: number,
  windowMs: number
): { success: boolean; resetTime: number } {
  const now = Date.now()
  const entry = rateLimitMap.get(identifier)

  // Clean up expired entries
  if (entry && entry.resetTime < now) {
    rateLimitMap.delete(identifier)
  }

  const currentEntry = rateLimitMap.get(identifier)

  if (!currentEntry) {
    rateLimitMap.set(identifier, {
      count: 1,
      resetTime: now + windowMs
    })
    return { success: true, resetTime: now + windowMs }
  }

  if (currentEntry.count >= maxRequests) {
    return { success: false, resetTime: currentEntry.resetTime }
  }

  currentEntry.count++
  return { success: true, resetTime: currentEntry.resetTime }
}

// Clean up expired entries periodically (run every minute)
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of rateLimitMap.entries()) {
      if (entry.resetTime < now) {
        rateLimitMap.delete(key)
      }
    }
  }, 60000)
}
