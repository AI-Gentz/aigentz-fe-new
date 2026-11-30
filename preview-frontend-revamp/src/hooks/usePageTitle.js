import { useEffect } from 'react'

const DEFAULT_TITLE = 'AIGENTZ — Know Exactly What to Do Next'

/** Sets the browser-tab title, e.g. "Recommendations · AIGENTZ". */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · AIGENTZ` : DEFAULT_TITLE
  }, [title])
}
