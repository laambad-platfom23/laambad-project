/** Hero backdrop: light = soft grid + warm brand wash; dark = layered grid on navy */
function HeroBackdropLight() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-100 dark:hidden" aria-hidden>
      <svg
        className="absolute inset-0 h-full min-h-[100%] w-full"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 1600 900"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="hero-grid-light" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M48 0H0V48" fill="none" stroke="#0B1F3A" strokeOpacity="0.055" strokeWidth="1" />
          </pattern>
          <pattern id="hero-fine-light" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M16 0H0V16" fill="none" stroke="#0B1F3A" strokeOpacity="0.03" strokeWidth="0.4" />
          </pattern>
        </defs>
        {/* solid wash (no gradients on the site) */}
        <rect width="1600" height="900" fill="#F5F8FC" fillOpacity="0.6" />
        <rect width="1600" height="900" fill="url(#hero-grid-light)" />
        <rect width="1600" height="900" fill="url(#hero-fine-light)" />
      </svg>
    </div>
  );
}

function HeroBackdropDark() {
  return (
    <div className="pointer-events-none absolute inset-0 hidden overflow-hidden dark:block" aria-hidden>
      <svg
        className="absolute inset-0 h-full min-h-[100%] w-full"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 1600 900"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="1600" height="900" fill="#0B1F3A" />
        <defs>
          <pattern id="hero-grid" width="56" height="56" patternUnits="userSpaceOnUse">
            <path d="M56 0H0V56" fill="none" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1" />
          </pattern>
          <pattern id="hero-fine" width="14" height="14" patternUnits="userSpaceOnUse">
            <path d="M14 0H0V14" fill="none" stroke="#ffffff" strokeOpacity="0.05" strokeWidth="0.45" />
          </pattern>
          <pattern id="hero-diag" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M0 40 L40 0" fill="none" stroke="#E84A27" strokeOpacity="0.04" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="1600" height="900" fill="url(#hero-grid)" />
        <rect width="1600" height="900" fill="url(#hero-fine)" />
        <rect width="1600" height="900" fill="url(#hero-diag)" opacity="0.85" />
      </svg>
      <div className="absolute -left-28 top-12 h-64 w-64 rounded-full bg-brand-orange/9 hidden" />
      <div className="absolute -right-24 bottom-8 h-72 w-72 rounded-full bg-brand-orange/8 hidden" />
      <div className="absolute bottom-0 left-1/3 h-px w-1/3 bg-brand-orange/15" />
    </div>
  );
}

export function HeroEconomicBackdrop() {
  return (
    <>
      <HeroBackdropLight />
      <HeroBackdropDark />
    </>
  );
}
