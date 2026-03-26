# Orchard Central Project Map

Last Updated: 2026-03-14
Project Path: `/Users/non/dev/opilot/projects/orchard-central`

## 1. Philosophy

`orchard-central` คือหน้า Operational Brain สำหรับงานสวนแบบรายวัน:
- รวบข้อมูลกิจกรรม (`activity_logs`) + พยากรณ์อากาศ (weather tables)
- แปลงเป็น dashboard/actionable view ให้ตัดสินใจเร็ว
- เก็บเส้นแบ่งความรับผิดชอบชัดเจน: UI (`app/`, `src/components`) / Domain (`src/domain`) / Data Access (`src/db`, `app/actions.ts`, `src/server/*`)

หลักการสำคัญ:
- Degrade gracefully เมื่อ DB ไม่พร้อม (ยังแสดง UI พร้อม notice)
- รองรับ schema drift โดยเฉพาะ weather source (`weather_forecasts` และ `weather_forecast`)
- Type-first และ test-backed (`vitest` unit + integration)

## 2. Key Landmarks

- `app/page.tsx`
	- Dashboard entrypoint
	- โหลด plot cards และ weather notices

- `app/actions.ts`
	- Server actions สำหรับเขียน/อ่าน activity logs และ next action workflow
	- จุด write หลักฝั่ง UI -> DB

- `src/server/dashboard-brief.ts`
	- Aggregation layer สำหรับสรุป dashboard ต่อ plot
	- รวม activity + weather เป็น payload เดียว

- `src/server/weather/query-manager.ts`
	- Weather query abstraction + normalization + fallback source priority
	- แก้ปัญหา naming drift (`weather_forecasts` vs `weather_forecast`)

- `src/db/schema.ts`
	- Drizzle schema subset ของตารางหลักที่แอปนี้ใช้งานโดยตรง

- `src/db/client.ts`
	- DB client bootstrap (`DATABASE_URL` -> postgres -> drizzle)

- `drizzle/0000_normal_betty_brant.sql`
	- Local DDL snapshot ของตารางที่ app นี้ manage โดยตรง

- `src/components/dashboard/*`
	- Presentation layer สำหรับ weather/activity/alerts/evaporation

- `tests/unit/*`, `tests/integration/*`
	- Regression guard สำหรับ domain logic และ query manager

## 3. Data Flow

### 3.1 Runtime Flow (Dashboard)

1. `app/page.tsx` เรียก `listPlotDashboardCards` ใน `src/server/dashboard-brief.ts`
2. `dashboard-brief` ดึงข้อมูลจาก:
	 - `activity_logs` (ผ่าน Drizzle)
	 - weather manager (`src/server/weather/query-manager.ts`)
3. `query-manager` query ตาม source priority:
	 - `weather_forecasts` ก่อน
	 - fallback ไป `weather_forecast`
4. Normalize row fields -> ส่งเข้า component cards
5. UI แสดงผล + notice ถ้าข้อมูลไม่มี/ไม่ตรง schema/DB ไม่พร้อม

### 3.2 Write Flow (Activity / Next Action)

1. UI form (`src/components/activity-logger-form.tsx`) ส่งไป `app/actions.ts`
2. `app/actions.ts` validate + insert/update `activity_logs`
3. next-action logic ใช้ `next_action` JSON (status/trigger date)
4. Dashboard/alerts อ่านกลับจาก `activity_logs` เพื่อแสดง pending actions

## 4. Database Schema

### 4.1 App-Level Tables (Drizzle in orchard-central)

- `activity_logs`
- `fertilizer_recipes`
- `spraying_recipes`
- `recipe_applications`
- `weather_forecast` (legacy/local alias)

### 4.2 Canonical Orchard DB (Cross-Project SSOT)

ไฟล์อ้างอิงหลักของ Orchard schema + field semantics:
- `/Users/non/dev/opilot/ψ/memory/learnings/orchard/2026-03-14_orchard-database-ssot.md`

ข้อกำหนดใช้งานร่วมที่ต้องยึด:
- Plot ID ใช้ `underscore` (`suan_ban`)
- Location ID ใช้ `hyphen` (`suan-ban`)
- Weather canonical table คือ `weather_forecasts`
- Activity canonical types: `watering|spraying|fertilizing|pruning|monitoring|other`

### 4.3 ER Snapshot (Conceptual)

```mermaid
erDiagram
	PLOT_PROFILES ||--o{ ACTIVITY_LOGS : "plot_name/slug"
	PLOT_PROFILES ||--o{ WEATHER_FORECASTS : "location mapping"
	FERTILIZER_RECIPES ||--o{ RECIPE_APPLICATIONS : "recipe_id"
	SPRAYING_RECIPES ||--o{ RECIPE_APPLICATIONS : "recipe_id"
	CASE_STUDIES ||--o{ CASE_FOLLOWUPS : "case_id"
	CASE_STUDIES ||--o{ CASE_SOLUTIONS : "case_ref"
```

หมายเหตุ:
- `case_*` และ `agent_*` tables อยู่ใน ecosystem เดียวกัน แต่ไม่ได้ถูก query โดยตรงจาก `orchard-central` ณ ปัจจุบัน

## 5. Current Territory (What Is True Now)

- `project_map.md` เดิมเสียรูปเป็น `%s` และถูกรีเฟรชใหม่แล้ว
- `orchard-central` ใช้ Drizzle + Postgres โดยตรง (`DATABASE_URL`)
- Weather layer ถูกออกแบบให้ทน schema drift ผ่าน query manager
- README ยังเป็น Next.js template (ยังไม่สะท้อน architecture จริง)

## 6. Challenges (Known Dragons)

- Weather schema drift:
	- มีทั้ง `weather_forecasts` และ `weather_forecast` ในระบบ
	- field names อาจหลากหลาย ต้องผ่าน normalization เสมอ

- `next_action` JSON contract:
	- ต้องรักษา key naming ให้สอดคล้องกับระบบที่อ่าน pending action

- Source-of-truth split risk:
	- Local drizzle schema เป็น subset, ไม่ใช่ canonical orchard schema ทั้งหมด
	- ทุกการเปลี่ยน DB สำคัญต้อง sync กับ SSOT learning file

## 7. Operation Checklist (/map-ready)

ก่อนเริ่มงาน feature/fix ใน `orchard-central`:
- อ่านไฟล์นี้ (`project_map.md`)
- ตรวจ DB contract ที่:
	- `/Users/non/dev/opilot/ψ/memory/learnings/orchard/2026-03-14_orchard-database-ssot.md`
- เช็ก drift อย่างน้อยใน:
	- `src/db/schema.ts`
	- `src/server/weather/query-manager.ts`
	- `drizzle/0000_normal_betty_brant.sql`

หลังจบงานที่กระทบสถาปัตยกรรม/สคีมา:
- อัปเดต `project_map.md`
- อัปเดต SSOT learning file ถ้า field semantics เปลี่ยน
