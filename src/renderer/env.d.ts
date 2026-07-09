/// <reference types="vite/client" />
import type { AuthfreeApi } from '@shared/types'

declare global {
  interface Window {
    authfree: AuthfreeApi
  }
}

export {}
