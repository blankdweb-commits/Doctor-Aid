import { useEffect, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Clock, LogOut, ShieldAlert } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { AccessRequestDoc } from '../services/accessService';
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
  const [showResubmitModal, setShowResubmitModal] = useState(false);

  useEffect(() => {
    const docPath = `accessRequests/${user.uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'accessRequests', user.uid),
      (snap) => {
        if (snap.exists()) {
          setRequestDoc(snap.data() as AccessRequestDoc);
        } else {
          setRequestDoc(null);
        }
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, docPath);
      },
    );
    return unsubscribe;
  }, [user.uid]);

  const handleSignOut = async () => {
    await signOut(auth);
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

  if (!requestDoc || showResubmitModal) {
    return (
      <main className="min-h-dvh w-full bg-red-50/40 flex items-center justify-center p-6">
        <VerificationGateModal
          initialUser={{ uid: user.uid, email: user.email || '' }}
          onClose={() => setShowResubmitModal(false)}
          onSubmitted={() => setShowResubmitModal(false)}
        />
      </main>
    );
  }

  if (requestDoc.status === 'approved') {
    return (
      <BasicsCommunitiesQuiz
        uid={user.uid}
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
