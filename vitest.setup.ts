// Shared Vitest setup: DOM matchers (toBeInTheDocument, toHaveAttribute, …) and
// React Testing Library cleanup after every test. Component test files still opt into
// a DOM with `// @vitest-environment jsdom`; pure unit tests keep the fast `node` env.
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
})
