'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';

const DEFAULT_GA_ID = 'G-2MJTBYK1YN';
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1']);

function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith('.local');
}

/**
 * Loads Google Analytics (gtag.js) only in production on non-local hostnames
 * so local development and local production builds do not pollute analytics data.
 */
export default function GoogleAnalytics() {
  const [shouldTrack, setShouldTrack] = useState(false);
  const gaId = process.env.NEXT_PUBLIC_GA_ID ?? DEFAULT_GA_ID;

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !gaId) {
      return;
    }

    if (!isLocalHostname(window.location.hostname)) {
      setShouldTrack(true);
    }
  }, [gaId]);

  if (!shouldTrack || !gaId) {
    return null;
  }

  return (
    <>
      <Script
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <Script
        id="google-analytics"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());

            gtag('config', '${gaId}');
          `,
        }}
      />
    </>
  );
}
