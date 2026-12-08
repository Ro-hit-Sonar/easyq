import { notImplemented } from "@/lib/server/http"

// Any /api/v1 path without its own handler: 501 for contract endpoints not built yet, 404 otherwise.
export { notImplemented as GET, notImplemented as POST, notImplemented as PATCH, notImplemented as DELETE }
