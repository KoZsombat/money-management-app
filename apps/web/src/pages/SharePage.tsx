import { Navigate, useSearchParams } from 'react-router-dom';

export default function SharePage() {
  const [params] = useSearchParams();
  const text = params.get('text') ?? '';
  const title = params.get('title') ?? '';
  const url = params.get('url') ?? '';
  const combined = [title, text, url].filter((part) => part.trim() !== '').join('\n');
  const target = combined
    ? `/import?tab=message&text=${encodeURIComponent(combined)}`
    : '/import?tab=message';
  return <Navigate to={target} replace />;
}
