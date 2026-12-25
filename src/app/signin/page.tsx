"use client";

// Opened in its own window, so that a finished run is still there afterwards.
import { signIn } from "next-auth/react";
import { useEffect, useRef } from "react";

export default function SignIn() {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void signIn("google", { redirectTo: "/signin/done" });
  }, []);
  return <p className="p-6 font-bold">Taking you to Google…</p>;
}
