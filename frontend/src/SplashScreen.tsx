import { useEffect, useState } from "react";
import { Activity, ShieldCheck } from "lucide-react";

export default function SplashScreen() {
  const [logoUnavailable, setLogoUnavailable] = useState(false);
  const language = localStorage.getItem("sportix_public_language") === "en" ? "en" : "ar";
  const isArabic = language === "ar";

  useEffect(() => {
    const savedTheme = localStorage.getItem("sportix_theme_v2");
    if (savedTheme === "light" || savedTheme === "dark") {
      document.documentElement.dataset.theme = savedTheme;
    }
  }, []);

  return (
    <main className="splash-screen" lang={language} dir={isArabic ? "rtl" : "ltr"} aria-label="SPORTIX AI welcome">
      <div className="splash-light splash-light-one" />
      <div className="splash-light splash-light-two" />
      <div className="splash-card">
        <div className="splash-logo-wrap">
          {!logoUnavailable && (
            <img
              className="splash-logo"
              src="/club-logo.jpg"
              alt={isArabic ? "شعار نادي سراقب الرياضي" : "Saraqeb Sporting Club logo"}
              onError={() => setLogoUnavailable(true)}
            />
          )}
          {logoUnavailable && <p className="splash-logo-error">{isArabic ? "تعذر تحميل شعار النادي الرسمي" : "The official club logo could not be loaded."}</p>}
        </div>
        <p className="splash-eyebrow">{isArabic ? "نظام إدارة النادي الرياضي" : "CLUB MANAGEMENT SYSTEM"}</p>
        <h1 className="splash-club-name">{isArabic ? "نادي سراقب الرياضي" : "SARAQEB SPORTING CLUB"}</h1>
        <p className="splash-club-name-en" dir="ltr">SARAQEB SPORTING CLUB</p>
        <div className="splash-divider"><span /><Activity size={17} /><span /></div>
        <p className="splash-platform"><ShieldCheck size={18} /><span>SPORTIX AI</span></p>
        <p className="splash-platform-caption">{isArabic ? "منصة الإدارة الذكية للنادي" : "SMART CLUB MANAGEMENT PLATFORM"}</p>
        <div className="splash-loader" role="status" aria-label={isArabic ? "جارٍ التحضير" : "Loading"}><span /></div>
      </div>
      <span className="splash-copyright">SARAQEB SPORTING CLUB · SPORTIX AI</span>
    </main>
  );
}
