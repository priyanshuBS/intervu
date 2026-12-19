import type { Correction } from "@/lib/interview";

export type ChatTurn = {
  id: string;
  message: string;
  reply: string | null;
  correction: Correction | null;
};

const bubble =
  "w-fit max-w-[88%] rounded-2xl px-5 py-3.5 break-words whitespace-pre-wrap";

export function CoachBubble({ children }: { children: React.ReactNode }) {
  return (
    <p className={`${bubble} rounded-bl-none bg-blue text-white`}>
      <span className="sr-only">Intervu: </span>
      {children}
    </p>
  );
}

export function UserBubble({ children }: { children: React.ReactNode }) {
  return (
    <p className={`${bubble} ml-auto rounded-br-none bg-muted`}>
      <span className="sr-only">You: </span>
      {children}
    </p>
  );
}

function CorrectionNote({ original, corrected, reason }: Correction) {
  return (
    <p className="ml-auto w-fit max-w-[88%] rounded-2xl border-2 border-dashed border-foreground px-5 py-3 break-words">
      <span className="sr-only">Correction: </span>
      <del className="decoration-2">{original}</del>{" "}
      <ins className="rounded-md bg-sun box-decoration-clone px-1.5 font-bold text-ink no-underline">
        {corrected}
      </ins>
      {reason && <span className="mt-1.5 block">{reason}</span>}
    </p>
  );
}

export function ConversationChat({
  turns,
  showCorrections,
}: {
  turns: ChatTurn[];
  showCorrections: boolean;
}) {
  return (
    <div role="log" aria-label="Conversation" className="space-y-4 text-lg">
      {turns.map(({ id, message, reply, correction }) => (
        <div key={id} className="space-y-4">
          <CoachBubble>{message}</CoachBubble>
          {reply !== null && <UserBubble>{reply}</UserBubble>}
          {showCorrections && correction && <CorrectionNote {...correction} />}
        </div>
      ))}
    </div>
  );
}
