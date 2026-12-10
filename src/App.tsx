/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, isUserEmailVerified, supabase } from './supabase';
import { AccessStatusView } from './components/AccessStatusView';
import { AdminDashboard } from './components/AdminDashboard';
import { VerificationGateModal } from './components/VerificationGateModal';
import {
  BOOK_PAGES,
  COLOR_DURATION_MS,
  canOpenSignIn,
  getNextBookColor,
  isAdminEmail,
  type BookPageColor,
} from './utils/bookGate';

export default function App() {
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [user, setUser] = useState<User | null>(null);

  const [pageColor, setPageColor] = useState<BookPageColor>('neutral');
  const [isCycling, setIsCycling] = useState(false);
  const [flipTick, setFlipTick] = useState(0);
  const [showSignInModal, setShowSignInModal] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAuthReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isCycling || showSignInModal) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPageColor((prev) => getNextBookColor(prev));
      setFlipTick((t) => t + 1);
    }, COLOR_DURATION_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isCycling, pageColor, showSignInModal]);

  const resetToBook = () => {
    setIsCycling(false);
    setPageColor('neutral');
    setShowSignInModal(false);
  };

  const handleBookClick = () => {
    // Until the page shows red, clicking does nothing beyond starting the page-flip cycle.
    if (canOpenSignIn(pageColor)) {
      setShowSignInModal(true);
      return;
    }

    if (!isCycling) {
      setPageColor(getNextBookColor('neutral'));
      setFlipTick((t) => t + 1);
      setIsCycling(true);
    }
  };

  if (authReady && user) {
    if (isAdminEmail(user.email, isUserEmailVerified(user))) {
      return <AdminDashboard adminUser={user} onResetToBook={resetToBook} />;
    }
    return <AccessStatusView user={user} onResetToBook={resetToBook} />;
  }

  const currentSpec = BOOK_PAGES[pageColor];

  return (
    <main
      data-page-state={pageColor}
      className="min-h-dvh w-full bg-white flex items-center justify-center overflow-hidden select-none"
    >
      <button
        type="button"
        onClick={handleBookClick}
        aria-label={currentSpec.label}
        data-testid="book-emoji"
        className="w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center rounded-full focus:outline-none cursor-pointer"
      >
        <span className="inline-block animate-book-float">
          <span
            key={flipTick}
            className={`text-[clamp(6rem,22vw,14rem)] leading-none inline-block ${
              flipTick > 0 ? 'animate-book-flip' : ''
            }`}
          >
            {currentSpec.emoji}
          </span>
        </span>
      </button>

      {showSignInModal && canOpenSignIn(pageColor) && (
        <VerificationGateModal
          onClose={() => setShowSignInModal(false)}
          onSubmitted={() => setShowSignInModal(false)}
        />
      )}
    </main>
  );
}
