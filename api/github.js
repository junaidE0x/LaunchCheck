// Vercel wrapper for the shared GitHub repo fetch handler.
import handler from '../netlify/functions/github.js'

export function POST(request) {
  return handler(request)
}
