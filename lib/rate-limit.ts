import { RateLimiterMemory, RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import { NextRequest, NextResponse } from 'next/server';

// Rate limit configurations
export const RATE_LIMITS = {
  // Authentication endpoints - strict limits to prevent brute force
  login: { points: 5, duration: 900 },        // 5 attempts per 15 minutes
  signup: { points: 3, duration: 3600 },      // 3 accounts per hour
  verification: { points: 3, duration: 3600 }, // 3 verification emails per hour
  resendVerification: { points: 2, duration: 3600 }, // 2 resends per hour
  passwordReset: { points: 3, duration: 3600 }, // 3 reset requests per hour
  passwordResetComplete: { points: 5, duration: 900 }, // 5 reset attempts per 15 min (brute force protection)
  
  // API endpoints - moderate limits
  generate: { points: 10, duration: 60 },     // 10 AI generations per minute
  schedule: { points: 20, duration: 60 },     // 20 schedule operations per minute
  upload: { points: 20, duration: 60 },       // 20 uploads per minute
  
  // General API - generous limit
  api: { points: 100, duration: 60 },         // 100 requests per minute
};

// In-memory rate limiters (use Redis in production for distributed systems)
const rateLimiters: Record<string, RateLimiterMemory> = {};

function getRateLimiter(name: string, points: number, duration: number): RateLimiterMemory {
  const key = `${name}_${points}_${duration}`;
  if (!rateLimiters[key]) {
    rateLimiters[key] = new RateLimiterMemory({
      keyPrefix: `hookedin_${name}`,
      points,
      duration,
    });
  }
  return rateLimiters[key];
}

// Get client IP from request
function getClientIP(request: NextRequest): string {
  // Check for forwarded IP (behind proxy)
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  
  // Check for real IP
  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }
  
  // Fallback to a default (in production, use proper IP detection)
  return 'unknown';
}

// Rate limit check result
interface RateLimitResult {
  allowed: boolean;
  limiterRes?: RateLimiterRes;
  retryAfter?: number;
}

// Check rate limit
export async function checkRateLimit(
  request: NextRequest,
  limitName: keyof typeof RATE_LIMITS
): Promise<RateLimitResult> {
  const config = RATE_LIMITS[limitName];
  const limiter = getRateLimiter(limitName, config.points, config.duration);
  const clientIP = getClientIP(request);
  const key = `${clientIP}_${limitName}`;
  
  try {
    const limiterRes = await limiter.consume(key);
    return { allowed: true, limiterRes };
  } catch (rejRes) {
    if (rejRes instanceof RateLimiterRes) {
      const retryAfter = Math.ceil(rejRes.msBeforeNext / 1000);
      return { allowed: false, limiterRes: rejRes, retryAfter };
    }
    throw rejRes;
  }
}

// Create rate limit response
export function createRateLimitResponse(retryAfter: number): NextResponse {
  return NextResponse.json(
    {
      error: 'Too many requests',
      retryAfter,
      message: `Please try again in ${Math.ceil(retryAfter / 60)} minutes`,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfter),
        'X-RateLimit-Limit': String(RATE_LIMITS.api.points),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(Math.ceil(Date.now() / 1000) + retryAfter),
      },
    }
  );
}

// Middleware helper for rate limiting
export async function rateLimitMiddleware(
  request: NextRequest,
  limitName: keyof typeof RATE_LIMITS
): Promise<NextResponse | null> {
  const result = await checkRateLimit(request, limitName);
  
  if (!result.allowed && result.retryAfter) {
    return createRateLimitResponse(result.retryAfter);
  }
  
  return null;
}

// Higher-order function for API route rate limiting
export function withRateLimit(
  handler: (request: NextRequest) => Promise<NextResponse>,
  limitName: keyof typeof RATE_LIMITS
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const rateLimitResponse = await rateLimitMiddleware(request, limitName);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }
    return handler(request);
  };
}

