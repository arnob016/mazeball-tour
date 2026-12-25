"use client";

// Who is playing: a guest, or a Google account whose scores are kept.
import { signOut } from "next-auth/react";
import { useEffect } from "react";

import { api } from "~/trpc/react";

export const CHANNEL = "mazeball-account";

export function useAccount() {
  const utils = api.useUtils();
  const me = api.score.me.useQuery(undefined, { refetchOnWindowFocus: true });
  useEffect(() => {
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => void utils.score.me.invalidate();
    return () => channel.close();
  }, [utils]);
  return {
    signedIn: !!me.data?.signedIn,
    /** Known to be a guest. False while still asking, so nothing flashes. */
    guest: me.data?.signedIn === false,
    ready: !!me.data?.ready,
    signOut: async () => {
      await signOut({ redirect: false });
      await utils.score.me.invalidate();
    },
  };
}

const openSignIn = () => {
  const popup = window.open("/signin", "mazeball-signin", "popup,width=480,height=640");
  if (!popup) window.location.assign("/signin"); // popups blocked
};

/** The warning a guest sees, or a quiet line once signed in. */
export function Account({ className = "" }: { className?: string }) {
  const account = useAccount();
  if (account.signedIn) {
    return (
      <p className={`text-sm ${className}`}>
        Signed in with Google.{" "}
        <button type="button" className="font-bold underline" onClick={() => void account.signOut()}>Sign out</button>
      </p>
    );
  }
  if (!account.guest) return null;
  return (
    <div className={`space-y-2 text-sm ${className}`}>
      <p>
        <strong className="text-alarm">Playing as a guest.</strong> Your scores are not saved to the leaderboards without Google sign-in.
      </p>
      {account.ready ? (
        <button type="button" className="btn text-sm" onClick={openSignIn}>Sign in with Google</button>
      ) : (
        <p className="opacity-70">Sign-in is not set up yet.</p>
      )}
    </div>
  );
}
