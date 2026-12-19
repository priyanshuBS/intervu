"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { emailCodeErrorMessage } from "@/lib/sign-in-errors";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;
const OFFLINE = "Could not reach the server. Check your connection and try again.";
const fieldStyle = "h-13 rounded-xl border-2 bg-card px-4 text-base md:text-base";

export function EmailSignInForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function sendCode() {
    setPending(true);
    setError(null);
    try {
      const { error: failure } = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "sign-in",
      });
      if (failure) {
        setError(emailCodeErrorMessage(failure));
      } else {
        setCode("");
        setStep("code");
        setWait(RESEND_SECONDS);
      }
    } catch {
      setError(OFFLINE);
    }
    setPending(false);
  }

  async function verify(otp: string) {
    setPending(true);
    setError(null);
    try {
      const { error: failure } = await authClient.signIn.emailOtp({
        email: email.trim(),
        otp,
      });
      if (!failure) {
        // Stay in the pending state while the dashboard loads.
        router.replace("/dashboard");
        router.refresh();
        return;
      }
      setError(emailCodeErrorMessage(failure));
      setCode("");
    } catch {
      setError(OFFLINE);
    }
    setPending(false);
  }

  function onCodeChange(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH && !pending) void verify(digits);
  }

  const errorText = (
    <p
      id="email-form-error"
      role="alert"
      className="text-sm font-medium text-destructive empty:hidden"
    >
      {error}
    </p>
  );
  const spinner = pending && <LoaderCircleIcon className="animate-spin" aria-hidden />;

  if (step === "email") {
    return (
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void sendCode();
        }}
      >
        <Label htmlFor="email" className="text-base font-bold">
          Email
        </Label>
        <Input
          id="email"
          type="email"
          name="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-describedby="email-form-error"
          className={fieldStyle}
        />
        {errorText}
        <Button type="submit" size="xl" disabled={pending} className="w-full">
          {spinner}
          {pending ? "Sending…" : "Email me a code"}
        </Button>
      </form>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void verify(code);
      }}
    >
      <Label htmlFor="code" className="text-base font-bold">
        6-digit code
      </Label>
      <p className="text-muted-foreground">
        Sent to{" "}
        <span className="font-semibold break-all text-foreground">{email.trim()}</span>.
        Check your spam folder too.
      </p>
      <Input
        id="code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        required
        value={code}
        onChange={(event) => onCodeChange(event.target.value)}
        aria-describedby="email-form-error"
        className={`${fieldStyle} h-16 text-center text-3xl font-bold tracking-[0.4em] tabular-nums md:text-3xl`}
      />
      {errorText}
      <Button
        type="submit"
        size="xl"
        disabled={pending || code.length !== CODE_LENGTH}
        className="w-full"
      >
        {spinner}
        {pending ? "Checking…" : "Sign in"}
      </Button>
      <div className="flex flex-wrap justify-between gap-2">
        <Button
          type="button"
          variant="link"
          className="px-0"
          disabled={pending || wait > 0}
          onClick={sendCode}
        >
          {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
        </Button>
        <Button
          type="button"
          variant="link"
          className="px-0"
          disabled={pending}
          onClick={() => {
            setStep("email");
            setError(null);
          }}
        >
          Use another email
        </Button>
      </div>
    </form>
  );
}
