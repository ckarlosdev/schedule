import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { useState, type ReactNode } from 'react'
import { CATALOG_MAX_AGE } from './queries'
import { createCatalogPersister, createQueryClient, shouldDehydrateQuery } from './queryClient'

interface QueryProviderProps {
  children: ReactNode
}

/**
 * Provides the app's QueryClient and restores the persisted catalogs from localStorage before
 * queries run. Only catalog queries are saved back (see `shouldDehydrateQuery`).
 */
export function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(createQueryClient)
  const [persister] = useState(createCatalogPersister)

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: CATALOG_MAX_AGE,
        dehydrateOptions: { shouldDehydrateQuery },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  )
}
