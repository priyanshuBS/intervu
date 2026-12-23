import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";

export const metadata: Metadata = { title: "Privacy policy" };

const sections = [
  {
    title: "What we collect",
    paragraphs: [
      "When you sign in: your email address and, if you use Google, your name and profile picture. We never see your Google password and do not store Google access tokens.",
      "From you: the text of resumes and job descriptions you add, your interview answers and conversations, and the scores and feedback created from them.",
      "From your browser: the IP address and browser type of each sign-in, and how often you use the practice features, so we can secure accounts and apply daily limits.",
    ],
  },
  {
    title: "What we do not keep",
    paragraphs: [
      "We do not keep the original resume file after its text has been read, or your voice recordings after they have been turned into text or scored.",
      "In an interview your camera is shown only on your own screen, so that it feels like a video call. The picture is never recorded, sent or stored, and you can turn the camera off at any time.",
    ],
  },
  {
    title: "How your data is used",
    paragraphs: [
      "Only to run your practice sessions and show you feedback and progress. We do not sell it, show adverts or send it to employers.",
    ],
  },
  {
    title: "Services that process it",
    paragraphs: [
      "Google handles sign-in if you choose it, and Resend delivers the codes and reports we email you. Neon hosts the database and Vercel hosts the website. Groq receives resume text, job descriptions, answers and recordings in order to transcribe them and write questions and feedback.",
      "We keep the job title and list of skills read from a job description for reuse, so that resume scores stay the same. That list is not linked to you and stays after you delete your data.",
      "If you use pronunciation practice, Microsoft Azure receives that recording and the text you read, and returns the scores.",
    ],
  },
  {
    title: "Cookies",
    paragraphs: [
      "We use cookies only to sign you in and keep you signed in. Your light or dark mode choice is saved in your browser. There are no advertising or tracking cookies.",
    ],
  },
  {
    title: "Keeping and deleting data",
    paragraphs: [
      "Your data stays in your account until you delete it. You can delete a single session, or your account together with everything in it.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="20 December 2026" sections={sections} />
  );
}
