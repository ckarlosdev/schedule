import { Navigate } from 'react-router'

/**
 * Any path other than `/` (and the dev-only playground): redirects to the schedule with a replace,
 * so Back does not return to the unknown path.
 */
export function NotFoundPage() {
  return <Navigate to="/" replace />
}
