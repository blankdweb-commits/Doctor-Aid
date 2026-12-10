import { useEffect, useState } from 'react';
import { getSupabaseClient } from '../supabase';
import { fetchProtectedMediaObjectUrl } from '../services/accessService';

interface AuthMediaProps {
  kind: 'photo' | 'recording';
  url: string;
  alt: string;
  className?: string;
}

export function AuthMedia({ kind, url, alt, className = '' }: AuthMediaProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    async function load() {
      setError(null);
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token) {
          throw new Error('Not signed in');
        }
        const blobUrl = await fetchProtectedMediaObjectUrl(session.access_token, url);
        if (!active) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        createdUrl = blobUrl;
        setObjectUrl(blobUrl);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load media');
        }
      }
    }

    void load();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [url]);

  if (error) {
    return (
      <div className="flex items-center justify-center bg-neutral-100 text-neutral-500 text-xs rounded-xl p-4">
        {error}
      </div>
    );
  }

  if (!objectUrl) {
    return (
      <div className="flex items-center justify-center bg-neutral-100 text-neutral-400 text-xs rounded-xl p-4 animate-pulse">
        Loading {kind}...
      </div>
    );
  }

  if (kind === 'photo') {
    return <img src={objectUrl} alt={alt} className={className} />;
  }

  return <video src={objectUrl} controls playsInline className={className} />;
}
