import { FormEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  Activity, Bell, Bot, Building2, CalendarDays, ChevronDown, CircleDollarSign, ClipboardList, Globe2,
  HeartPulse, LayoutDashboard, Menu, Moon, Search, Settings, ShieldCheck,
  Sun, Trophy, UserRound, Users, WalletCards, X, BriefcaseBusiness, Boxes, ScanSearch, LogOut, MoreHorizontal,
} from "lucide-react";
import { api, clearAuthTokens, hasAccessToken, saveAuthTokens, validateSession } from "./api";
import FeedbackState from "./components/FeedbackState";
import LoadingSkeleton from "./components/LoadingSkeleton";
import BottomNavigation from "./components/BottomNavigation";

const Dashboard = lazy(() => import("./Dashboard"));
const PublicSite = lazy(() => import("./PublicSite"));
const SplashScreen = lazy(() => import("./SplashScreen"));
const CmsPage = lazy(() => import("./CmsPage"));

const navItems = [
  { label: "الرئيسية", icon: LayoutDashboard, path: "/app" },
  { label: "اللاعبون", icon: Users, path: "/app/players" },
  { label: "الإدارة الطبية", icon: HeartPulse, path: "/app/medical" },
  { label: "التدريب", icon: Activity, path: "/app/training" },
  { label: "المباريات", icon: Trophy, path: "/app/matches" },
  { label: "تقويم النادي", icon: CalendarDays, path: "/app/calendar" },
  { label: "العقود", icon: ClipboardList, path: "/app/contracts" },
  { label: "الإدارة المالية", icon: WalletCards, path: "/app/financial" },
  { label: "الموظفون", icon: BriefcaseBusiness, path: "/app/employees" },
  { label: "المنشآت والمعدات", icon: Boxes, path: "/app/facilities" },
  { label: "المخزون", icon: Boxes, path: "/app/equipment" },
  { label: "الصيانة", icon: Settings, path: "/app/maintenance" },
  { label: "اكتشاف المواهب", icon: ScanSearch, path: "/app/scouting" },
  { label: "الإشعارات", icon: Bell, path: "/app/notifications" },
  { label: "الفرق", icon: Users, path: "/app/teams" },
  { label: "المواسم", icon: Trophy, path: "/app/seasons" },
  { label: "الذكاء الاصطناعي", icon: Bot, path: "/app/ai" },
  { label: "تحليل الأداء", icon: Activity, path: "/app/performance" },
  { label: "مخاطر الإصابات", icon: HeartPulse, path: "/app/injury-risk" },
  { label: "التقارير", icon: CircleDollarSign, path: "/app/reports" },
  { label: "الإعدادات", icon: Settings, path: "/app/settings" },
  { label: "إدارة الموقع العام", icon: Globe2, path: "/app/cms" },
];

function safeSpreadsheetCell(value: unknown) {
  const text = String(value ?? "");
  return /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
}

function LoginPage({ initialError = "" }: { initialError?: string }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await api.post("/auth/login/", { username, password });
      saveAuthTokens(response.data, rememberMe);
      window.location.assign("/app");
    } catch (requestError: unknown) {
      setError(isAxiosError(requestError) && !requestError.response
        ? "تعذر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة."
        : "اسم المستخدم أو كلمة المرور غير صحيحة.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-orb orb-one" />
      <div className="login-orb orb-two" />
      <section className="login-card glass">
        <img className="login-logo" src="/club-logo.jpg" alt="شعار نادي سراقب الرياضي" />
        <div className="club-heading">
          <h1>نادي سراقب الرياضي</h1>
          <p>SARAQEB SPORTING CLUB</p>
        </div>
        <div className="product-name"><ShieldCheck size={18} /> SPORTIX AI</div>
        <form onSubmit={submit}>
          <label>اسم المستخدم أو البريد الإلكتروني</label>
          <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
          <label>كلمة المرور</label>
          <div className="password-field">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
            <button type="button" onClick={() => setShowPassword((value) => !value)}>
              {showPassword ? "إخفاء" : "إظهار"}
            </button>
          </div>
          <label className="remember-me">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            <span>تذكرني على هذا الجهاز</span>
          </label>
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button login-button" disabled={loading}>
            {loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
          </button>
        </form>
        <div className="login-footer">
          <span>استعادة كلمة المرور</span>
          <span>مساعدة الدعم</span>
        </div>
        <Link className="login-return-link" to="/">العودة إلى الموقع الرسمي</Link>
      </section>
    </main>
  );
}

function Shell() {
  const [theme, setTheme] = useState(() => localStorage.getItem("sportix_theme_v2") || "light");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isVerticalNav, setIsVerticalNav] = useState(() => window.matchMedia("(max-width: 820px)").matches);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const searchControlRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const { data: currentUser } = useQuery<{ username: string; first_name: string; last_name: string; role: string }>({
    queryKey: ["current-user"],
    queryFn: async () => (await api.get("/auth/me/")).data,
  });
  const canManageSite = ["super_admin", "club_owner", "club_manager", "content_editor"].includes(currentUser?.role ?? "");
  const canViewCalendar = ["super_admin", "club_owner", "club_manager", "head_coach", "assistant_coach", "fitness_coach"].includes(currentUser?.role ?? "");
  const isEditorOnly = currentUser?.role === "content_editor";
  const visibleNavItems = navItems.filter((item) => (
    (!isEditorOnly || item.path === "/app" || item.path === "/app/cms")
    && (item.path !== "/app/cms" || canManageSite)
    && (item.path !== "/app/calendar" || canViewCalendar)
  ));
  const isEditorRestrictedRoute = isEditorOnly && !["/app", "/app/cms"].includes(location.pathname);
  const searchResults = visibleNavItems.filter((item) => item.label.includes(searchTerm.trim())).slice(0, 7);
  const { data: notifications } = useQuery<{ results?: EntityRow[] }>({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/notifications/")).data,
  });
  const unreadCount = (notifications?.results ?? []).filter((item) => !item.is_read).length;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("sportix_theme_v2", theme);
  }, [theme]);

  useEffect(() => {
    setMoreOpen(false);
    setSearchOpen(false);
    setSearchTerm("");
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 820px)");
    const updateOrientation = (event: MediaQueryListEvent) => {
      setIsVerticalNav(event.matches);
      setMoreOpen(false);
      setMobileOpen(false);
    };
    mediaQuery.addEventListener("change", updateOrientation);
    return () => mediaQuery.removeEventListener("change", updateOrientation);
  }, []);

  useEffect(() => {
    function closeMoreMenu(event: MouseEvent) {
      if (event.target instanceof Node) {
        if (!moreMenuRef.current?.contains(event.target)) setMoreOpen(false);
        if (!searchControlRef.current?.contains(event.target)) setSearchOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMoreOpen(false);
        setSearchOpen(false);
        setMobileOpen(false);
      }
    }
    document.addEventListener("mousedown", closeMoreMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeMoreMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <div className={`app-shell ${isVerticalNav ? "has-mobile-nav" : ""}`}>
      <header className="topbar">
        <Link className="brand" to="/app">
          <img src="/club-logo.jpg" alt="شعار النادي" />
          <div>
            <strong>نادي سراقب الرياضي</strong>
            <span>SARAQEB SPORTING CLUB</span>
          </div>
        </Link>
        <div className="top-actions">
          <div className="search-control" ref={searchControlRef}>
            <button
              className="icon-button"
              title="البحث عن صفحة"
              aria-label="البحث عن صفحة"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((open) => !open)}
            ><Search size={18} /></button>
            {searchOpen && (
              <div className="global-search-panel glass" role="dialog" aria-label="البحث عن صفحة">
                <label className="global-search-field">
                  <Search size={17} />
                  <input
                    autoFocus
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="ابحث عن صفحة في النظام..."
                  />
                </label>
                <div className="global-search-results">
                  {searchResults.length ? searchResults.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link key={item.path} to={item.path} onClick={() => setSearchOpen(false)}>
                        <Icon size={17} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  }) : <p>لا توجد صفحات مطابقة.</p>}
                </div>
              </div>
            )}
          </div>
          <Link className="icon-button notification-button" title="الإشعارات" to="/app/notifications">
            <Bell size={18} />{unreadCount > 0 && <span>{unreadCount}</span>}
          </Link>
          <button className="icon-button" title="تبديل الثيم" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <div className="account">
            <div className="avatar">م</div>
            <div><strong>{currentUser?.first_name || currentUser?.username || "المستخدم"}</strong><span>{currentUser?.username ?? ""}</span></div>
            <ChevronDown size={16} />
          </div>
          <button className="icon-button" title="تسجيل الخروج" onClick={() => {
            clearAuthTokens();
            window.location.assign("/login");
          }}><LogOut size={17} /></button>
          <button
            className="mobile-menu-button"
            aria-label={mobileOpen ? "إغلاق القائمة" : "فتح القائمة"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((value) => !value)}
          >
            {mobileOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      <nav className={`horizontal-nav ${mobileOpen ? "mobile-open" : ""}`} aria-hidden={isVerticalNav && !mobileOpen}>
        {(isVerticalNav ? visibleNavItems : visibleNavItems.slice(0, 5)).map((item) => {
          const Icon = item.icon;
          const active = item.path === "/app" ? location.pathname === "/app" || location.pathname === "/app/" : location.pathname.startsWith(item.path);
          return (
            <Link key={item.path} to={item.path} className={active ? "active" : ""} onClick={() => setMobileOpen(false)}>
              <Icon size={16} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        {!isVerticalNav && <div className="more-nav" ref={moreMenuRef}>
          <button
            type="button"
            className={`more-trigger ${visibleNavItems.slice(5).some((item) => location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)) ? "active" : ""}`}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            onClick={() => setMoreOpen((open) => !open)}
          >
            <MoreHorizontal size={17} />
            <span>المزيد</span>
            <ChevronDown size={14} />
          </button>
          <div className={`more-menu ${moreOpen ? "open" : ""}`} role="menu" aria-hidden={!moreOpen}>
            {visibleNavItems.slice(5).map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
              return (
                <Link key={item.path} to={item.path} role="menuitem" className={active ? "active" : ""} onClick={() => {
                  setMoreOpen(false);
                  setMobileOpen(false);
                }}>
                  <Icon size={16} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>}
      </nav>
      {isVerticalNav && mobileOpen && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          aria-label="إغلاق قائمة التنقل"
          onClick={() => setMobileOpen(false)}
        />
      )}
      {isVerticalNav && (
        <BottomNavigation
          className="mobile-admin-bottom-nav"
          ariaLabel="التنقل الإداري الرئيسي"
          items={visibleNavItems
            .filter((item) => ["/app", "/app/players", "/app/training", "/app/matches"].includes(item.path))
            .map((item) => ({
              href: item.path,
              label: item.label,
              icon: item.icon,
              active: item.path === "/app"
                ? location.pathname === "/app" || location.pathname === "/app/"
                : location.pathname.startsWith(item.path),
            }))}
          more={{
            label: "المزيد",
            icon: MoreHorizontal,
            active: mobileOpen,
            expanded: mobileOpen,
            onClick: () => setMobileOpen((open) => !open),
          }}
        />
      )}

      <main className="content">
        {isEditorRestrictedRoute ? <Navigate to="/app/cms" replace /> : <Suspense fallback={<div className="loading-card glass">جارٍ تحميل الصفحة...</div>}><Routes>
          <Route path="/app" element={<Dashboard />} />
          <Route path="/app/players" element={<EntityPage title="إدارة اللاعبين" endpoint="/players/" />} />
          <Route path="/app/medical" element={<EntityPage title="الإدارة الطبية" endpoint="/medical/" />} />
          <Route path="/app/training" element={<EntityPage title="التدريب" endpoint="/training/" />} />
          <Route path="/app/matches" element={<EntityPage title="إدارة المباريات" endpoint="/matches/" />} />
          <Route path="/app/calendar" element={<CalendarPage role={currentUser?.role ?? ""} />} />
          <Route path="/app/contracts" element={<EntityPage title="العقود" endpoint="/contracts/" />} />
          <Route path="/app/financial" element={<EntityPage title="الإدارة المالية" endpoint="/financials/" />} />
          <Route path="/app/employees" element={<EntityPage title="الموظفون" endpoint="/employees/" />} />
          <Route path="/app/facilities" element={<EntityPage title="المنشآت" endpoint="/facilities/" />} />
          <Route path="/app/equipment" element={<EntityPage title="المعدات والمخزون" endpoint="/equipment/" />} />
          <Route path="/app/maintenance" element={<EntityPage title="الصيانة" endpoint="/maintenance/" />} />
          <Route path="/app/scouting" element={<EntityPage title="اكتشاف المواهب" endpoint="/prospects/" />} />
          <Route path="/app/teams" element={<EntityPage title="الفرق" endpoint="/teams/" />} />
          <Route path="/app/seasons" element={<EntityPage title="المواسم" endpoint="/seasons/" />} />
          <Route path="/app/notifications" element={<NotificationsPage />} />
          <Route path="/app/users" element={<EntityPage title="مستخدمو النادي والصلاحيات" endpoint="/users/" />} />
          <Route path="/app/audit" element={<EntityPage title="سجل التدقيق" endpoint="/audit-logs/" readOnly />} />
          <Route path="/app/ai" element={<AiPage />} />
          <Route path="/app/performance" element={<AnalysisPage title="تحليل الأداء" endpoint="/ai/performance/" />} />
          <Route path="/app/injury-risk" element={<AnalysisPage title="مؤشرات مخاطر الإصابات" endpoint="/ai/injury-risk/" />} />
          <Route path="/app/reports" element={<ReportsPage />} />
          <Route path="/app/settings" element={<SettingsPage />} />
          <Route path="/app/cms" element={<CmsPage />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes></Suspense>}
      </main>
    </div>
  );
}

type EntityRow = Record<string, unknown> & { id: number };

type CalendarEvent = {
  id: string;
  title: string;
  category: "match" | "training";
  date: Date;
  venue: string;
  details: string;
};

function CalendarPage({ role }: { role: string }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const managerRoles = ["super_admin", "club_owner", "club_manager"];
  const canReadMatches = [...managerRoles, "head_coach", "assistant_coach"].includes(role);
  const canReadTraining = [...managerRoles, "head_coach", "assistant_coach", "fitness_coach"].includes(role);
  const { data = [], isLoading, error } = useQuery<CalendarEvent[]>({
    queryKey: ["club-calendar", role],
    enabled: canReadMatches || canReadTraining,
    queryFn: async () => {
      const requests: Promise<CalendarEvent[]>[] = [];
      if (canReadMatches) {
        requests.push(api.get<{ results?: EntityRow[] } | EntityRow[]>("/matches/", { params: { page_size: 100 } })
          .then(({ data }) => (Array.isArray(data) ? data : data.results ?? []).map((row) => ({
            id: `match-${row.id}`,
            title: `مباراة النادي · ${String(row.opponent ?? "منافس")}`,
            category: "match" as const,
            date: new Date(String(row.match_date)),
            venue: String(row.venue ?? ""),
            details: [row.competition, row.home_score !== null && row.home_score !== undefined
              ? `النتيجة ${row.home_score} - ${row.away_score ?? "—"}` : "مباراة مجدولة"].filter(Boolean).join(" · "),
          }))));
      }
      if (canReadTraining) {
        requests.push(api.get<{ results?: EntityRow[] } | EntityRow[]>("/training/", { params: { page_size: 100 } })
          .then(({ data }) => (Array.isArray(data) ? data : data.results ?? []).map((row) => ({
            id: `training-${row.id}`,
            title: String(row.title ?? "تدريب"),
            category: "training" as const,
            date: new Date(String(row.scheduled_at)),
            venue: String(row.venue ?? ""),
            details: String(row.session_type ?? ""),
          }))));
      }
      const results = await Promise.all(requests);
      return results.flat().filter((event) => !Number.isNaN(event.date.getTime()));
    },
  });
  const monthEvents = data
    .filter((event) => event.date.getFullYear() === month.getFullYear() && event.date.getMonth() === month.getMonth())
    .sort((left, right) => left.date.getTime() - right.date.getTime());

  if (!canReadMatches && !canReadTraining) {
    return <div className="empty-state glass">لا تملك صلاحية الاطلاع على تقويم المباريات أو التدريبات.</div>;
  }

  return (
    <div className="calendar-page">
      <div className="page-heading">
        <div><p className="eyebrow">المواعيد والأنشطة</p><h1>تقويم النادي</h1></div>
        <div className="calendar-controls">
          <button className="secondary-button" onClick={() => setMonth((value) => new Date(value.getFullYear(), value.getMonth() - 1, 1))} aria-label="الشهر السابق">‹</button>
          <strong>{month.toLocaleDateString("ar-SY", { month: "long", year: "numeric" })}</strong>
          <button className="secondary-button" onClick={() => setMonth((value) => new Date(value.getFullYear(), value.getMonth() + 1, 1))} aria-label="الشهر التالي">›</button>
        </div>
      </div>
      {isLoading ? <div className="loading-card glass">جارٍ تحميل التقويم...</div>
        : error ? <div className="loading-card glass">تعذر تحميل مواعيد النادي. تحقق من صلاحياتك واتصال الخادم.</div>
          : monthEvents.length === 0 ? <div className="empty-state glass">لا توجد مباريات أو تدريبات مسجلة لهذا الشهر.</div>
            : <div className="calendar-event-list">{monthEvents.map((event) => (
              <article className="calendar-event glass" key={event.id}>
                <div className={`calendar-event-icon ${event.category}`}><CalendarDays size={20} /></div>
                <div className="calendar-event-copy"><span>{event.category === "match" ? "مباراة" : "تدريب"}</span><h2>{event.title}</h2><p>{event.details || "—"}</p>{event.venue && <small>{event.venue}</small>}</div>
                <time dateTime={event.date.toISOString()}>{event.date.toLocaleString("ar-SY", { dateStyle: "medium", timeStyle: "short" })}</time>
              </article>
            ))}</div>}
    </div>
  );
}

type FieldConfig = {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: { label: string; value: string }[];
};

const fieldConfigs: Record<string, FieldConfig[]> = {
  "/players/": [
    { key: "full_name", label: "الاسم الكامل", required: true },
    { key: "player_number", label: "رقم اللاعب", type: "number" },
    { key: "position", label: "المركز", required: true },
    { key: "date_of_birth", label: "تاريخ الميلاد", type: "date" },
    { key: "nationality", label: "الجنسية" },
    { key: "status", label: "الحالة", type: "select", options: [{ label: "نشط", value: "active" }, { label: "مصاب", value: "injured" }, { label: "غير نشط", value: "inactive" }, { label: "معار", value: "loaned" }] },
    { key: "joined_at", label: "تاريخ الانضمام", type: "date" },
    { key: "height_cm", label: "الطول (سم)", type: "number" },
    { key: "weight_kg", label: "الوزن (كغ)", type: "number" },
    { key: "salary", label: "الراتب", type: "number" },
    { key: "goals", label: "الأهداف", type: "number" },
    { key: "assists", label: "التمريرات الحاسمة", type: "number" },
    { key: "coach_rating", label: "تقييم المدرب", type: "number" },
  ],
  "/medical/": [
    { key: "player", label: "معرف اللاعب", type: "number", required: true },
    { key: "injury_type", label: "نوع الإصابة", required: true },
    { key: "injury_date", label: "تاريخ الإصابة", type: "date", required: true },
    { key: "severity", label: "درجة الإصابة" },
    { key: "readiness", label: "الجاهزية", type: "select", options: [{ label: "جاهز", value: "ready" }, { label: "جاهز بقيود", value: "restricted" }, { label: "متابعة", value: "follow_up" }, { label: "غير جاهز", value: "not_ready" }] },
    { key: "estimated_recovery_days", label: "التعافي المتوقع (يوم)", type: "number" },
    { key: "rehabilitation_plan", label: "خطة التأهيل", type: "textarea" },
    { key: "examination_results", label: "نتائج الفحوصات", type: "textarea" },
    { key: "medication", label: "الأدوية", type: "textarea" },
    { key: "allergies", label: "الحساسية", type: "textarea" },
    { key: "surgery", label: "العمليات", type: "textarea" },
    { key: "private_notes", label: "ملاحظات طبية سرية", type: "textarea" },
  ],
  "/training/": [
    { key: "title", label: "عنوان الحصة", required: true },
    { key: "session_type", label: "نوع التدريب", required: true },
    { key: "scheduled_at", label: "الموعد", type: "datetime-local", required: true },
    { key: "venue", label: "الملعب" },
    { key: "attendance_count", label: "عدد الحضور", type: "number" },
    { key: "training_load", label: "الحمل التدريبي", type: "number" },
    { key: "notes", label: "ملاحظات", type: "textarea" },
  ],
  "/matches/": [
    { key: "opponent", label: "الخصم", required: true },
    { key: "competition", label: "البطولة" },
    { key: "season", label: "الموسم" },
    { key: "match_date", label: "تاريخ المباراة", type: "datetime-local", required: true },
    { key: "venue", label: "الملعب" },
    { key: "home_score", label: "أهداف النادي", type: "number" },
    { key: "away_score", label: "أهداف الخصم", type: "number" },
    { key: "report", label: "التقرير", type: "textarea" },
  ],
  "/contracts/": [
    { key: "title", label: "عنوان العقد", required: true },
    { key: "party_name", label: "الطرف المتعاقد", required: true },
    { key: "contract_type", label: "نوع العقد", required: true },
    { key: "start_date", label: "بداية العقد", type: "date", required: true },
    { key: "end_date", label: "نهاية العقد", type: "date", required: true },
    { key: "salary", label: "الراتب/القيمة", type: "number" },
  ],
  "/financials/": [
    { key: "record_type", label: "النوع", type: "select", required: true, options: [{ label: "إيراد", value: "revenue" }, { label: "مصروف", value: "expense" }] },
    { key: "category", label: "الفئة", required: true },
    { key: "amount", label: "المبلغ", type: "number", required: true },
    { key: "due_date", label: "تاريخ الاستحقاق", type: "date" },
    { key: "paid", label: "مدفوع؟", type: "select", options: [{ label: "نعم", value: "true" }, { label: "لا", value: "false" }] },
    { key: "description", label: "الوصف", type: "textarea" },
  ],
  "/employees/": [
    { key: "full_name", label: "الاسم الكامل", required: true },
    { key: "position", label: "المسمى الوظيفي", required: true },
    { key: "department", label: "القسم" },
    { key: "phone", label: "الهاتف" },
    { key: "email", label: "البريد الإلكتروني", type: "email" },
    { key: "start_date", label: "تاريخ المباشرة", type: "date" },
  ],
  "/facilities/": [
    { key: "name", label: "اسم المنشأة", required: true },
    { key: "facility_type", label: "النوع", required: true },
    { key: "location", label: "الموقع" },
    { key: "capacity", label: "السعة", type: "number" },
    { key: "is_available", label: "متاحة؟", type: "select", options: [{ label: "نعم", value: "true" }, { label: "لا", value: "false" }] },
    { key: "notes", label: "ملاحظات", type: "textarea" },
  ],
  "/equipment/": [
    { key: "name", label: "اسم المعدة", required: true },
    { key: "category", label: "الفئة" },
    { key: "quantity", label: "الكمية", type: "number", required: true },
    { key: "reorder_level", label: "حد إعادة الطلب", type: "number" },
    { key: "condition", label: "الحالة" },
    { key: "location", label: "الموقع" },
  ],
  "/maintenance/": [
    { key: "facility", label: "معرف المنشأة", type: "number", required: true },
    { key: "title", label: "وصف الصيانة", required: true },
    { key: "scheduled_date", label: "تاريخ الجدولة", type: "date", required: true },
    { key: "completed_date", label: "تاريخ الإنجاز", type: "date" },
    { key: "cost", label: "التكلفة", type: "number" },
    { key: "notes", label: "ملاحظات", type: "textarea" },
  ],
  "/prospects/": [
    { key: "full_name", label: "اسم المرشح", required: true },
    { key: "position", label: "المركز", required: true },
    { key: "date_of_birth", label: "تاريخ الميلاد", type: "date" },
    { key: "nationality", label: "الجنسية" },
    { key: "technical_rating", label: "التقييم الفني", type: "number" },
    { key: "physical_rating", label: "التقييم البدني", type: "number" },
    { key: "estimated_cost", label: "التكلفة التقديرية", type: "number" },
    { key: "status", label: "الحالة", type: "select", options: [{ label: "جديد", value: "new" }, { label: "قيد التقييم", value: "reviewing" }, { label: "قائمة مختصرة", value: "shortlisted" }, { label: "تم التعاقد", value: "signed" }, { label: "مرفوض", value: "rejected" }] },
    { key: "video_url", label: "رابط الفيديو", type: "url" },
    { key: "report", label: "تقرير الكشاف", type: "textarea" },
  ],
  "/teams/": [{ key: "name", label: "اسم الفريق", required: true }, { key: "category", label: "الفئة" }],
  "/seasons/": [
    { key: "name", label: "اسم الموسم", required: true },
    { key: "start_date", label: "تاريخ البداية", type: "date", required: true },
    { key: "end_date", label: "تاريخ النهاية", type: "date", required: true },
    { key: "is_current", label: "الموسم الحالي؟", type: "select", options: [{ label: "نعم", value: "true" }, { label: "لا", value: "false" }] },
  ],
  "/users/": [
    { key: "username", label: "اسم المستخدم", required: true },
    { key: "password", label: "كلمة المرور", type: "password", required: true },
    { key: "email", label: "البريد الإلكتروني", type: "email" },
    { key: "first_name", label: "الاسم الأول" },
    { key: "last_name", label: "الكنية" },
    { key: "role", label: "الدور", type: "select", required: true, options: [
      { label: "مدير النادي", value: "club_manager" },
      { label: "محرر محتوى (يحتاج اعتماداً للنشر)", value: "content_editor" },
      { label: "مدرب رئيسي", value: "head_coach" },
      { label: "مدرب مساعد", value: "assistant_coach" },
      { label: "طاقم طبي", value: "medical_staff" },
      { label: "مدرب لياقة", value: "fitness_coach" },
      { label: "مسؤول مالي", value: "financial_manager" },
      { label: "كشاف", value: "scout" },
      { label: "لاعب", value: "player" },
    ] },
    { key: "phone", label: "الهاتف" },
    { key: "is_active", label: "الحساب مفعل؟", type: "select", options: [{ label: "نعم", value: "true" }, { label: "لا", value: "false" }] },
  ],
};

function EntityPage({ title, endpoint, readOnly = false }: { title: string; endpoint: string; readOnly?: boolean }) {
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EntityRow | null>(null);
  const [formError, setFormError] = useState("");
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const fields = fieldConfigs[endpoint] ?? [];
  const { data, isLoading, error } = useQuery<{ results?: EntityRow[] }>({
    queryKey: ["entity", endpoint, search],
    queryFn: async () => (await api.get(endpoint, { params: search ? { search } : {} })).data,
  });
  const rows = data?.results ?? (Array.isArray(data) ? data : []);
  const displayFields = fields.filter((field) => field.type !== "password").slice(0, 6);
  const tableFields = fields.length
    ? displayFields
    : Object.keys(rows[0] ?? {})
      .filter((key) => !["id", "club"].includes(key))
      .slice(0, 6)
      .map((key) => ({ key, label: key.replaceAll("_", " ") }));

  function openForm(row?: EntityRow) {
    setEditing(row ?? null);
    setFormError("");
    setFormOpen(true);
  }

  useEffect(() => {
    if (!readOnly && location.state?.createRecord === true) {
      openForm();
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.key, location.pathname, location.state, navigate, readOnly]);

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      const value = String(formData.get(field.key) ?? "").trim();
      if (value !== "") {
        payload[field.key] = field.type === "number" ? Number(value)
          : field.type === "select" && (value === "true" || value === "false") ? value === "true"
            : value;
      }
    }
    try {
      if (editing) await api.patch(`${endpoint}${editing.id}/`, payload);
      else await api.post(endpoint, payload);
      await queryClient.invalidateQueries({ queryKey: ["entity", endpoint] });
      setFormOpen(false);
      setEditing(null);
    } catch (requestError: unknown) {
      const detail = isAxiosError(requestError) ? requestError.response?.data : null;
      setFormError(typeof detail === "string" ? detail : String(JSON.stringify(detail ?? "تعذر حفظ السجل.")));
    }
  }

  async function deleteRecord(id: number) {
    if (!window.confirm("هل أنت متأكد من حذف هذا السجل؟")) return;
    try {
      await api.delete(`${endpoint}${id}/`);
      await queryClient.invalidateQueries({ queryKey: ["entity", endpoint] });
    } catch {
      setFormError("تعذر حذف السجل. تحقق من الصلاحيات ثم أعد المحاولة.");
    }
  }

  function exportRows() {
    if (!rows.length) return;
    const columns = fields.length
      ? fields.filter((field) => field.type !== "password").map((field) => field.key)
      : Object.keys(rows[0]).filter((key) => key !== "club");
    const csv = [
      columns.join(","),
      ...rows.map((row) => columns.map((key) => `"${safeSpreadsheetCell(row[key]).replaceAll('"', '""')}"`).join(",")),
    ].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    link.download = `${endpoint.replaceAll("/", "")}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div>
      <div className="page-heading">
        <div><p className="eyebrow">إدارة النادي</p><h1>{title}</h1></div>
        <div className="heading-actions">
          <button className="secondary-button" onClick={exportRows}>تصدير CSV</button>
          {!readOnly && <button className="primary-button" onClick={() => openForm()}>+ إضافة جديد</button>}
        </div>
      </div>
      <article className="table-card glass">
        <div className="table-toolbar">
          <div className="table-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="بحث..." /></div>
        </div>
        {isLoading ? (
          <FeedbackState kind="loading"><span>جاري تحميل البيانات...</span><LoadingSkeleton /></FeedbackState>
        ) : error ? (
          <FeedbackState kind="error">تعذر تحميل البيانات أو لا تملك صلاحية الوصول.</FeedbackState>
        ) : rows.length === 0 ? (
          <FeedbackState>لا توجد سجلات بعد. استخدم زر الإضافة لإنشاء سجل جديد.</FeedbackState>
        ) : (
          <div className="table-scroll">
            <table>
              <thead><tr>{tableFields.map((field) => <th key={field.key}>{field.label}</th>)}{!readOnly && <th>إجراءات</th>}</tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    {tableFields.map(({ key, label }) => <td key={key} data-label={label}>{String(row[key] ?? "-")}</td>)}
                    {!readOnly && <td className="row-actions" data-label="إجراءات">
                      <button className="text-action" onClick={() => openForm(row)}>تعديل</button>
                      <button className="text-action danger-action" onClick={() => deleteRecord(row.id)}>حذف</button>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setFormOpen(false)}>
          <section className="record-modal glass" role="dialog" aria-modal="true" aria-labelledby="record-form-title">
            <div className="modal-heading"><h2 id="record-form-title">{editing ? "تعديل السجل" : "إضافة سجل جديد"}</h2><button className="icon-button" onClick={() => setFormOpen(false)} aria-label="إغلاق"><X size={18} /></button></div>
            <form onSubmit={saveRecord}>
              <div className="form-grid">
                {fields.map((field) => {
                  const raw = editing?.[field.key];
                  const initial = raw === undefined || raw === null ? "" : field.type === "datetime-local" ? String(raw).slice(0, 16) : String(raw);
                  return (
                    <label className={field.type === "textarea" ? "wide-field" : ""} key={field.key}>
                      {field.label}
                      {field.type === "textarea" ? (
                        <textarea name={field.key} defaultValue={initial} required={field.required} rows={3} />
                      ) : field.type === "select" ? (
                        <select name={field.key} defaultValue={initial} required={field.required}>
                          <option value="">اختر...</option>
                          {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                      ) : (
                        <input name={field.key} type={field.type ?? "text"} defaultValue={initial} required={Boolean(field.required && (!editing || field.key !== "password"))} autoComplete={field.key === "password" ? "new-password" : undefined} />
                      )}
                    </label>
                  );
                })}
              </div>
              {formError && <div className="form-error light-error">{formError}</div>}
              <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setFormOpen(false)}>إلغاء</button><button className="primary-button">حفظ</button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function AiPage() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "ai"; text: string; source?: string }[]>([
    { role: "ai", text: "مرحباً، أنا مساعد SPORTIX AI. يمكنني تقديم معلومات من قاعدة بيانات النادي وفق صلاحيات حسابك.", source: "النظام الذكي" },
  ]);
  const [loading, setLoading] = useState(false);

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    const sent = question.trim();
    setMessages((current) => [...current, { role: "user", text: sent }]);
    setQuestion("");
    setLoading(true);
    try {
      const response = await api.post("/ai/assistant/", { question: sent });
      setMessages((current) => [...current, { role: "ai", text: response.data.answer, source: response.data.source }]);
    } catch {
      setMessages((current) => [...current, { role: "ai", text: "تعذر استرجاع الإجابة حالياً." }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ai-layout">
      <div className="page-heading">
        <div><p className="eyebrow">الذكاء الاصطناعي</p><h1>مساعد النادي الذكي</h1></div>
      </div>
      <article className="chat-card glass">
        <div className="chat-header"><div className="bot-avatar"><Bot /></div><div><strong>SPORTIX AI</strong><span>متصل ببيانات النادي</span></div></div>
        <div className="chat-messages">
          {messages.map((message, index) => (
            <div className={`chat-message ${message.role}`} key={index}>
              <div>{message.text}</div>
              {message.source && <small>المصدر: {message.source}</small>}
            </div>
          ))}
          {loading && <div className="chat-message ai"><div>جاري التحليل...</div></div>}
        </div>
        <form className="chat-input" onSubmit={ask}>
          <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="اسأل عن اللاعبين، العقود، المباريات أو المصروفات..." />
          <button className="primary-button" disabled={loading}>إرسال</button>
        </form>
      </article>
    </div>
  );
}

type AnalysisResponse = {
  as_of: string;
  assessment?: string;
  note?: string;
  methodology?: string;
  players: Record<string, string | number | null>[];
};

function AnalysisPage({ title, endpoint }: { title: string; endpoint: string }) {
  const isRiskReport = endpoint.includes("injury-risk");
  const { data, isLoading, error } = useQuery<AnalysisResponse>({
    queryKey: ["analysis", endpoint],
    queryFn: async () => (await api.get(endpoint)).data,
  });

  return (
    <div>
      <div className="page-heading">
        <div><p className="eyebrow">SPORTIX AI · تحليل مبني على البيانات الحالية</p><h1>{title}</h1></div>
      </div>
      {isLoading ? <div className="loading-card glass">جاري تحليل بيانات النادي...</div>
        : error ? <div className="loading-card glass">تعذر تحميل التحليل. قد لا تملك الصلاحية اللازمة.</div>
          : data && (
            <>
              <article className={`analysis-notice glass ${isRiskReport ? "risk-notice" : ""}`}>
                <strong>{isRiskReport ? "لا يتم عرض نسبة خطر أو تشخيص طبي" : "تحليل وصفي وليس تنبؤاً"}</strong>
                <p>{data.note ?? data.methodology}</p>
                <small>وقت إنشاء التحليل: {new Date(data.as_of).toLocaleString("ar")}</small>
              </article>
              <article className="table-card glass analysis-table">
                {(data.players ?? []).length === 0 ? <div className="empty-state">لا توجد بيانات كافية لعرض سجلات.</div> : (
                  <div className="table-scroll">
                    <table>
                      <thead><tr>{Object.keys(data.players[0]).filter((key) => key !== "id").map((key) => <th key={key}>{analysisLabels[key] ?? key}</th>)}</tr></thead>
                      <tbody>{data.players.map((row, index) => (
                        <tr key={String(row.id ?? index)}>
                          {Object.keys(row).filter((key) => key !== "id").map((key) => <td key={key} data-label={analysisLabels[key] ?? key}>{row[key] === null ? "غير متوفر" : String(row[key])}</td>)}
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
              </article>
            </>
          )}
    </div>
  );
}

const analysisLabels: Record<string, string> = {
  player_id: "معرف اللاعب",
  name: "اللاعب",
  player: "اللاعب",
  position: "المركز",
  rating: "تقييم المدرب",
  goals: "الأهداف المسجلة",
  assists: "التمريرات الحاسمة",
  injuries_last_year: "إصابات آخر سنة",
  training_sessions_with_load_last_28_days: "جلسات بحمل مسجل (28 يوماً)",
  average_recorded_load: "متوسط الحمل المسجل",
  risk_score: "درجة الخطورة",
};

function ReportsPage() {
  const [message, setMessage] = useState("");
  const [printReport, setPrintReport] = useState<{ title: string; columns: string[]; rows: Record<string, unknown>[] } | null>(null);
  const reports = [
    { title: "تقرير اللاعبين", endpoint: "/players/", resource: "players" },
    { title: "تقرير التدريب", endpoint: "/training/", resource: "training" },
    { title: "التقرير الطبي المصرح به", endpoint: "/medical/", resource: "medical" },
    { title: "التقرير المالي", endpoint: "/financials/", resource: "financials" },
    { title: "تقرير العقود", endpoint: "/contracts/", resource: "contracts" },
    { title: "تقرير المخزون", endpoint: "/equipment/", resource: "equipment" },
    { title: "تقرير الموظفين", endpoint: "/employees/", resource: "employees" },
  ];

  useEffect(() => {
    if (!printReport) return;
    const timer = window.setTimeout(() => window.print(), 150);
    const closePrintView = () => setPrintReport(null);
    window.addEventListener("afterprint", closePrintView, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", closePrintView);
    };
  }, [printReport]);

  async function downloadCsv(title: string, endpoint: string) {
    setMessage("");
    try {
      const response = await api.get(endpoint);
      const rows = response.data.results ?? response.data;
      if (!Array.isArray(rows) || rows.length === 0) {
        setMessage("لا توجد بيانات لتصدير هذا التقرير.");
        return;
      }
      const columns = Object.keys(rows[0]).filter((key) => key !== "club");
      const csv = [
        columns.join(","),
        ...rows.map((row: Record<string, unknown>) => columns.map((key) => `"${safeSpreadsheetCell(row[key]).replaceAll('"', '""')}"`).join(",")),
      ].join("\r\n");
      const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${title}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage(`تم إنشاء ${title} من بيانات API الحالية بصيغة CSV.`);
    } catch {
      setMessage("تعذر إنشاء التقرير؛ قد لا تملك صلاحية الاطلاع على بياناته.");
    }
  }

  async function downloadExcel(title: string, resource: string) {
    setMessage("");
    try {
      const response = await api.get("/reports/export/", {
        params: { resource, file_format: "xlsx" },
        responseType: "blob",
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${title}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage(`تم تنزيل ملف Excel: ${title}.`);
    } catch {
      setMessage("تعذر تصدير Excel؛ تحقق من صلاحياتك وحاول مجدداً.");
    }
  }

  async function printPdf(title: string, endpoint: string) {
    setMessage("");
    try {
      const response = await api.get(endpoint);
      const rows = response.data.results ?? response.data;
      if (!Array.isArray(rows) || rows.length === 0) {
        setMessage("لا توجد بيانات لطباعة هذا التقرير.");
        return;
      }
      const columns = Object.keys(rows[0]).filter((key) => !["club", "private_notes", "password"].includes(key));
      setPrintReport({ title, columns, rows });
    } catch {
      setMessage("تعذر تجهيز التقرير للطباعة؛ قد لا تملك صلاحية الاطلاع على بياناته.");
    }
  }

  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">تحليلات وإخراج</p><h1>التقارير الذكية</h1></div></div>
      {message && <div className="report-message glass">{message}</div>}
      <div className="report-grid">
        {reports.map((report) => (
          <article className="glass report-card" key={report.endpoint}>
            <div className="report-icon"><Building2 /></div><h2>{report.title}</h2><p>تصدير مباشر من API مع تطبيق صلاحيات الحساب الحالي.</p>
            <div className="report-actions">
              <button className="secondary-button" onClick={() => downloadCsv(report.title, report.endpoint)}>CSV</button>
              <button className="secondary-button" onClick={() => downloadExcel(report.title, report.resource)}>Excel</button>
              <button className="secondary-button" onClick={() => printPdf(report.title, report.endpoint)}>PDF / طباعة</button>
            </div>
          </article>
        ))}
      </div>
      {printReport && (
        <section className="print-only" dir="rtl">
          <header className="print-header">
            <img src="/club-logo.jpg" alt="شعار نادي سراقب الرياضي" />
            <div><h1>نادي سراقب الرياضي</h1><p>SARAQEB SPORTING CLUB</p></div>
          </header>
          <h2>{printReport.title}</h2>
          <p>تاريخ الإنشاء: {new Date().toLocaleString("ar")}</p>
          <table>
            <thead><tr>{printReport.columns.map((key) => <th key={key}>{analysisLabels[key] ?? key.replaceAll("_", " ")}</th>)}</tr></thead>
            <tbody>{printReport.rows.map((row, index) => (
              <tr key={index}>{printReport.columns.map((key) => <td key={key}>{String(row[key] ?? "")}</td>)}</tr>
            ))}</tbody>
          </table>
        </section>
      )}
    </div>
  );
}

function NotificationsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery<{ results?: EntityRow[] }>({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/notifications/")).data,
  });
  const rows = data?.results ?? [];

  async function markRead(id: number) {
    await api.post(`/notifications/${id}/read/`);
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">مركز التنبيهات</p><h1>الإشعارات</h1></div></div>
      <div className="notification-list glass">
        {isLoading ? <FeedbackState kind="loading"><span>جاري تحميل الإشعارات...</span><LoadingSkeleton /></FeedbackState>
          : error ? <FeedbackState kind="error">تعذر تحميل الإشعارات.</FeedbackState>
            : rows.length === 0 ? <FeedbackState>لا توجد إشعارات حالياً.</FeedbackState>
              : rows.map((row) => (
                <article className={`notification-row ${row.is_read ? "read" : ""}`} key={row.id}>
                  <div><strong>{String(row.title)}</strong><p>{String(row.details ?? "")}</p><small>{new Date(String(row.created_at)).toLocaleString("ar")}</small></div>
                  {!row.is_read && <button className="secondary-button" onClick={() => markRead(row.id)}>تحديد كمقروء</button>}
                </article>
              ))}
      </div>
    </div>
  );
}

function SettingsPage() {
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">إدارة النظام</p><h1>الإعدادات</h1></div></div>
      <div className="settings-grid">
        <Link className="glass settings-card settings-link" to="/app/users"><UserRound /><h2>مستخدمو النادي</h2><p>عرض حسابات المستخدمين المسموح بها حسب دورك ونطاق النادي.</p></Link>
        <Link className="glass settings-card settings-link" to="/app/audit"><ShieldCheck /><h2>سجل التدقيق</h2><p>تتبع العمليات الإدارية المسجلة للنادي.</p></Link>
        <article className="glass settings-card"><Building2 /><h2>بيانات النادي</h2><p>الهوية، الأندية، المواسم، الفرق والإعدادات العامة.</p></article>
      </div>
    </div>
  );
}

function AdminEntry() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialPath = useRef(location.pathname);
  const sessionCheckRef = useRef<Promise<{ valid: boolean; error?: unknown }> | null>(null);
  const skipSplash = import.meta.env.DEV && new URLSearchParams(location.search).get("skipSplash") === "1";
  const shouldShowSplash = !skipSplash && sessionStorage.getItem("sportix_admin_splash_seen") !== "true";
  const [splashVisible, setSplashVisible] = useState(shouldShowSplash);
  const [authStatus, setAuthStatus] = useState<"checking" | "authenticated" | "anonymous" | "unavailable">("checking");
  const [authMessage, setAuthMessage] = useState("");

  useEffect(() => {
    let active = true;
    let timer: number | undefined;

    async function prepareAdmin() {
      const hasSessionToken = hasAccessToken();
      if (!sessionCheckRef.current) {
        if (hasSessionToken) {
          sessionCheckRef.current = validateSession()
            .then((valid) => ({ valid }))
            .catch((error: unknown) => ({ valid: false, error }));
        } else {
          sessionCheckRef.current = Promise.resolve({ valid: false });
        }
      }
      const sessionCheck = sessionCheckRef.current;

      if (shouldShowSplash) {
        await new Promise<void>((resolve) => {
          timer = window.setTimeout(resolve, 2400);
        });
        if (!active) return;
        sessionStorage.setItem("sportix_admin_splash_seen", "true");
        setSplashVisible(false);
      }

      if (!hasSessionToken) {
        setAuthStatus("anonymous");
        return;
      }

      const result = await sessionCheck;
      if (!active) return;
      if (result.valid) {
        setAuthStatus("authenticated");
        if (initialPath.current === "/login") navigate("/app", { replace: true });
        return;
      }
      if (isAxiosError(result.error) && result.error.response?.status !== 401) {
        setAuthMessage("تعذر التحقق من الجلسة. تحقق من اتصالك بالخادم وحاول مجدداً.");
        setAuthStatus("unavailable");
        return;
      }
      clearAuthTokens();
      setAuthStatus("anonymous");
    }

    void prepareAdmin();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  if (splashVisible) return <Suspense fallback={<main className="admin-session-check">جارٍ التحضير...</main>}><SplashScreen /></Suspense>;
  if (authStatus === "checking") return <main className="admin-session-check"><span className="session-spinner" />جارٍ التحقق من الجلسة الآمنة...</main>;
  if (authStatus === "authenticated") {
    return location.pathname === "/login" ? <Navigate to="/app" replace /> : <Shell />;
  }
  if (location.pathname !== "/login") return <Navigate to="/login" replace />;
  return <LoginPage initialError={authMessage} />;
}

export default function App() {
  const { pathname } = useLocation();
  if (pathname === "/login" || pathname === "/app" || pathname.startsWith("/app/")) {
    return <AdminEntry />;
  }
  return <Suspense fallback={<main className="public-site-loading" aria-busy="true">جارٍ تحميل الموقع الرسمي...</main>}><PublicSite /></Suspense>;
}
