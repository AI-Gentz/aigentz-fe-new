/** The AIGENTZ logo. `wordmark` drops the tagline, which is unreadable at in-app sizes. */
export default function BrandLogo({ className = '', variant = 'full' }) {
  if (variant === 'wordmark')
    return <img src="/images/aigentz-wordmark.png" alt="AIGENTZ" width="622" height="106" className={className} />
  return (
    <img
      src="/images/aigentz-logo.png"
      alt="AIGENTZ — Know Exactly What to Do Next"
      width="622"
      height="144"
      className={className}
    />
  )
}
