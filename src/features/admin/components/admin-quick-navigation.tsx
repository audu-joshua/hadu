import Link from "next/link";

type AdminQuickNavigationProps = {
  activeItem: "overview" | "events" | "manage-events" | "organizers";
};

const navigationItems = [
  { href: "/admin", label: "Overview", key: "overview" },
  { href: "/admin/events", label: "Event reviews", key: "events" },
  { href: "/admin/manage-events", label: "Manage events", key: "manage-events" },
  { href: "/admin/organizers", label: "Organizers", key: "organizers" },
  { href: "/admin#activity", label: "Activity", key: null },
] as const;

export function AdminQuickNavigation({
  activeItem,
}: AdminQuickNavigationProps) {
  return (
    <header className="admin-quick-header">
      <div className="admin-quick-header-title">
        <span>Workspace</span>
        <strong>Platform admin</strong>
      </div>
      <nav aria-label="Quick admin navigation" className="admin-quick-nav">
        {navigationItems.map((item) => {
          const isActive = item.key !== null && activeItem === item.key;

          return (
            <Link
              aria-current={isActive ? "page" : undefined}
              className={`admin-quick-nav-link${isActive ? " is-active" : ""}`}
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
