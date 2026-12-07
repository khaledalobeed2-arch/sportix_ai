import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

type BottomNavigationItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
};

type BottomNavigationProps = {
  ariaLabel: string;
  className: string;
  items: BottomNavigationItem[];
  more?: {
    label: string;
    icon: LucideIcon;
    active: boolean;
    expanded: boolean;
    onClick: () => void;
  };
};

export default function BottomNavigation({ ariaLabel, className, items, more }: BottomNavigationProps) {
  return (
    <nav className={className} aria-label={ariaLabel}>
      {items.map(({ href, label, icon: Icon, active }) => (
        <Link key={href} to={href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
          <Icon size={18} aria-hidden="true" />
          <span>{label}</span>
        </Link>
      ))}
      {more && (
        <button type="button" className={more.active ? "active" : ""} aria-expanded={more.expanded} onClick={more.onClick}>
          <more.icon size={19} aria-hidden="true" />
          <span>{more.label}</span>
        </button>
      )}
    </nav>
  );
}
