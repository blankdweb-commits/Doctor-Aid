import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Clock, LogOut, ShieldAlert } from 'lucide-react';
import { getSupabaseClient } from '../supabase';
import {
  getAccessRequest,
  mapAccessRequestRow,
  submitAccessRequest,
  uploadMedia,
  type AccessRequestDoc,
  type AccessRequestRow,
} from '../services/accessService';
import {
  clearPendingVerification,
  loadPendingVerification,
} from '../utils/pendingVerificationStore';
import { AuthMedia } from './AuthMedia';
import { BasicsCommunitiesQuiz } from './BasicsCommunitiesQuiz';
import { VerificationGateModal } from './VerificationGateModal';

interface AccessStatusViewProps {
  user: User;
  onResetToBook: () => void;
}

export function AccessStatusView({ user, onResetToBook }: AccessStatusViewProps) {
  const [requestDoc, setRequestDoc] = useState<AccessRequestDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showResubmitModal, setShowResubmitModal] = useState(false);

  const syncAccessRequest = useCallback(async () => {
    setLoadError(null);
    try {
      const existing = await getAccessRequest(user.id);
      if (existing) {
        await clearPendingVerification().catch(() => {});
        setRequestDoc(existing);
        setLoading(false);
        return;
      }

      const draft = await loadPendingVerification().catch(() => null);
      if (draft && user.email) {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.access_token) {
          const [photoUrl, recordingUrl] = await Promise.all([
            uploadMedia(session.access_token, 'photo', draft.photoBlob),
            uploadMedia(session.access_token, 'recording', draft.recordingBlob),
          ]);

          await submitAccessRequest({
            uid: user.id,
            email: user.email,
            name: draft.name,
            info: draft.info,
            photoUrl,
            recordingUrl,
          });
          await clearPendingVerification().catch(() => {});
          const created = await getAccessRequest(user.id);
          setRequestDoc(created);
          setLoading(false);
          return;
        }
      }

      setRequestDoc(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load access request.');
    } finally {
      setLoading(false);
    }
  }, [user.email, user.id]);

  useEffect(() => {
    void syncAccessRequest();

    const supabase = getSupabaseClient();
    const channel = supabase
      .channel(`access_request_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'access_requests',
          filter: `uid=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            setRequestDoc(null);
            return;
          }
          const nextRow = payload.new as AccessRequestRow | undefined;
          if (nextRow?.uid) {
            setRequestDoc(mapAccessRequestRow(nextRow));
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [syncAccessRequest, user.id]);

  const handleSignOut = async () => {
    await getSupabaseClient().auth.signOut();
    onResetToBook();
  };

  if (loading) {
    return (
      <main className="min-h-dvh w-full bg-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="text-5xl animate-pulse" aria-hidden="true">📕</div>
          <p className="text-sm text-neutral-600">Checking admin permission status...</p>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="min-h-dvh w-full bg-neutral-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 space-y-4 text-center">
          <p className="text-sm font-medium text-red-700">{loadError}</p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void syncAccessRequest();
              }}
              className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800 cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 rounded-xl border border-neutral-300 text-neutral-700 text-sm font-medium hover:bg-neutral-50 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!requestDoc || showResubmitModal) {
    return (
      <main className="min-h-dvh w-full bg-red-50/40 flex items-center justify-center p-6">
        <VerificationGateModal
          initialUser={{ uid: user.id, email: user.email || '' }}
          onClose={() => setShowResubmitModal(false)}
          onSubmitted={() => {
            setShowResubmitModal(false);
            void syncAccessRequest();
          }}
        />
      </main>
    );
  }

  if (requestDoc.status === 'approved') {
    return (
      <BasicsCommunitiesQuiz
        uid={user.id}
        userName={requestDoc.name}
        userEmail={requestDoc.email}
        onSignOut={handleSignOut}
      />
    );
  }

  const isRejected = requestDoc.status === 'rejected';

  return (
    <main className="min-h-dvh w-full bg-neutral-50 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-neutral-200 rounded-2xl shadow-sm p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl" aria-hidden="true">📕</span>
            <div>
              <h1 className="text-lg font-semibold text-neutral-900">
                {isRejected ? 'Access Not Approved' : 'Waiting Room — Pending Admin Approval'}
              </h1>
              <p className="text-xs text-neutral-600">
                {isRejected
                  ? 'The administrator declined this request. You may resubmit updated verification.'
                  : 'You are in the waiting room. Once the admin approves your request, you will be taken straight to the Basics & Communities quiz.'}
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
              isRejected
                ? 'bg-red-100 text-red-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {isRejected ? (
              <ShieldAlert className="w-3.5 h-3.5" />
            ) : (
              <Clock className="w-3.5 h-3.5" />
            )}
            {isRejected ? 'Rejected' : 'Pending'}
          </span>
        </div>

        <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-2 text-sm">
          <div>
            <span className="text-xs font-medium text-neutral-500 block">Name</span>
            <span
              data-testid="masked-waiting-name"
              className="text-neutral-500 font-medium tracking-widest select-none"
            >
              •••••• (visible to admin only)
            </span>
          </div>
          <div>
            <span className="text-xs font-medium text-neutral-500 block">Info</span>
            <p className="text-neutral-700 text-xs whitespace-pre-wrap">{requestDoc.info}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-neutral-600">Submitted Picture</p>
            <AuthMedia
              kind="photo"
              url={requestDoc.photoUrl}
              alt="Submitted verification photo"
              className="w-full h-36 object-cover rounded-xl border border-neutral-200"
            />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-neutral-600">Submitted Recording</p>
            <AuthMedia
              kind="recording"
              url={requestDoc.recordingUrl}
              alt="Submitted verification recording"
              className="w-full h-36 object-cover rounded-xl border border-neutral-200 bg-black"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          {isRejected ? (
            <button
              type="button"
              onClick={() => setShowResubmitModal(true)}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors cursor-pointer"
            >
              Resubmit Verification
            </button>
          ) : (
            <span className="text-xs text-neutral-500">
              This page updates automatically once approved.
            </span>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 text-neutral-700 text-sm font-medium hover:bg-neutral-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    </main>
  );
}
