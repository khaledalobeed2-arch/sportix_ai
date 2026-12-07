import type { ReactNode } from "react";

type FeedbackStateProps = {
  children: ReactNode;
  kind?: "loading" | "empty" | "error";
  className?: string;
};

export default function FeedbackState({ children, kind = "empty", className = "" }: FeedbackStateProps) {
  return (
    <div className={`feedback-state feedback-${kind} ${className}`.trim()} role={kind === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}
