import { FormEvent, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  ArrowUpRight, Eye, FilePlus2, Inbox, Pencil, Plus, Save, Settings2, Trash2, X,
} from "lucide-react";
import { api } from "./api";

type CmsContent = {
  id: number;
  kind: string;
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
  status: "draft" | "pending_review" | "published" | "archived";
  publish_at: string | null;
  is_featured: boolean;
  sort_order: number;
  consent_confirmed: boolean;
};

type CmsPreview = {
  kind: string;
  title_ar: string;
  title_en: string;
  summary_ar: string;
  summary_en: string;
  body_ar: string;
  body_en: string;
  image: string;
};

type SiteSettings = {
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

type Submission = {
  id: number;
  kind: "contact" | "academy";
  name: string;
  email: string;
  phone: string;
  age: number | null;
  sport: string;
  subject: string;
  message: string;
  internal_notes: string;
  privacy_consent: boolean;
  status: "new" | "reviewing" | "contacted" | "closed";
  created_at: string;
};

const kindOptions = [
  ["news", "خبر"],
  ["announcement", "إعلان"],
  ["match", "مباراة"],
  ["team", "فريق"],
  ["player", "ملف لاعب بموافقة النشر"],
  ["achievement", "إنجاز"],
  ["gallery", "صورة أو معرض"],
  ["sponsor", "راعٍ أو شريك"],
  ["academy", "الأكاديمية"],
  ["page", "صفحة تعريفية"],
] as const;

const statusLabels = { draft: "مسودة", pending_review: "بانتظار الاعتماد", published: "منشور", archived: "مؤرشف" } as const;
const submissionStatuses = { new: "جديد", reviewing: "قيد المراجعة", contacted: "تم التواصل", closed: "مغلق" } as const;

function resultList<T>(data: { results?: T[] } | T[]) {
  return Array.isArray(data) ? data : data.results ?? [];
}

function localDateTime(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function FormField({ label, name, value = "", type = "text", required = false, maxLength }: {
  label: string;
  name: string;
  value?: string | number;
  type?: string;
  required?: boolean;
  maxLength?: number;
}) {
  return <label className="cms-field">{label}<input name={name} type={type} defaultValue={value} required={required} maxLength={maxLength} /></label>;
}

export default function CmsPage() {
  const [tab, setTab] = useState<"content" | "site" | "inbox">("content");
  const [editing, setEditing] = useState<CmsContent | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<CmsPreview | null>(null);
  const [submissionNotes, setSubmissionNotes] = useState<Record<number, string>>({});
  const queryClient = useQueryClient();
  const { data: currentUser } = useQuery<{ role: string }>({
    queryKey: ["current-user"],
    queryFn: async () => (await api.get("/auth/me/")).data,
  });
  const isContentEditor = currentUser?.role === "content_editor";
  const canManageSite = !isContentEditor;
  const contentsQuery = useQuery({
    queryKey: ["cms-content"],
    queryFn: async () => resultList<CmsContent>((await api.get("/cms/content/")).data),
    enabled: tab === "content",
  });
  const siteQuery = useQuery({
    queryKey: ["cms-site-settings"],
    queryFn: async () => (await api.get<SiteSettings>("/cms/site-settings/")).data,
    enabled: tab === "site",
  });
  const submissionsQuery = useQuery({
    queryKey: ["cms-submissions"],
    queryFn: async () => resultList<Submission>((await api.get("/cms/submissions/")).data),
    enabled: tab === "inbox",
  });

  useEffect(() => {
    const image = preview?.image;
    return () => {
      if (image?.startsWith("blob:")) URL.revokeObjectURL(image);
    };
  }, [preview?.image]);

  function startCreate() {
    setEditing(null);
    setError("");
    setFormOpen(true);
  }

  function startEdit(item: CmsContent) {
    setEditing(item);
    setError("");
    setFormOpen(true);
  }

  async function saveContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = new FormData();
    for (const [key, value] of formData.entries()) {
      if (key !== "image" || value instanceof File && value.size > 0) payload.append(key, value);
    }
    payload.set("is_featured", String(form.querySelector<HTMLInputElement>('input[name="is_featured"]')?.checked ?? false));
    payload.set("consent_confirmed", String(form.querySelector<HTMLInputElement>('input[name="consent_confirmed"]')?.checked ?? false));
    if (!String(formData.get("slug") ?? "").trim()) payload.delete("slug");
    if (!String(formData.get("publish_at") ?? "").trim()) payload.set("publish_at", "");
    setError("");
    try {
      if (editing) await api.patch(`/cms/content/${editing.id}/`, payload);
      else await api.post("/cms/content/", payload);
      await queryClient.invalidateQueries({ queryKey: ["cms-content"] });
      setFormOpen(false);
      setEditing(null);
      setMessage("تم حفظ المحتوى.");
    } catch (requestError: unknown) {
      const detail = isAxiosError(requestError) ? requestError.response?.data : null;
      setError(typeof detail === "string" ? detail : JSON.stringify(detail ?? "تعذر حفظ المحتوى."));
    }
  }

  async function deleteContent(id: number) {
    if (!window.confirm("هل تريد حذف هذا المحتوى نهائياً؟")) return;
    try {
      await api.delete(`/cms/content/${id}/`);
      await queryClient.invalidateQueries({ queryKey: ["cms-content"] });
      setMessage("تم حذف المحتوى.");
    } catch {
      setError("تعذر حذف المحتوى. تحقق من الصلاحيات ثم أعد المحاولة.");
    }
  }

  async function saveSiteSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = new FormData();
    for (const [key, value] of formData.entries()) {
      if (key !== "hero_image" || value instanceof File && value.size > 0) payload.append(key, value);
    }
    setError("");
    try {
      await api.put("/cms/site-settings/", payload);
      await queryClient.invalidateQueries({ queryKey: ["cms-site-settings", "public-site-settings"] });
      setMessage("تم تحديث معلومات الموقع.");
    } catch (requestError: unknown) {
      const detail = isAxiosError(requestError) ? requestError.response?.data : null;
      setError(typeof detail === "string" ? detail : JSON.stringify(detail ?? "تعذر حفظ إعدادات الموقع."));
    }
  }

  async function updateSubmission(submission: Submission, updates: Partial<Pick<Submission, "status" | "internal_notes">>) {
    try {
      await api.patch(`/cms/submissions/${submission.id}/`, updates);
      await queryClient.invalidateQueries({ queryKey: ["cms-submissions"] });
      if (updates.internal_notes !== undefined) setMessage("تم حفظ الملاحظة الداخلية.");
    } catch {
      setError("تعذر تحديث الطلب.");
    }
  }

  function previewForm(form: HTMLFormElement) {
    const formData = new FormData(form);
    const imageFile = formData.get("image");
    const image = imageFile instanceof File && imageFile.size > 0
      ? URL.createObjectURL(imageFile)
      : editing?.image ?? "";
    setPreview({
      kind: String(formData.get("kind") ?? "news"),
      title_ar: String(formData.get("title_ar") ?? ""),
      title_en: String(formData.get("title_en") ?? ""),
      summary_ar: String(formData.get("summary_ar") ?? ""),
      summary_en: String(formData.get("summary_en") ?? ""),
      body_ar: String(formData.get("body_ar") ?? ""),
      body_en: String(formData.get("body_en") ?? ""),
      image,
    });
  }

  return (
    <div className="cms-page">
      <div className="page-heading">
        <div><p className="eyebrow">SPORTIX AI · CMS</p><h1>إدارة الموقع الرسمي</h1></div>
        <a className="secondary-button" href="/" target="_blank" rel="noreferrer">فتح الموقع العام<ArrowUpRight size={16} /></a>
      </div>
      <aside className="cms-guide">
        <div className="cms-guide-icon"><FilePlus2 size={20} /></div>
        <div>
          <h2>ما معنى «إضافة محتوى»؟</h2>
          <p>من هنا يحدّث مسؤول النادي ما يراه زوار الموقع، دون تعديل الكود:</p>
          <ol>
            <li>اختر نوع المحتوى، مثل خبر أو مباراة أو فريق.</li>
            <li>أدخل عنواناً ونصاً بالعربية والإنجليزية، وأرفق صورة معتمدة عند توفرها.</li>
            <li>احفظه كمسودة للمراجعة، أو انشره الآن، أو حدد موعداً مستقبلياً.</li>
          </ol>
          <p className="cms-guide-note">بيانات العرض التجريبي موسومة بوضوح. لا تنشر ملف لاعب أو صورة قبل اعتمادها وموافقة صاحبها.</p>
        </div>
      </aside>
      <div className="cms-tabs" role="tablist">
        <button className={tab === "content" ? "active" : ""} onClick={() => setTab("content")} role="tab"><FilePlus2 size={17} />المحتوى</button>
        {canManageSite && <button className={tab === "site" ? "active" : ""} onClick={() => setTab("site")} role="tab"><Settings2 size={17} />معلومات الموقع</button>}
        {canManageSite && <button className={tab === "inbox" ? "active" : ""} onClick={() => setTab("inbox")} role="tab"><Inbox size={17} />الرسائل والانتساب</button>}
      </div>
      {message && <p className="cms-message" role="status">{message}<button onClick={() => setMessage("")} aria-label="إغلاق">×</button></p>}
      {error && <p className="cms-error" role="alert">{error}</p>}

      {tab === "content" && (
        <section className="cms-panel">
          <div className="cms-panel-heading"><div><h2>المحتوى المنشور والمسوّدات</h2><p>لا يظهر للزوار إلا المحتوى المنشور الذي حلّ موعد نشره.</p></div><button className="primary-button" onClick={startCreate}><Plus size={16} />إضافة محتوى</button></div>
          {contentsQuery.isError ? <p className="cms-error">تعذر تحميل المحتوى. يلزم حساب إدارة النادي.</p> : contentsQuery.isLoading ? <p className="public-empty">جارٍ تحميل المحتوى...</p> : (contentsQuery.data ?? []).length === 0 ? <p className="public-empty">لم تتم إضافة محتوى بعد.</p> : (
            <div className="cms-table-wrap"><table className="cms-table"><thead><tr><th>العنوان</th><th>النوع</th><th>الحالة</th><th>تاريخ النشر</th><th>إجراءات</th></tr></thead><tbody>
              {(contentsQuery.data ?? []).map((item: CmsContent) => <tr key={item.id}>
                <td data-label="العنوان">{item.title_ar}</td>
                <td data-label="النوع">{kindOptions.find(([value]) => value === item.kind)?.[1] ?? item.kind}</td>
                <td data-label="الحالة"><span className={`cms-status cms-status-${item.status}`}>{statusLabels[item.status]}</span></td>
                <td data-label="تاريخ النشر">{item.publish_at ? new Date(item.publish_at).toLocaleString("ar-SY") : "—"}</td>
                <td data-label="إجراءات" className="cms-row-actions"><button onClick={() => startEdit(item)} aria-label="تعديل"><Pencil size={15} /></button>{!isContentEditor && <button onClick={() => void deleteContent(item.id)} aria-label="حذف"><Trash2 size={15} /></button>}</td>
              </tr>)}
            </tbody></table></div>
          )}
        </section>
      )}

      {tab === "site" && (
        <section className="cms-panel">
          <div className="cms-panel-heading"><div><h2>هوية ومعلومات الموقع</h2><p>أدخل المعلومات الرسمية باللغتين. الحقول الفارغة لا تُعرض كحقائق للزوار.</p></div></div>
          {siteQuery.isError ? <p className="cms-error">تعذر تحميل الإعدادات. تحقق من صلاحيات إدارة المحتوى.</p> : siteQuery.isLoading || !siteQuery.data ? <p className="public-empty">جارٍ تحميل الإعدادات...</p> : (
            <form className="cms-form" onSubmit={saveSiteSettings}>
              <h3>اسم النادي والواجهة</h3>
              <div className="cms-form-grid">
                <FormField label="اسم النادي بالعربية" name="club_name_ar" value={siteQuery.data.club_name_ar} required />
                <FormField label="الاسم الإنجليزي" name="club_name_en" value={siteQuery.data.club_name_en} required />
                <FormField label="عبارة تعريفية بالعربية" name="tagline_ar" value={siteQuery.data.tagline_ar} />
                <FormField label="Tagline (English)" name="tagline_en" value={siteQuery.data.tagline_en} />
                <label className="cms-field cms-file-field">صورة الواجهة الرياضية<input type="file" name="hero_image" accept="image/jpeg,image/png,image/webp" />{siteQuery.data.hero_image && <img src={siteQuery.data.hero_image} alt="صورة الواجهة الحالية" loading="lazy" />}</label>
              </div>
              <h3>نبذة النادي باللغتين</h3>
              <div className="cms-form-grid">
                <label className="cms-field">نبذة بالعربية<textarea name="about_ar" defaultValue={siteQuery.data.about_ar} rows={4} /></label>
                <label className="cms-field">About (English)<textarea name="about_en" defaultValue={siteQuery.data.about_en} rows={4} /></label>
                <label className="cms-field">تاريخ النادي<textarea name="history_ar" defaultValue={siteQuery.data.history_ar} rows={4} /></label>
                <label className="cms-field">Club history<textarea name="history_en" defaultValue={siteQuery.data.history_en} rows={4} /></label>
                <label className="cms-field">الرؤية<textarea name="vision_ar" defaultValue={siteQuery.data.vision_ar} rows={3} /></label>
                <label className="cms-field">Vision<textarea name="vision_en" defaultValue={siteQuery.data.vision_en} rows={3} /></label>
                <label className="cms-field">الرسالة<textarea name="mission_ar" defaultValue={siteQuery.data.mission_ar} rows={3} /></label>
                <label className="cms-field">Mission<textarea name="mission_en" defaultValue={siteQuery.data.mission_en} rows={3} /></label>
                <label className="cms-field">الأهداف<textarea name="goals_ar" defaultValue={siteQuery.data.goals_ar} rows={3} /></label>
                <label className="cms-field">Goals<textarea name="goals_en" defaultValue={siteQuery.data.goals_en} rows={3} /></label>
                <label className="cms-field">القيم الرياضية<textarea name="values_ar" defaultValue={siteQuery.data.values_ar} rows={3} /></label>
                <label className="cms-field">Sporting values<textarea name="values_en" defaultValue={siteQuery.data.values_en} rows={3} /></label>
              </div>
              <h3>التواصل والشبكات الرسمية</h3>
              <div className="cms-form-grid">
                <FormField label="الهاتف" name="contact_phone" value={siteQuery.data.contact_phone} />
                <FormField label="البريد الإلكتروني" name="contact_email" type="email" value={siteQuery.data.contact_email} />
                <FormField label="العنوان بالعربية" name="address_ar" value={siteQuery.data.address_ar} />
                <FormField label="Address (English)" name="address_en" value={siteQuery.data.address_en} />
                <FormField label="Facebook URL" name="facebook_url" type="url" value={siteQuery.data.facebook_url} />
                <FormField label="Instagram URL" name="instagram_url" type="url" value={siteQuery.data.instagram_url} />
                <FormField label="YouTube URL" name="youtube_url" type="url" value={siteQuery.data.youtube_url} />
                <FormField label="رابط الموقع الجغرافي" name="location_url" type="url" value={siteQuery.data.location_url} />
              </div>
              <button className="primary-button" type="submit"><Save size={16} />حفظ معلومات الموقع</button>
            </form>
          )}
        </section>
      )}

      {tab === "inbox" && (
        <section className="cms-panel">
          <div className="cms-panel-heading"><div><h2>طلبات الزوار</h2><p>الرسائل وطلبات الأكاديمية محفوظة هنا ولا تظهر في الموقع العام.</p></div></div>
          {submissionsQuery.isError ? <p className="cms-error">تعذر تحميل الطلبات. يلزم حساب إدارة النادي.</p> : submissionsQuery.isLoading ? <p className="public-empty">جارٍ تحميل الطلبات...</p> : (submissionsQuery.data ?? []).length === 0 ? <p className="public-empty">لا توجد طلبات واردة.</p> : (
            <div className="cms-submission-list">{(submissionsQuery.data ?? []).map((item: Submission) => <article className="cms-submission" key={item.id}>
              <div className="cms-submission-heading"><div><span className="public-kicker">{item.kind === "academy" ? "طلب انتساب" : "رسالة تواصل"}</span><h3>{item.name}</h3></div><select aria-label="حالة الطلب" value={item.status} onChange={(event) => void updateSubmission(item, { status: event.target.value as Submission["status"] })}>{Object.entries(submissionStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></div>
              <div className="cms-submission-meta">{item.email && <span>{item.email}</span>}{item.phone && <span>{item.phone}</span>}{item.age && <span>العمر: {item.age}</span>}{item.sport && <span>{item.sport}</span>}<time>{new Date(item.created_at).toLocaleString("ar-SY")}</time></div>
              {item.subject && <strong>{item.subject}</strong>}<p>{item.message}</p>
              <label className="cms-field cms-internal-note">ملاحظة داخلية (لا تظهر للزائر)<textarea value={submissionNotes[item.id] ?? item.internal_notes} onChange={(event) => setSubmissionNotes((notes) => ({ ...notes, [item.id]: event.target.value }))} rows={2} maxLength={2000} /></label>
              <button className="secondary-button cms-note-save" onClick={() => void updateSubmission(item, { internal_notes: submissionNotes[item.id] ?? item.internal_notes })}><Save size={15} />حفظ الملاحظة</button>
            </article>)}</div>
          )}
        </section>
      )}

      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setFormOpen(false)}>
          <section className="record-modal cms-content-modal" role="dialog" aria-modal="true" aria-labelledby="cms-content-title">
            <div className="modal-heading"><h2 id="cms-content-title">{editing ? "تعديل المحتوى" : "إضافة محتوى للموقع"}</h2><button className="icon-button" onClick={() => setFormOpen(false)} aria-label="إغلاق">×</button></div>
            <form className="cms-form" onSubmit={saveContent}>
              <div className="cms-form-grid">
                <label className="cms-field">نوع المحتوى<select name="kind" defaultValue={editing?.kind ?? "news"}>{kindOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
                <label className="cms-field">حالة المحتوى<select name="status" defaultValue={editing && isContentEditor && (editing.status === "published" || editing.status === "archived") ? "pending_review" : editing?.status ?? "draft"}>{Object.entries(statusLabels).filter(([value]) => !isContentEditor || value === "draft" || value === "pending_review").map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
                <FormField label="العنوان بالعربية" name="title_ar" value={editing?.title_ar ?? ""} required maxLength={180} />
                <FormField label="Title (English)" name="title_en" value={editing?.title_en ?? ""} maxLength={180} />
                <FormField label="الرابط المختصر (اختياري)" name="slug" value={editing?.slug ?? ""} maxLength={180} />
                <FormField label="ترتيب العرض" name="sort_order" type="number" value={editing?.sort_order ?? 0} />
                <label className="cms-field">نبذة بالعربية<textarea name="summary_ar" defaultValue={editing?.summary_ar ?? ""} maxLength={360} rows={3} /></label>
                <label className="cms-field">Summary (English)<textarea name="summary_en" defaultValue={editing?.summary_en ?? ""} maxLength={360} rows={3} /></label>
                <label className="cms-field cms-field-wide">النص بالعربية<textarea name="body_ar" defaultValue={editing?.body_ar ?? ""} rows={5} /></label>
                <label className="cms-field cms-field-wide">Content (English)<textarea name="body_en" defaultValue={editing?.body_en ?? ""} rows={5} /></label>
                <label className="cms-field cms-file-field">صورة JPG أو PNG أو WebP<input type="file" name="image" accept="image/jpeg,image/png,image/webp" />{editing?.image && <img src={editing.image} alt="الصورة الحالية" loading="lazy" />}</label>
                <FormField label="رابط فيديو رسمي (اختياري)" name="video_url" type="url" value={editing?.video_url ?? ""} />
                <FormField label="موعد النشر (فارغ للنشر فوراً)" name="publish_at" type="datetime-local" value={localDateTime(editing?.publish_at)} />
                <label className="cms-check"><input name="is_featured" type="checkbox" defaultChecked={editing?.is_featured ?? false} />محتوى مميز</label>
                <label className="cms-check"><input name="consent_confirmed" type="checkbox" defaultChecked={editing?.consent_confirmed ?? false} />تأكيد موافقة نشر بيانات اللاعب عند اختيار «لاعب»</label>
                <div className="cms-field-wide cms-match-fields">
                  <p>حقول اختيارية للمباريات</p>
                  <div className="cms-form-grid">
                    <FormField label="المنافس" name="opponent" value={editing?.opponent ?? ""} />
                    <FormField label="البطولة" name="competition" value={editing?.competition ?? ""} />
                    <FormField label="الملعب" name="venue" value={editing?.venue ?? ""} />
                    <FormField label="الموعد" name="event_date" type="datetime-local" value={localDateTime(editing?.event_date)} />
                    <FormField label="نتيجة النادي" name="home_score" type="number" value={editing?.home_score ?? ""} />
                    <FormField label="نتيجة المنافس" name="away_score" type="number" value={editing?.away_score ?? ""} />
                  </div>
                </div>
                <FormField label="عنوان SEO بالعربية" name="seo_title_ar" value={editing?.seo_title_ar ?? ""} />
                <FormField label="SEO title (English)" name="seo_title_en" value={editing?.seo_title_en ?? ""} />
                <label className="cms-field">وصف SEO بالعربية<textarea name="seo_description_ar" defaultValue={editing?.seo_description_ar ?? ""} maxLength={300} rows={2} /></label>
                <label className="cms-field">SEO description (English)<textarea name="seo_description_en" defaultValue={editing?.seo_description_en ?? ""} maxLength={300} rows={2} /></label>
              </div>
              {error && <p className="cms-error" role="alert">{error}</p>}
              <div className="modal-actions"><button type="button" className="secondary-button" onClick={(event) => event.currentTarget.form && previewForm(event.currentTarget.form)}><Eye size={16} />معاينة قبل الحفظ</button><button type="button" className="secondary-button" onClick={() => setFormOpen(false)}>إلغاء</button><button className="primary-button" type="submit"><Save size={16} />{isContentEditor ? "إرسال للمراجعة أو حفظ المسودة" : "حفظ المحتوى"}</button></div>
            </form>
          </section>
        </div>
      )}
      {preview && (
        <div className="modal-backdrop cms-preview-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setPreview(null)}>
          <section className="record-modal cms-preview-modal" role="dialog" aria-modal="true" aria-labelledby="cms-preview-title">
            <div className="modal-heading"><h2 id="cms-preview-title">معاينة قبل الحفظ</h2><button className="icon-button" onClick={() => setPreview(null)} aria-label="إغلاق المعاينة"><X size={18} /></button></div>
            <div className="cms-preview-languages">
              <article className="cms-preview-language" dir="rtl"><span>{kindOptions.find(([value]) => value === preview.kind)?.[1] ?? preview.kind} · العربية</span>{preview.image && <img src={preview.image} alt="" />}{preview.title_ar && <h3>{preview.title_ar}</h3>}{preview.summary_ar && <p>{preview.summary_ar}</p>}<div>{preview.body_ar}</div></article>
              <article className="cms-preview-language" dir="ltr"><span>{kindOptions.find(([value]) => value === preview.kind)?.[1] ?? preview.kind} · English</span>{preview.image && <img src={preview.image} alt="" />}{preview.title_en && <h3>{preview.title_en}</h3>}{preview.summary_en && <p>{preview.summary_en}</p>}<div>{preview.body_en}</div></article>
            </div>
            <p className="cms-preview-note">هذه معاينة محلية للمحتوى، ولم يتم حفظه أو نشره.</p>
          </section>
        </div>
      )}
    </div>
  );
}
