import { useEffect, useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

/**
 * PWA share target. Stores the shared payload so it survives sign-in and
 * onboarding redirects, then sends the user to the landing gate which routes
 * to the import preview once a profile exists.
 */
export default function SharePage() {
  const [params] = useSearchParams();
  const combined = useMemo(() => {
    const text = params.get('text') ?? '';
    const title = params.get('title') ?? '';
    const url = params.get('url') ?? '';
    return [title, text, url].filter((part) => part.trim() !== '').join('\n');
  }, [params]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (combined.trim()) {
      window.sessionStorage.setItem('mm-shared-text', combined);
    }
    setReady(true);
  }, [combined]);

  if (!ready) return null;
  return <Navigate to="/" replace />;
}
