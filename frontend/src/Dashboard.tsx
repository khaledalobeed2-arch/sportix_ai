import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import { api } from "./api";
import { Activity, ClipboardList, HeartPulse, ShieldCheck, Trophy, Users } from "lucide-react";
import FeedbackState from "./components/FeedbackState";
import LoadingSkeleton from "./components/LoadingSkeleton";
import StatCard from "./components/StatCard";

type DashboardData = {
  players_total: number;
  players_active: number;
  players_injured: number;
  upcoming_matches: number;
  upcoming_training: number;
  expiring_contracts: number;
  revenue: number | null;
  expenses: number | null;
  financial_access: boolean;
  training_series: { month: string; sessions: number; average_load: number | null }[];
  training_summary: { total_sessions: number; average_load: number | null };
  recent_activity: { action: string; object_name: string; created_at: string }[];
};

export default function Dashboard() {
  const { data, isLoading, error } = useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: async () => (await api.get("/dashboard/")).data,
  });

  const stats = [
    { label: "إجمالي اللاعبين", value: data?.players_total ?? "-", icon: Users, tone: "blue" as const },
    { label: "اللاعبون النشطون", value: data?.players_active ?? "-", icon: Activity, tone: "gold" as const },
    { label: "اللاعبون المصابون", value: data?.players_injured ?? "-", icon: HeartPulse, tone: "red" as const },
    { label: "المباريات القادمة", value: data?.upcoming_matches ?? "-", icon: Trophy, tone: "blue" as const },
    { label: "التدريبات القادمة", value: data?.upcoming_training ?? "-", icon: ClipboardList, tone: "gold" as const },
    { label: "عقود تنتهي قريباً", value: data?.expiring_contracts ?? "-", icon: ShieldCheck, tone: "red" as const },
  ];
  const chartData = (data?.training_series ?? []).map((item) => ({
    ...item,
    month: new Date(item.month).toLocaleDateString("ar", { month: "short", year: "2-digit" }),
  }));
  const activeTrainingMonths = (data?.training_series ?? []).filter((item) => item.sessions > 0).length;
  const recentActivity = data?.recent_activity ?? [];

  return (
    <div className="dashboard">
      <div className="page-heading">
        <div><p className="eyebrow">نظرة عامة</p><h1>لوحة التحكم</h1></div>
        <div className="heading-actions">
          <Link className="secondary-button" to="/app/reports">تصدير التقرير</Link>
          <Link className="primary-button" to="/app/players" state={{ createRecord: true }}>+ إضافة لاعب</Link>
        </div>
      </div>

      {isLoading ? (
        <FeedbackState kind="loading" className="glass"><span>جاري تحميل بيانات النادي...</span><LoadingSkeleton /></FeedbackState>
      ) : error ? (
        <FeedbackState kind="error" className="glass">تعذر تحميل بيانات لوحة التحكم. تحقق من اتصال API وصلاحية الحساب.</FeedbackState>
      ) : (
        <div className="stats-grid">
          {stats.map((stat) => {
            return <StatCard key={stat.label} label={stat.label} value={stat.value} icon={stat.icon} tone={stat.tone} />;
          })}
        </div>
      )}

      {data && !error && (
        <div className="training-insights">
          <article className="glass"><span>إجمالي الجلسات · 6 أشهر</span><strong>{data.training_summary.total_sessions}</strong></article>
          <article className="glass"><span>متوسط الجلسات شهرياً</span><strong>{(data.training_summary.total_sessions / 6).toLocaleString("ar", { maximumFractionDigits: 1 })}</strong></article>
          <article className="glass"><span>متوسط الحمل المسجل</span><strong>{data.training_summary.average_load === null ? "لا توجد بيانات" : Number(data.training_summary.average_load).toLocaleString("ar", { maximumFractionDigits: 1 })}</strong></article>
        </div>
      )}

      <div className="dashboard-grid">
        <article className="chart-card glass">
          <div className="card-heading"><div><p>عدد الجلسات المسجلة شهرياً</p><h2>النشاط التدريبي خلال 6 أشهر</h2></div></div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="4 4" opacity={0.12} /><XAxis dataKey="month" /><YAxis /><Tooltip />
                <Line type="monotone" dataKey="sessions" name="عدد الحصص" stroke="#2e73d2" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {activeTrainingMonths < 2 && <p className="chart-data-note">{activeTrainingMonths === 0 ? "لا توجد جلسات مسجلة خلال هذه الفترة بعد." : "تظهر البيانات المسجلة في شهر واحد فقط؛ سجّل جلسات الأشهر الأخرى لعرض اتجاه ومقارنة أوضح."}</p>}
        </article>

        <article className="chart-card glass">
          <div className="card-heading"><div><p>من الجلسات المسجلة</p><h2>متوسط الحمل التدريبي</h2></div></div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="4 4" opacity={0.12} /><XAxis dataKey="month" /><YAxis /><Tooltip />
                <Bar dataKey="average_load" name="متوسط الحمل" fill="#c9a52f" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </div>

      <div className="bottom-grid">
        <article className="glass activity-card">
          <div className="card-heading"><h2>آخر العمليات الإدارية</h2><Link to="/app/audit">عرض الكل</Link></div>
          {recentActivity.length ? recentActivity.map((item, index) => (
            <div className="activity-row" key={`${item.created_at}-${index}`}>
              <span className={`activity-dot dot-${index % 3}`} />
              <div><strong>{item.action} · {item.object_name}</strong><small>{new Date(item.created_at).toLocaleString("ar")}</small></div>
            </div>
          )) : <p className="empty-activity">لا توجد عمليات مدققة حديثاً.</p>}
        </article>
        <article className="glass finance-card">
          <div className="card-heading"><h2>ملخص مالي</h2></div>
          {data?.financial_access ? (
            <div className="finance-values">
              <div><span>الإيرادات</span><strong>{Number(data.revenue ?? 0).toLocaleString("ar-SY")} ل.س</strong></div>
              <div><span>المصروفات</span><strong>{Number(data.expenses ?? 0).toLocaleString("ar-SY")} ل.س</strong></div>
            </div>
          ) : <p>لا تتوفر صلاحية عرض البيانات المالية.</p>}
        </article>
      </div>
    </div>
  );
}
