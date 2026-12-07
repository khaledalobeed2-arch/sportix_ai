import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import {
  Activity, ArrowLeft, ArrowUpRight, Award, CalendarDays, Camera, ChevronDown,
  Globe2, HeartPulse, Mail, MapPin, Menu, Moon, Phone, ShieldCheck,
  Sun, Trophy, Users, X, type LucideIcon,
} from "lucide-react";
import { publicApi } from "./api";
import FeedbackState from "./components/FeedbackState";
import LoadingSkeleton from "./components/LoadingSkeleton";
import SectionHeader from "./components/SectionHeader";
import StatCard from "./components/StatCard";
import BottomNavigation from "./components/BottomNavigation";

type Language = "ar" | "en";
type ContentKind = "news" | "announcement" | "match" | "team" | "player" | "achievement" | "gallery" | "sponsor" | "academy" | "page";

type PublicContentItem = {
  id: number;
  kind: ContentKind;
  slug: string;
  title_ar: string;
  title_en: string;
  summary_ar: string;
  summary_en: string;
  body_ar: string;
  body_en: string;
  event_date: string | null;
  opponent: string;
  competition: string;
  venue: string;
  home_score: number | null;
  away_score: number | null;
  image: string | null;
  video_url: string;
  seo_title_ar: string;
  seo_title_en: string;
  seo_description_ar: string;
  seo_description_en: string;
  is_featured: boolean;
  published_at: string;
};

type PublicSiteSettings = {
  is_demo: boolean;
  club_name_ar: string;
  club_name_en: string;
  tagline_ar: string;
  tagline_en: string;
  about_ar: string;
  about_en: string;
  history_ar: string;
  history_en: string;
  vision_ar: string;
  vision_en: string;
  mission_ar: string;
  mission_en: string;
  goals_ar: string;
  goals_en: string;
  values_ar: string;
  values_en: string;
  contact_email: string;
  contact_phone: string;
  address_ar: string;
  address_en: string;
  facebook_url: string;
  instagram_url: string;
  youtube_url: string;
  location_url: string;
  hero_image: string | null;
};

const emptySite: PublicSiteSettings = {
  is_demo: false,
  club_name_ar: "نادي سراقب الرياضي",
  club_name_en: "SARAQEB SPORTING CLUB",
  tagline_ar: "",
  tagline_en: "",
  about_ar: "",
  about_en: "",
  history_ar: "",
  history_en: "",
  vision_ar: "",
  vision_en: "",
  mission_ar: "",
  mission_en: "",
  goals_ar: "",
  goals_en: "",
  values_ar: "",
  values_en: "",
  contact_email: "",
  contact_phone: "",
  address_ar: "",
  address_en: "",
  facebook_url: "",
  instagram_url: "",
  youtube_url: "",
  location_url: "",
  hero_image: null,
};

const labels = {
  ar: {
    nav: [["الرئيسية", "/"], ["من نحن", "/about"], ["الفرق", "/teams"], ["اللاعبون", "/players"], ["المباريات", "/matches"], ["الأخبار", "/news"], ["الإنجازات", "/achievements"], ["المعرض", "/gallery"], ["تواصل معنا", "/contact"]] as const,
    login: "دخول الإدارة",
    official: "الموقع الرسمي",
    explore: "اكتشف النادي",
    contact: "تواصل معنا",
    about: "عن النادي",
    latest: "آخر الأخبار",
    matches: "المباريات",
    teams: "فرق النادي",
    players: "لاعبون بموافقة النشر",
    achievements: "إنجازات النادي",
    gallery: "من ذاكرة النادي",
    partners: "الرعاة والشركاء",
    pages: "معلومات إضافية",
    more: "عرض الكل",
    read: "اقرأ المزيد",
    empty: "سيتم نشر المحتوى هنا بعد اعتماده من إدارة النادي.",
    loading: "جارٍ تحميل المحتوى...",
    error: "تعذر تحميل المحتوى حالياً. يرجى المحاولة لاحقاً.",
    history: "تاريخ النادي",
    vision: "رؤيتنا",
    mission: "رسالتنا",
    goals: "أهدافنا",
    values: "قيمنا",
    upcoming: "قادمة",
    result: "النتيجة",
    venue: "الملعب",
    competition: "البطولة",
    date: "الموعد",
    contactForm: "أرسل رسالة",
    joinForm: "طلب انتساب أو تجربة رياضية",
    name: "الاسم الكامل",
    email: "البريد الإلكتروني",
    phone: "رقم الهاتف",
    subject: "الموضوع",
    message: "رسالتك",
    sport: "النشاط أو الرياضة",
    age: "العمر",
    send: "إرسال الطلب",
    consent: "أوافق على استخدام بياناتي للرد على هذا الطلب فقط.",
    sent: "وصل طلبك إلى إدارة النادي، شكراً لتواصلك.",
    sendError: "تعذر إرسال الطلب. تحقق من البيانات وحاول مجدداً.",
    privacy: "نحافظ على خصوصية البيانات ولا ننشرها.",
    noAddress: "يضاف العنوان الرسمي من إدارة النادي.",
    website: "الموقع الرسمي لنادي سراقب الرياضي",
    clubDescription: "منصة النادي الرسمية لمتابعة الأخبار والفرق والمباريات والأنشطة المعتمدة.",
    academyTitle: "الأكاديمية والتسجيل",
    search: "اكتشف أخبار وفعاليات النادي",
    watch: "مشاهدة الفيديو الرسمي",
  },
  en: {
    nav: [["Home", "/"], ["About", "/about"], ["Teams", "/teams"], ["Players", "/players"], ["Matches", "/matches"], ["News", "/news"], ["Achievements", "/achievements"], ["Gallery", "/gallery"], ["Contact", "/contact"]] as const,
    login: "Staff login",
    official: "OFFICIAL CLUB WEBSITE",
    explore: "Explore the club",
    contact: "Contact us",
    about: "About the club",
    latest: "Latest news",
    matches: "Matches",
    teams: "Club teams",
    players: "Players approved for publication",
    achievements: "Club achievements",
    gallery: "Club gallery",
    partners: "Sponsors & partners",
    pages: "More club information",
    more: "View all",
    read: "Read more",
    empty: "Approved club content will appear here.",
    loading: "Loading content...",
    error: "Content could not be loaded. Please try again later.",
    history: "Club history",
    vision: "Our vision",
    mission: "Our mission",
    goals: "Our goals",
    values: "Our values",
    upcoming: "Upcoming",
    result: "Result",
    venue: "Venue",
    competition: "Competition",
    date: "Date",
    contactForm: "Send a message",
    joinForm: "Academy membership or trial request",
    name: "Full name",
    email: "Email",
    phone: "Phone number",
    subject: "Subject",
    message: "Your message",
    sport: "Sport or activity",
    age: "Age",
    send: "Send request",
    consent: "I agree to the use of my details only to respond to this request.",
    sent: "Your request was sent to the club. Thank you.",
    sendError: "Could not send your request. Check the form and try again.",
    privacy: "Your information is private and will not be published.",
    noAddress: "The club will add its official address here.",
    website: "Official website of Saraqeb Sporting Club",
    clubDescription: "The official club platform for approved news, teams, matches and activities.",
    academyTitle: "Academy & registration",
    search: "Explore club news and activities",
    watch: "Watch official video",
  },
} as const;

const sectionKinds: Partial<Record<string, ContentKind>> = {
  news: "news",
  matches: "match",
  teams: "team",
  players: "player",
  achievements: "achievement",
  gallery: "gallery",
  sponsors: "sponsor",
  join: "academy",
  pages: "page",
};

async function fetchContent(kind?: ContentKind | ContentKind[]): Promise<PublicContentItem[]> {
  const params = kind
    ? { kind: Array.isArray(kind) ? kind.join(",") : kind, ...(Array.isArray(kind) ? { page_size: 100 } : {}) }
    : undefined;
  const { data } = await publicApi.get("/public/content/", { params });
  return Array.isArray(data.results) ? data.results : Array.isArray(data) ? data : [];
}

function localized(item: PublicContentItem | undefined, lang: Language, field: "title" | "summary" | "body" | "seo_title" | "seo_description") {
  if (!item) return "";
  const arabic = item[`${field}_ar`];
  const english = item[`${field}_en`];
  return lang === "ar" ? arabic || english : english || arabic;
}

function formatDate(value: string | null, lang: Language) {
  if (!value) return "";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SY" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function MetaTags({ title, description }: { title: string; description: string }) {
  useEffect(() => {
    document.title = title;
    const ensureMeta = (attribute: "name" | "property", key: string, value: string) => {
      let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attribute, key);
        document.head.appendChild(tag);
      }
      tag.content = value;
    };
    ensureMeta("name", "description", description);
    ensureMeta("property", "og:title", title);
    ensureMeta("property", "og:description", description);
    ensureMeta("property", "og:type", "website");
  }, [description, title]);
  return null;
}

function ContentCard({ item, lang }: { item: PublicContentItem; lang: Language }) {
  const text = labels[lang];
  const sectionByKind: Record<ContentKind, string> = {
    news: "news",
    announcement: "news",
    match: "matches",
    team: "teams",
    player: "players",
    achievement: "achievements",
    gallery: "gallery",
    sponsor: "sponsors",
    academy: "join",
    page: "pages",
  };
  const path = `/${sectionByKind[item.kind]}/${encodeURIComponent(item.slug)}`;
  const title = localized(item, lang, "title");
  const placeholderIcon = item.kind === "match" ? <Trophy />
    : item.kind === "team" ? <Users />
      : item.kind === "player" ? <HeartPulse />
        : item.kind === "achievement" ? <Award />
          : item.kind === "gallery" ? <Camera />
            : item.kind === "sponsor" ? <ShieldCheck />
              : item.kind === "page" ? <Globe2 />
                : <CalendarDays />;
  return (
    <article className={`public-card public-card-${item.kind}`}>
      <Link className="public-card-image" to={path} aria-label={title}>
        {item.image
          ? <img src={item.image} alt="" loading="lazy" />
          : <span className="public-card-placeholder" aria-hidden="true">{placeholderIcon}<small>{lang === "ar" ? "مساحة لصورة معتمدة" : "Approved image slot"}</small></span>}
      </Link>
      <div className="public-card-body">
        {item.kind === "match" && <span className="public-kicker">{item.competition || text.matches}</span>}
        <h3><Link to={path}>{title}</Link></h3>
        {item.kind === "match" ? (
          <div className="match-meta">
            <p>{item.opponent}</p>
            {item.home_score !== null && item.away_score !== null
              ? <strong className="match-score">{item.home_score} <span>—</span> {item.away_score}</strong>
              : <span className="status-pill">{text.upcoming}</span>}
            {item.event_date && <small><CalendarDays size={14} />{formatDate(item.event_date, lang)}</small>}
            {item.venue && <small><MapPin size={14} />{item.venue}</small>}
          </div>
        ) : (
          <>
            {localized(item, lang, "summary") && <p>{localized(item, lang, "summary")}</p>}
            {item.published_at && <small className="public-date"><CalendarDays size={14} />{formatDate(item.published_at, lang)}</small>}
            {(item.kind === "news" || item.kind === "announcement") && <Link className="public-read-link" to={path}>{text.read}<ArrowLeft size={15} /></Link>}
          </>
        )}
        {item.video_url && <a className="public-video-link" href={item.video_url} target="_blank" rel="noreferrer"><ArrowUpRight size={15} />{text.watch}</a>}
      </div>
    </article>
  );
}

function ContentGrid({ items, lang, empty, loading = false, error = false }: {
  items: PublicContentItem[];
  lang: Language;
  empty: string;
  loading?: boolean;
  error?: boolean;
}) {
  if (loading) return <FeedbackState kind="loading" className="public-empty"><span>{labels[lang].loading}</span><LoadingSkeleton /></FeedbackState>;
  if (error && !items.length) return <FeedbackState className="public-empty">{labels[lang].error}</FeedbackState>;
  if (!items.length) return <FeedbackState className="public-empty">{empty}</FeedbackState>;
  return <div className="public-card-grid">{items.map((item) => <ContentCard item={item} lang={lang} key={item.id} />)}</div>;
}

function QuickActionCard({ href, icon: Icon, label, detail }: {
  href: string;
  icon: LucideIcon;
  label: string;
  detail: string;
}) {
  return (
    <Link className="public-quick-action" to={href}>
      <span className="public-quick-icon"><Icon size={20} aria-hidden="true" /></span>
      <span className="public-quick-copy"><strong>{label}</strong><small>{detail}</small></span>
      <ArrowLeft className="public-quick-arrow" size={16} aria-hidden="true" />
    </Link>
  );
}

function FeaturedNewsCard({ item, lang, loading, error }: { item?: PublicContentItem; lang: Language; loading: boolean; error: boolean }) {
  const isArabic = lang === "ar";
  if (!item) {
    return (
      <article className="public-featured-news public-featured-empty">
        <div className="public-featured-placeholder"><CalendarDays size={28} /><span>{isArabic ? "مساحة لخبر معتمد" : "Approved news image slot"}</span></div>
        <FeedbackState kind={loading ? "loading" : "empty"}>
          {loading ? <><span>{labels[lang].loading}</span><LoadingSkeleton /></> : error ? labels[lang].error : isArabic ? "لا توجد أخبار منشورة حالياً." : "There is no published news yet."}
        </FeedbackState>
      </article>
    );
  }
  const title = localized(item, lang, "title");
  return (
    <article className="public-featured-news">
      <Link to={`/news/${encodeURIComponent(item.slug)}`} className="public-featured-image" aria-label={title}>
        {item.image
          ? <img src={item.image} alt="" loading="lazy" />
          : <span className="public-featured-placeholder"><CalendarDays size={28} /><span>{isArabic ? "مساحة لصورة خبر معتمدة" : "Approved news image slot"}</span></span>}
        <span className="public-featured-badge">{isArabic ? "خبر مميز" : "FEATURED STORY"}</span>
      </Link>
      <div className="public-featured-copy">
        <p className="public-eyebrow">{isArabic ? "من أخبار النادي" : "CLUB NEWS"}</p>
        <h3><Link to={`/news/${encodeURIComponent(item.slug)}`}>{title}</Link></h3>
        {localized(item, lang, "summary") && <p>{localized(item, lang, "summary")}</p>}
        <div className="public-featured-footer">
          {item.published_at && <small><CalendarDays size={14} />{formatDate(item.published_at, lang)}</small>}
          <Link to={`/news/${encodeURIComponent(item.slug)}`}>{isArabic ? "اقرأ الخبر" : "Read story"}<ArrowLeft size={15} /></Link>
        </div>
      </div>
    </article>
  );
}

function FeaturedMatchCard({ item, lang, loading, error }: { item?: PublicContentItem; lang: Language; loading: boolean; error: boolean }) {
  const isArabic = lang === "ar";
  if (!item) {
    return (
      <article className="public-featured-match public-featured-empty">
        <div className="public-match-empty-mark"><Trophy size={26} /></div>
        <span className="public-eyebrow">{isArabic ? "مباريات النادي" : "CLUB FIXTURES"}</span>
        <h3>{loading ? labels[lang].loading : error ? labels[lang].error : isArabic ? "لا توجد مباراة منشورة حالياً" : "No published fixtures yet"}</h3>
        {loading ? <LoadingSkeleton /> : !error && <p>{isArabic ? "ستظهر مواعيد المباريات ونتائجها هنا بعد اعتمادها." : "Approved fixtures and results will appear here."}</p>}
        <Link to="/matches">{isArabic ? "كل المباريات" : "All matches"}<ArrowLeft size={15} /></Link>
      </article>
    );
  }
  const hasScore = item.home_score !== null && item.away_score !== null;
  const isUpcoming = Boolean(item.event_date && new Date(item.event_date).getTime() > Date.now() && !hasScore);
  const clubValue = hasScore ? String(item.home_score) : "—";
  const opponentValue = hasScore ? String(item.away_score) : "—";
  return (
    <article className="public-featured-match">
      <div className="public-match-topline">
        <span className="public-eyebrow">{isArabic ? "موعد النادي" : "CLUB FIXTURE"}</span>
        <span className={`public-match-status ${isUpcoming ? "is-upcoming" : ""}`}>
          {isUpcoming ? (isArabic ? "قادمة" : "UPCOMING") : hasScore ? (isArabic ? "النتيجة" : "RESULT") : (isArabic ? "مباراة" : "FIXTURE")}
        </span>
      </div>
      {item.competition && <p className="public-match-competition">{item.competition}</p>}
      <div className="public-match-versus">
        <div className="public-match-team">
          <img src="/club-logo.jpg" alt="" />
          <strong>{isArabic ? "نادي سراقب" : "Saraqeb SC"}</strong>
        </div>
        <strong className={`public-match-score ${hasScore ? "has-score" : ""}`}>{hasScore ? `${clubValue} : ${opponentValue}` : <span dir="ltr">VS</span>}</strong>
        <div className="public-match-team">
          <span className="public-opponent-mark" aria-hidden="true">{item.opponent.trim().slice(0, 1) || "?"}</span>
          <strong>{item.opponent || (isArabic ? "المنافس" : "Opponent")}</strong>
        </div>
      </div>
      <div className="public-match-details">
        {item.event_date && <span><CalendarDays size={15} />{formatDate(item.event_date, lang)}</span>}
        {item.venue && <span><MapPin size={15} />{item.venue}</span>}
      </div>
      <Link className="public-match-link" to={`/matches/${encodeURIComponent(item.slug)}`}>{isArabic ? "تفاصيل المباراة" : "Match details"}<ArrowLeft size={15} /></Link>
    </article>
  );
}

function PublicRequestForm({ lang, kind }: { lang: Language; kind: "contact" | "academy" }) {
  const text = labels[lang];
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setMessage("");
    setError("");
    setSending(true);
    try {
      await publicApi.post("/public/submissions/", {
        kind,
        name: String(formData.get("name") ?? "").trim(),
        email: String(formData.get("email") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim(),
        subject: String(formData.get("subject") ?? "").trim(),
        message: String(formData.get("message") ?? "").trim(),
        age: formData.get("age") ? Number(formData.get("age")) : null,
        sport: String(formData.get("sport") ?? "").trim(),
        privacy_consent: formData.get("privacy_consent") === "on",
        website: String(formData.get("website") ?? ""),
      });
      form.reset();
      setMessage(text.sent);
    } catch {
      setError(text.sendError);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="public-form" onSubmit={submit}>
      <label>{text.name}<input name="name" autoComplete="name" required maxLength={120} /></label>
      {kind === "contact" && <label>{text.subject}<input name="subject" maxLength={160} /></label>}
      {kind === "academy" && (
        <div className="public-form-row">
          <label>{text.age}<input name="age" type="number" min="5" max="90" /></label>
          <label>{text.sport}<input name="sport" maxLength={80} /></label>
        </div>
      )}
      <div className="public-form-row">
        {kind === "contact" && <label>{text.email}<input name="email" type="email" autoComplete="email" maxLength={254} /></label>}
        <label>{text.phone}<input name="phone" type="tel" autoComplete="tel" maxLength={30} required={kind === "academy"} /></label>
      </div>
      <label>{text.message}<textarea name="message" rows={5} required maxLength={3000} /></label>
      <label className="public-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className="public-consent"><input name="privacy_consent" type="checkbox" required /><span>{text.consent}</span></label>
      <p className="public-privacy"><ShieldCheck size={15} />{text.privacy}</p>
      {message && <p className="public-success" role="status">{message}</p>}
      {error && <p className="public-error" role="alert">{error}</p>}
      <button className="public-button public-button-primary" disabled={sending}>{sending ? text.loading : text.send}<ArrowLeft size={16} /></button>
    </form>
  );
}

export default function PublicSite() {
  const location = useLocation();
  const [lang, setLang] = useState<Language>(() => localStorage.getItem("sportix_public_language") === "en" ? "en" : "ar");
  const [theme, setTheme] = useState<"light" | "dark">(() => localStorage.getItem("sportix_theme_v2") === "dark" ? "dark" : "light");
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const text = labels[lang];
  const pathParts = location.pathname.split("/").filter(Boolean);
  const section = pathParts[0] ?? "home";
  const slug = pathParts[1];
  const pageKind = sectionKinds[section];
  const isHome = section === "home";
  const isAbout = section === "about";
  const isContact = section === "contact";
  const isJoin = section === "join" && !slug;
  const isNews = section === "news";
  const sectionTitle: Record<string, string> = {
    home: text.official,
    about: text.about,
    news: text.latest,
    matches: text.matches,
    teams: text.teams,
    players: text.players,
    achievements: text.achievements,
    gallery: text.gallery,
    sponsors: text.partners,
    pages: text.pages,
    join: text.academyTitle,
    contact: text.contact,
  };
  const { data: siteData } = useQuery({
    queryKey: ["public-site-settings"],
    queryFn: async () => (await publicApi.get<PublicSiteSettings>("/public/site/")).data,
  });
  const site = siteData ?? emptySite;
  const { data: content = [], isLoading, isError } = useQuery({
    queryKey: ["public-content-page", section, slug],
    queryFn: async () => {
      if (slug) {
        return (await publicApi.get<PublicContentItem>(`/public/content/${encodeURIComponent(slug)}/`)).data;
      }
      if (isHome) {
        const kinds: ContentKind[] = ["news", "announcement", "match", "team", "player", "achievement", "gallery", "sponsor", "academy", "page"];
        return fetchContent(kinds);
      }
      if (isNews) {
        return fetchContent(["news", "announcement"]);
      }
      return pageKind ? fetchContent(pageKind) : [];
    },
  });
  const contentItems = useMemo(() => Array.isArray(content) ? content : [content], [content]);
  const contentByKind = useMemo(() => {
    const groups: Partial<Record<ContentKind, PublicContentItem[]>> = {};
    for (const item of contentItems) {
      groups[item.kind] = [...(groups[item.kind] ?? []), item];
    }
    return groups;
  }, [contentItems]);
  const detail = slug ? contentItems[0] : undefined;
  const newsItems = [...(contentByKind.news ?? []), ...(contentByKind.announcement ?? [])]
    .sort((left, right) => new Date(right.published_at).getTime() - new Date(left.published_at).getTime());
  const featuredNews = newsItems.find((item) => item.is_featured) ?? newsItems[0];
  const matches = contentByKind.match ?? [];
  const upcomingMatches = matches
    .filter((item) => item.event_date && new Date(item.event_date).getTime() > Date.now())
    .sort((left, right) => new Date(left.event_date ?? 0).getTime() - new Date(right.event_date ?? 0).getTime());
  const featuredMatch = upcomingMatches.find((item) => item.is_featured)
    ?? upcomingMatches[0]
    ?? matches.find((item) => item.is_featured)
    ?? matches[0];
  const completedMatches = matches.filter((item) => item.home_score !== null && item.away_score !== null);
  const wins = completedMatches.filter((item) => Number(item.home_score) > Number(item.away_score)).length;
  const draws = completedMatches.filter((item) => item.home_score === item.away_score).length;
  const losses = completedMatches.filter((item) => Number(item.home_score) < Number(item.away_score)).length;
  const goalsScored = completedMatches.reduce((total, item) => total + Number(item.home_score), 0);
  const goalsConceded = completedMatches.reduce((total, item) => total + Number(item.away_score), 0);
  const publicStats = [
    { label: lang === "ar" ? "مباريات بنتيجة منشورة" : "Published results", value: completedMatches.length, icon: CalendarDays, tone: "blue" as const },
    { label: lang === "ar" ? "انتصارات" : "Wins", value: wins, icon: Trophy, tone: "gold" as const },
    { label: lang === "ar" ? "تعادلات" : "Draws", value: draws, icon: Activity, tone: "blue" as const },
    { label: lang === "ar" ? "خسائر" : "Losses", value: losses, icon: HeartPulse, tone: "red" as const },
    { label: lang === "ar" ? "أهداف النادي" : "Club goals", value: goalsScored, icon: Award, tone: "red" as const },
    { label: lang === "ar" ? "أهداف في مرمى النادي" : "Goals conceded", value: goalsConceded, icon: HeartPulse, tone: "blue" as const },
  ];
  const quickActions = [
    { href: "/matches", icon: Trophy, label: lang === "ar" ? "المباريات" : "Matches", detail: lang === "ar" ? "المواعيد والنتائج" : "Fixtures and results" },
    { href: "/news", icon: CalendarDays, label: lang === "ar" ? "الأخبار" : "News", detail: lang === "ar" ? "آخر أخبار النادي" : "The latest from the club" },
    { href: "/teams", icon: Users, label: lang === "ar" ? "الفرق" : "Teams", detail: lang === "ar" ? "فرق النادي" : "Club teams" },
    { href: "/players", icon: HeartPulse, label: lang === "ar" ? "اللاعبون" : "Players", detail: lang === "ar" ? "الملفات المعتمدة للنشر" : "Approved public profiles" },
    { href: "/achievements", icon: Award, label: lang === "ar" ? "الإنجازات" : "Achievements", detail: lang === "ar" ? "البطولات المنشورة" : "Published achievements" },
    { href: "/about", icon: Globe2, label: lang === "ar" ? "عن النادي" : "About", detail: lang === "ar" ? "هوية النادي ورسالته" : "Club identity and mission" },
  ];
  const activeTitle = detail ? localized(detail, lang, "seo_title") || localized(detail, lang, "title") : sectionTitle[section] || text.website;
  const activeDescription = detail
    ? localized(detail, lang, "seo_description") || localized(detail, lang, "summary") || text.clubDescription
    : isAbout ? (lang === "ar" ? site.about_ar : site.about_en) || text.clubDescription : text.clubDescription;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    localStorage.setItem("sportix_public_language", lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("sportix_theme_v2", theme);
  }, [theme]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const updateHeader = () => {
      const next = window.scrollY > 24;
      setHeaderScrolled((current) => current === next ? current : next);
    };
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });
    return () => window.removeEventListener("scroll", updateHeader);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll(".public-section, .public-about-strip, .public-academy-cta, .public-page-frame, .public-quick-actions, .public-home-highlights, .public-club-statistics").forEach((element) => {
      element.classList.add("reveal-on-scroll");
      observer.observe(element);
    });
    return () => observer.disconnect();
  }, [contentItems.length, location.pathname]);

  useEffect(() => () => {
    document.documentElement.lang = "ar";
    document.documentElement.dir = "rtl";
  }, []);

  function sectionBlock(title: string, kind: ContentKind, icon: React.ReactNode, href: string) {
    const items = kind === "news"
      ? [...(contentByKind.news ?? []), ...(contentByKind.announcement ?? [])]
        .sort((left, right) => new Date(right.published_at).getTime() - new Date(left.published_at).getTime())
      : contentByKind[kind] ?? [];
    return (
      <section className="public-section" key={kind}>
        <SectionHeader
          eyebrow={text.official}
          title={title}
          icon={icon}
          action={<Link to={href}>{text.more}<ArrowLeft size={16} /></Link>}
        />
        <ContentGrid items={items} lang={lang} empty={text.empty} loading={isLoading} error={isError} />
      </section>
    );
  }

  const title = `${activeTitle} | ${lang === "ar" ? site.club_name_ar : site.club_name_en}`;

  return (
    <div className={`public-site public-theme-${theme}`} dir={lang === "ar" ? "rtl" : "ltr"}>
      <MetaTags title={title} description={activeDescription} />
      {site.is_demo && <aside className="public-demo-banner" role="note"><ShieldCheck size={15} />{lang === "ar" ? "تنبيه: هذه بيانات تجريبية وليست معلومات رسمية للنادي." : "Demo content — not official club information."}</aside>}
      <header className={`public-header ${headerScrolled ? "scrolled" : ""}`}>
        <Link className="public-brand" to="/">
          <img src="/club-logo.jpg" alt={lang === "ar" ? "شعار نادي سراقب الرياضي" : "Saraqeb Sporting Club logo"} />
          <span><strong>{lang === "ar" ? site.club_name_ar : site.club_name_en}</strong><small>SARAQEB SPORTING CLUB</small></span>
        </Link>
        <button className="public-menu-toggle" aria-label={lang === "ar" ? (menuOpen ? "إغلاق القائمة" : "فتح القائمة") : (menuOpen ? "Close menu" : "Open menu")} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav className={`public-nav ${menuOpen ? "open" : ""}`}>
          {text.nav.map(([label, href]) => <Link key={href} to={href} className={location.pathname === href || (href !== "/" && location.pathname.startsWith(`${href}/`)) ? "active" : ""} onClick={() => setMenuOpen(false)}>{label}</Link>)}
          <Link className="public-login-link" to="/login" onClick={() => setMenuOpen(false)}><ShieldCheck size={15} />{text.login}</Link>
        </nav>
        <div className="public-tools">
          <button className="public-icon-button" onClick={() => setLang((current) => current === "ar" ? "en" : "ar")} aria-label={lang === "ar" ? "تغيير اللغة" : "Change language"}><Globe2 size={17} /><span>{lang === "ar" ? "EN" : "عربي"}</span></button>
          <button className="public-icon-button" onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")} aria-label={lang === "ar" ? "تبديل الوضع الليلي" : "Toggle theme"}>{theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}</button>
        </div>
      </header>

      <main className="public-main">
        {isHome && (
          <>
            <section className="public-hero">
              {site.hero_image
                ? <img className="public-hero-image" src={site.hero_image} alt="" fetchPriority="high" />
                : <div className="public-hero-art" aria-hidden="true"><span /><span /><span /></div>}
              <div className="public-hero-shade" />
              {!site.hero_image && <span className="public-hero-image-note">{lang === "ar" ? "مساحة لصورة رياضية معتمدة من النادي" : "Club-approved sports image placeholder"}</span>}
              <div className="public-hero-content">
                <img className="public-hero-logo" src="/club-logo.jpg" alt={lang === "ar" ? "شعار نادي سراقب الرياضي" : "Saraqeb Sporting Club logo"} />
                <p className="public-eyebrow">{text.official}</p>
                <h1>{lang === "ar" ? site.club_name_ar : site.club_name_en}</h1>
                <p className="public-english-name" dir="ltr">SARAQEB SPORTING CLUB</p>
                <p className="public-hero-description">{(lang === "ar" ? site.tagline_ar : site.tagline_en) || text.clubDescription}</p>
                <div className="public-hero-actions">
                  <Link className="public-button public-button-primary" to="/about">{text.explore}<ArrowLeft size={17} /></Link>
                  <Link className="public-button public-button-glass" to="/contact">{text.contact}</Link>
                </div>
                <span className="public-platform-name"><ShieldCheck size={15} />SPORTIX AI · {text.official}</span>
              </div>
              <a className="public-hero-scroll" href="#club-content"><ChevronDown size={20} /></a>
            </section>
            <div id="club-content">
              {isError && !contentItems.length && <FeedbackState kind="error" className="public-home-error">{text.error}</FeedbackState>}
              <section className="public-quick-actions" aria-label={lang === "ar" ? "استكشف النادي" : "Explore the club"}>
                <SectionHeader eyebrow={lang === "ar" ? "كل ما يهمك عن النادي" : "CLUB DIRECTORY"} title={lang === "ar" ? "استكشف النادي" : "Explore the club"} />
                <div className="public-quick-grid">
                  {quickActions.map((action) => <QuickActionCard key={action.href} {...action} />)}
                </div>
              </section>
              <section className="public-home-highlights">
                <SectionHeader
                  eyebrow={lang === "ar" ? "أبرز المستجدات" : "LATEST FROM THE CLUB"}
                  title={lang === "ar" ? "المشهد الرياضي" : "The club's latest"}
                  icon={<Activity size={20} />}
                />
                <div className="public-highlight-grid">
                          <FeaturedMatchCard item={featuredMatch} lang={lang} loading={isLoading} error={isError} />
                          <FeaturedNewsCard item={featuredNews} lang={lang} loading={isLoading} error={isError} />
                </div>
              </section>
              <section className="public-club-statistics">
                <SectionHeader
                  eyebrow={lang === "ar" ? "من النتائج المنشورة فقط" : "PUBLISHED RESULTS ONLY"}
                  title={lang === "ar" ? "أرقام النادي" : "Club statistics"}
                />
                {isLoading ? (
                  <FeedbackState kind="loading" className="public-empty"><span>{text.loading}</span><LoadingSkeleton /></FeedbackState>
                ) : isError && !contentItems.length ? (
                  <FeedbackState className="public-empty">{text.error}</FeedbackState>
                ) : completedMatches.length ? (
                  <>
                    <div className="public-stat-grid">
                      {publicStats.map((stat) => <StatCard key={stat.label} {...stat} className="public-stat-card" />)}
                    </div>
                    <p className="public-stats-note">{lang === "ar" ? "الإحصاءات محسوبة من المباريات المنشورة ذات النتائج المعتمدة، وقد لا تمثل موسماً كاملاً." : "Statistics are calculated from published matches with recorded results and may not represent a complete season."}</p>
                  </>
                ) : (
                  <FeedbackState className="public-empty">{lang === "ar" ? "ستظهر إحصاءات النادي هنا عند نشر نتائج مباريات معتمدة." : "Club statistics will appear here when approved match results are published."}</FeedbackState>
                )}
              </section>
              <section className="public-about-strip">
                <div><p className="public-eyebrow">{text.about}</p><h2>{lang === "ar" ? site.club_name_ar : site.club_name_en}</h2></div>
                <p>{(lang === "ar" ? site.about_ar : site.about_en) || text.clubDescription}</p>
                <Link to="/about">{text.read}<ArrowLeft size={16} /></Link>
              </section>
              {sectionBlock(text.latest, "news", <CalendarDays />, "/news")}
              {sectionBlock(text.matches, "match", <Trophy />, "/matches")}
              {sectionBlock(text.teams, "team", <Users />, "/teams")}
              {sectionBlock(text.players, "player", <HeartPulse />, "/players")}
              {sectionBlock(text.achievements, "achievement", <Award />, "/achievements")}
              {sectionBlock(text.gallery, "gallery", <Camera />, "/gallery")}
              {sectionBlock(text.partners, "sponsor", <ShieldCheck />, "/sponsors")}
              {contentByKind.page?.length ? sectionBlock(text.pages, "page", <Globe2 />, "/pages") : null}
              <section className="public-academy-cta">
                <div><p className="public-eyebrow">{text.academyTitle}</p><h2>{text.explore}</h2></div>
                <Link className="public-button public-button-primary" to="/join">{text.joinForm}<ArrowLeft size={16} /></Link>
              </section>
            </div>
          </>
        )}

        {isAbout && (
          <PublicPageFrame title={text.about} subtitle={(lang === "ar" ? site.tagline_ar : site.tagline_en) || text.clubDescription} lang={lang}>
            <div className="public-about-intro"><img src="/club-logo.jpg" alt={lang === "ar" ? "شعار النادي الرسمي" : "Official club logo"} /><p>{(lang === "ar" ? site.about_ar : site.about_en) || text.clubDescription}</p></div>
            <div className="public-info-grid">
              {([[text.history, site.history_ar, site.history_en], [text.vision, site.vision_ar, site.vision_en], [text.mission, site.mission_ar, site.mission_en], [text.goals, site.goals_ar, site.goals_en], [text.values, site.values_ar, site.values_en]] as const).map(([heading, ar, en]) => (
                <article className="public-info-card" key={heading}><h2>{heading}</h2><p>{lang === "ar" ? ar || text.empty : en || text.empty}</p></article>
              ))}
            </div>
          </PublicPageFrame>
        )}

        {isContact && (
          <PublicPageFrame title={text.contact} subtitle={text.clubDescription} lang={lang}>
            <div className="public-contact-layout">
              <div className="public-contact-details">
                <h2>{text.contact}</h2>
                {site.contact_phone && <a href={`tel:${site.contact_phone}`}><Phone />{site.contact_phone}</a>}
                {site.contact_email && <a href={`mailto:${site.contact_email}`}><Mail />{site.contact_email}</a>}
                <p><MapPin />{(lang === "ar" ? site.address_ar : site.address_en) || text.noAddress}</p>
                {site.location_url && <a className="public-button public-button-secondary" href={site.location_url} target="_blank" rel="noreferrer">{lang === "ar" ? "عرض الموقع" : "Open map"}<ArrowUpRight size={15} /></a>}
                <div className="public-social-links">{site.facebook_url && <a href={site.facebook_url} target="_blank" rel="noreferrer">Facebook</a>}{site.instagram_url && <a href={site.instagram_url} target="_blank" rel="noreferrer">Instagram</a>}{site.youtube_url && <a href={site.youtube_url} target="_blank" rel="noreferrer">YouTube</a>}</div>
              </div>
              <div className="public-form-card"><h2>{text.contactForm}</h2><PublicRequestForm lang={lang} kind="contact" /></div>
            </div>
          </PublicPageFrame>
        )}

        {isJoin && (
          <PublicPageFrame title={text.academyTitle} subtitle={text.clubDescription} lang={lang}>
            <ContentGrid items={contentByKind.academy ?? []} lang={lang} empty={text.empty} />
            <div className="public-form-card public-join-form"><h2>{text.joinForm}</h2><PublicRequestForm lang={lang} kind="academy" /></div>
          </PublicPageFrame>
        )}

        {!isHome && !isAbout && !isContact && !isJoin && (isLoading || isError || pageKind || slug) && (
          <PublicPageFrame title={activeTitle} subtitle={slug ? localized(detail ?? contentItems[0], lang, "summary") : text.search} lang={lang}>
            {isLoading ? <p className="public-empty">{text.loading}</p> : isError ? <p className="public-error" role="alert">{text.error}</p> : slug && detail ? (
              <article className="public-article">
                {detail.image && <img className="public-article-image" src={detail.image} alt="" />}
                <p className="public-date">{formatDate(detail.published_at, lang)}</p>
                <h2>{localized(detail, lang, "title")}</h2>
                {detail.kind === "match" && <div className="match-meta"><p>{detail.opponent}</p>{detail.home_score !== null && detail.away_score !== null && <strong className="match-score">{detail.home_score} <span>—</span> {detail.away_score}</strong>}{detail.competition && <small>{text.competition}: {detail.competition}</small>}{detail.event_date && <small>{text.date}: {formatDate(detail.event_date, lang)}</small>}{detail.venue && <small>{text.venue}: {detail.venue}</small>}</div>}
                <div className="public-article-body">{localized(detail, lang, "body") || localized(detail, lang, "summary")}</div>
                {detail.video_url && <a className="public-button public-button-secondary" href={detail.video_url} target="_blank" rel="noreferrer">{text.watch}<ArrowUpRight size={15} /></a>}
              </article>
            ) : <ContentGrid items={contentItems} lang={lang} empty={text.empty} />}
          </PublicPageFrame>
        )}

        {!isHome && !isAbout && !isContact && !isJoin && !pageKind && !slug && section !== "home" && (
          <PublicPageFrame title={text.website} subtitle={text.clubDescription} lang={lang}><p className="public-empty">{text.empty}</p></PublicPageFrame>
        )}
      </main>

      <footer className="public-footer">
        <div className="public-footer-brand"><img src="/club-logo.jpg" alt="" /><div><strong>{lang === "ar" ? site.club_name_ar : site.club_name_en}</strong><span>SARAQEB SPORTING CLUB</span></div></div>
        <nav>{text.nav.map(([label, href]) => <Link key={href} to={href}>{label}</Link>)}<Link to="/login">{text.login}</Link></nav>
        <div className="public-footer-bottom"><span>© {new Date().getFullYear()} {lang === "ar" ? site.club_name_ar : site.club_name_en}</span><span>SPORTIX AI · Club Management Platform</span></div>
      </footer>
      <BottomNavigation
        className="public-mobile-nav"
        ariaLabel={lang === "ar" ? "التنقل الرئيسي" : "Main navigation"}
        items={[
          { href: "/", icon: Globe2, label: lang === "ar" ? "الرئيسية" : "Home" },
          { href: "/matches", icon: Trophy, label: lang === "ar" ? "المباريات" : "Matches" },
          { href: "/news", icon: CalendarDays, label: lang === "ar" ? "الأخبار" : "News" },
          { href: "/teams", icon: Users, label: lang === "ar" ? "النادي" : "Club" },
          { href: "/contact", icon: Mail, label: lang === "ar" ? "تواصل" : "Contact" },
        ].map((item) => ({
          ...item,
          active: item.href === "/" ? location.pathname === "/" : location.pathname.startsWith(item.href),
        }))}
      />
    </div>
  );
}

function PublicPageFrame({ title, subtitle, lang, children }: { title: string; subtitle: string; lang: Language; children: ReactNode }) {
  return (
    <section className="public-page-frame">
      <header className="public-page-heading"><p className="public-eyebrow">{labels[lang].official}</p><h1>{title}</h1><p>{subtitle}</p></header>
      {children}
    </section>
  );
}
