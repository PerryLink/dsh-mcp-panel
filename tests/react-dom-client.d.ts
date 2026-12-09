/**
 * Minimal `react-dom/client` face for the jsdom component tests. The repo
 * deliberately tracks `@types/react` only; pulling `@types/react-dom` in for
 * two test files would add a dependency just for these declarations.
 */
declare module 'react-dom/client' {
  import type { ReactNode } from 'react'

  /** Root returned by `createRoot`; the tests only render and unmount. */
  export interface Root {
    render(children: ReactNode): void
    unmount(): void
  }

  export function createRoot(container: Element | DocumentFragment): Root
}
