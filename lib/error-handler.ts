/**
 * Error Handler Utility
 * 
 * SECURITY: Sanitizes error messages in production to prevent
 * information disclosure through stack traces and detailed errors
 */

import { NextResponse } from 'next/server';

/**
 * Sanitize error message for production
 * Removes stack traces and sensitive details
 */
export function sanitizeError(error: unknown): string {
  if (process.env.NODE_ENV === 'production') {
    // In production, return generic message
    return 'An error occurred';
  }
  
  // In development, return detailed error for debugging
  if (error instanceof Error) {
    return error.message;
  }
  
  return String(error);
}

/**
 * Create error response with sanitized message
 */
export function createErrorResponse(
  error: unknown,
  status: number = 500,
  fallbackMessage: string = 'Internal server error'
): NextResponse {
  const isProduction = process.env.NODE_ENV === 'production';
  
  if (isProduction) {
    // Production: Generic error message
    return NextResponse.json(
      { error: fallbackMessage },
      { status }
    );
  }
  
  // Development: Detailed error for debugging
  const errorDetails: any = { error: fallbackMessage };
  
  if (error instanceof Error) {
    errorDetails.message = error.message;
    errorDetails.stack = error.stack?.split('\n').slice(0, 5); // Limit stack trace
    errorDetails.name = error.name;
  } else {
    errorDetails.details = String(error);
  }
  
  return NextResponse.json(errorDetails, { status });
}

/**
 * Log error securely
 * Logs full details to server but sanitizes client response
 */
export function logError(
  context: string,
  error: unknown,
  metadata?: Record<string, any>
): void {
  const timestamp = new Date().toISOString();
  
  if (error instanceof Error) {
    console.error(`[${timestamp}] ${context}:`, {
      message: error.message,
      stack: error.stack,
      name: error.name,
      ...metadata,
    });
  } else {
    console.error(`[${timestamp}] ${context}:`, error, metadata);
  }
}

/**
 * Wrap async route handler with error sanitization
 */
export function withErrorHandler<T extends any[]>(
  handler: (...args: T) => Promise<NextResponse>
) {
  return async (...args: T): Promise<NextResponse> => {
    try {
      return await handler(...args);
    } catch (error) {
      logError('Unhandled route error', error);
      return createErrorResponse(error);
    }
  };
}
