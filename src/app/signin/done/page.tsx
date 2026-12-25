"use client";

import Link from "next/link";
import { useEffect } from "react";

import { CHANNEL } from "~/app/_components/Account";

export default function SignedIn() {
  useEffect(() => {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage("signed-in");
    channel.close();
    window.close(); // does nothing if this is not a popup
  }, []);
  return (
    <main className="space-y-4 p-6">
      <p className="font-bold">You are signed in.</p>
      <Link className="btn inline-block" href="/">Back to the game</Link>
    </main>
  );
}
