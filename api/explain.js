// Vercel wrapper for the shared AI explanation handler.
import handler from '../netlify/functions/explain.js'

export function POST(request) {
  return handler(request)
}
