# مخطط البيانات والعلاقات

المخطط التالي يصف النطاق المستهدف. الجداول الموسومة **موجودة** مدعومة حالياً بنماذج أولية، أما غير الموسومة فتحتاج إلى تنفيذ ومراجعة migrations واختبارات قبل اعتمادها.

```mermaid
erDiagram
    CLUB ||--o{ USER : owns
    CLUB ||--o{ TEAM : contains
    CLUB ||--o{ SEASON : schedules
    TEAM }o--o{ SEASON : participates
    TEAM ||--o{ PLAYER : roster
    PLAYER ||--o{ MEDICAL_RECORD : has
    PLAYER ||--o{ TRAINING_ATTENDANCE : attends
    TRAINING_SESSION ||--o{ TRAINING_ATTENDANCE : records
    PLAYER ||--o{ MATCH_EVENT : participates
    MATCH ||--o{ MATCH_EVENT : contains
    CLUB ||--o{ CONTRACT : signs
    PLAYER o|--o{ CONTRACT : party
    CLUB ||--o{ EMPLOYEE : employs
    CLUB ||--o{ FACILITY : owns
    FACILITY ||--o{ MAINTENANCE_RECORD : receives
    CLUB ||--o{ EQUIPMENT : stocks
    EQUIPMENT ||--o{ INVENTORY_MOVEMENT : tracks
    CLUB ||--o{ PROSPECT : scouts
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AUDIT_LOG : performs
    CLUB ||--o{ FINANCIAL_RECORD : records
    CLUB ||--|| PUBLIC_SITE_SETTINGS : publishes_identity
    CLUB ||--o{ PUBLIC_CONTENT : publishes
    CLUB ||--o{ PUBLIC_SUBMISSION : receives

    CLUB {
      bigint id PK
      string name_ar
      string name_en
    }
    USER {
      bigint id PK
      bigint club_id FK
      string role
      string username
    }
    TEAM {
      bigint id PK
      bigint club_id FK
      string name
      string category
    }
    SEASON {
      bigint id PK
      bigint club_id FK
      string name
      date start_date
      date end_date
    }
    PLAYER {
      bigint id PK
      bigint club_id FK
      bigint team_id FK
      string full_name
      string status
    }
    MEDICAL_RECORD {
      bigint id PK
      bigint club_id FK
      bigint player_id FK
      string readiness
      text private_notes
    }
    TRAINING_SESSION {
      bigint id PK
      bigint club_id FK
      datetime scheduled_at
    }
    TRAINING_ATTENDANCE {
      bigint id PK
      bigint session_id FK
      bigint player_id FK
      string status
    }
    MATCH {
      bigint id PK
      bigint club_id FK
      datetime match_date
      string opponent
    }
    CONTRACT {
      bigint id PK
      bigint club_id FK
      date start_date
      date end_date
    }
    FINANCIAL_RECORD {
      bigint id PK
      bigint club_id FK
      decimal amount
      string record_type
    }
    EMPLOYEE {
      bigint id PK
      bigint club_id FK
      string full_name
      string position
    }
    FACILITY {
      bigint id PK
      bigint club_id FK
      string name
      string facility_type
    }
    EQUIPMENT {
      bigint id PK
      bigint club_id FK
      string name
      integer quantity
    }
    PROSPECT {
      bigint id PK
      bigint club_id FK
      string full_name
      string position
    }
    PUBLIC_SITE_SETTINGS {
      bigint id PK
      bigint club_id FK
      string club_name_ar
      string club_name_en
      text about_ar
      text about_en
      string contact_phone
    }
    PUBLIC_CONTENT {
      bigint id PK
      bigint club_id FK
      string kind
      string slug
      string title_ar
      string title_en
      string status
      datetime publish_at
      boolean consent_confirmed
    }
    PUBLIC_SUBMISSION {
      bigint id PK
      bigint club_id FK
      string kind
      string name
      string email
      string phone
      boolean privacy_consent
      string status
      datetime created_at
    }
```

## قواعد سلامة البيانات

- كل سجل تابع لنادٍ يجب أن يحمل `club_id`، وتطبّق نطاقات النادي في الخادم لا في الواجهة فقط.
- العلاقات بين سجلات النادي (مثل لاعب طبي وسجل تدريب) يجب أن تتحقق من تطابق النادي في serializer/service.
- يضاف قيد تفرد مناسب مثل `(club_id, season.name)` و`(club_id, team.name)` عند تثبيت قواعد العمل.
- استخدام معاملات للعمليات متعددة السجلات، وSoft Delete للملفات التي يجب الاحتفاظ بتاريخها.
- `medical_records` و`financial_records` بيانات حساسة وتخضع لصلاحيات منفصلة وسجل تدقيق.

## الحالة الحالية

النماذج المنفذة حالياً: `Club`, `User`, `Season`, `Team`, `Player`, `MedicalRecord`, `TrainingSession`, `TrainingAttendance`, `Match`, `MatchEvent`, `Contract`, `FinancialRecord`, `Notification`, `AuditLog`, `Employee`, `Facility`, `Equipment`, `MaintenanceRecord`, `Prospect`, `PublicSiteSettings`, `PublicContent`, `PublicSubmission`.
ما يزال مطلوباً استكمال مخططات مستقلة للفواتير والرواتب ومرفقات المستندات والفحوصات/العلاجات المنفصلة والإحصاءات التاريخية، ثم إضافة قيود سلامة إضافية بحسب سياسة النادي. يجب إبقاء هذا المخطط متزامناً مع migrations الفعلية.
