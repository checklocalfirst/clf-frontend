"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api";
import { readSurveyToken, viewSurvey, type SurveyView } from "@/lib/pilotSurvey/api";
import SurveyForm from "./SurveyForm";

// The hash is only known in the browser; on the server (and the first render) it is null.
const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const getHash = () => window.location.hash;
const getServerHash = () => null;

const TESSA = "checklocalfirst@gmail.com";

/** Finds out whose survey the link is for, then shows it. */
export default function PilotSurvey() {
  const hash = useSyncExternalStore<string | null>(subscribe, getHash, getServerHash);
  const token = hash === null ? null : readSurveyToken(hash);
  const [result, setResult] = useState<{ token: string; view?: SurveyView; error?: string } | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    viewSurvey(token)
      .then((view) => !cancelled && setResult({ token, view }))
      .catch((err: unknown) => {
        const error = err instanceof ApiError ? err.message : "Something went wrong. Please refresh the page to try again.";
        if (!cancelled) setResult({ token, error });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (hash !== null && !token) {
    return <Notice title="This page needs your link" text="Please open the link in your email again." />;
  }
  if (!token || result?.token !== token) return <p role="status">Loading…</p>;
  if (!result.view) return <Notice title="We couldn't open your survey" text={result.error ?? ""} />;
  return <SurveyForm key={token} token={token} view={result.view} email={TESSA} />;
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="card done" role="alert">
      <h1>{title}</h1>
      <p>{text}</p>
      <p>
        Still stuck? Email me at <a href={`mailto:${TESSA}`}>{TESSA}</a>.
      </p>
    </div>
  );
}
