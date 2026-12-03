import { setupServer } from 'msw/node'
import { handlers } from './handlers'

/** Node MSW server wired with the provisional auth handlers. */
export const server = setupServer(...handlers)
