import type { LucideIcon } from "lucide-react";

type StatCardProps = {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: "blue" | "gold" | "red";
  detail?: string;
  className?: string;
};

export default function StatCard({ label, value, icon: Icon, tone = "blue", detail, className = "" }: StatCardProps) {
  return (
    <article className={`stat-card glass ${className}`.trim()}>
      <div className={`stat-icon ${tone}`}><Icon size={20} aria-hidden="true" /></div>
      <div className="stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        {detail && <small>{detail}</small>}
      </div>
    </article>
  );
}
