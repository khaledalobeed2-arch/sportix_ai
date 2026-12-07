import type { ReactNode } from "react";

type SectionHeaderProps = {
  eyebrow?: string;
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
};

export default function SectionHeader({ eyebrow, title, icon, action }: SectionHeaderProps) {
  return (
    <div className="section-heading">
      <div className="section-heading-main">
        {icon && <span className="section-heading-icon" aria-hidden="true">{icon}</span>}
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2>{title}</h2>
        </div>
      </div>
      {action && <div className="section-heading-action">{action}</div>}
    </div>
  );
}
