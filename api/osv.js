// Vercel wrapper for the shared OSV dependency check handler.
import handler from '../netlify/functions/osv.js'

export function POST(request) {
  return handler(request)
}
