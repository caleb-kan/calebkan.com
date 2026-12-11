import { useEffect, useState } from "react";

const EMAIL = "calebkan1106@gmail.com";
const [mailbox, domain] = EMAIL.split("@");
const FEEDBACK_DURATION_MS = 2000;

export function ContactLine() {
  const [status, setStatus] = useState<
    "idle" | "copying" | "copied" | "failed"
  >("idle");

  useEffect(() => {
    if (status === "idle" || status === "copying") return;
    const timeout = setTimeout(() => setStatus("idle"), FEEDBACK_DURATION_MS);
    return () => clearTimeout(timeout);
  }, [status]);

  async function copyEmail() {
    if (status === "copying") return;
    setStatus("copying");
    try {
      await navigator.clipboard.writeText(EMAIL);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <p className="contact-line">
      <a href={`mailto:${EMAIL}`} aria-label={`Email ${EMAIL}`}>
        <span>
          {mailbox}
          <wbr />@{domain}
        </span>
      </a>
      <button
        className="copy-email"
        type="button"
        aria-label="Copy email address"
        title="Copy email address"
        onClick={copyEmail}
      >
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {status === "copied" ? (
            <path d="m5 12 4.5 4.5L19 7" />
          ) : (
            <>
              <rect x="8" y="8" width="13" height="13" rx="3" />
              <path d="M16 6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3" />
            </>
          )}
        </svg>
      </button>
      <span className="copy-feedback" role="status">
        {status === "copied" && "Copied"}
        {status === "failed" && "Copy failed"}
      </span>
    </p>
  );
}
