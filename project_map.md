# Project Map: Orchard Central

## 🌳 Philosophy (The Soul)
1.  **Unified Truth**: มนุษย์ (คุณนนท์) และ Agent (Oracle Ranger) ใช้ฐานข้อมูลเดียวกัน (`orchard_db`) ภาษาเดียวกัน 100%
2.  **Practicality First**: เน้นข้อมูลที่ "ใช้ได้จริง" หน้างาน ไม่ใช่แค่กราฟสวย (เช่น Stoplight System 🚦)
3.  **Nothing is Deleted**: ประวัติศาสตร์ดิจิทัลห้ามถูกลบ (Hard Delete) หากผิดพลาดให้ใช้การ **"Void"** แทน
4.  **Forgiving & Robust**: ระบบต้องยืดหยุ่นพอที่จะรองรับความผิดพลาดหน้างานโดยไม่ทำลาย Data Integrity

## 📍 Key Landmarks (Architecture)
-   `app/`: Next.js 14 App Router (UI Shell & Pages)
-   `src/db/`: Drizzle ORM Schema & Migration Config (The Data Contract)
-   `drizzle.config.ts`: การตั้งค่าฐานข้อมูล Supabase Connection
-   `.env.example`: แม่แบบ Environment Variables (Safe Gate)
-   `public/`: Static assets (Icons, Images for Agricultural use)

## 🔄 Data Flow
-   **Input**: Human (Next.js Form / Formula Registry) / Agent (Oracle Ranger Script) -> **Supabase (Postgres)**
-   **Formula Engine**: Manage `spray_formulas` (Base 200L) -> Connect `activity_logs`
-   **Mapping**: Drizzle ORM จัดการ Type-safety และ Schema Sync
-   **Output**: Live Log Table + Speed Decision Cards (Quick Intelligence)

## 🩺 Spray Formula Engine (Detailed Plan)
1.  **Formula Registry**: หน้าจัดการสูตรยา (Catalog) เพิ่ม/แก้ไขได้ง่าย
2.  **Standard Base**: ล็อกฐานการคำนวณที่ **น้ำ 200 ลิตร** (คุณนนท์กรอกปริมาณยาต่อถังได้เลย)
3.  **Smart Search**: ค้นหาจาก *ชื่อยา, การใช้งาน, ชื่อสูตร, หรือ Tag ปัญหา (เช่น #ไฟท็อป)*
4.  **Versioning**: แก้ไขสูตรได้โดยไม่ทำลาย Data Integrity ของ Log เก่า
5.  **Agent Logic**: บันทึก Log ในโครงสร้างที่ **Oracle Ranger** เข้าใจและนำไปวิเคราะห์ต่อได้ทันที

## 🐲 Challenges & Dragons (Technical Debt/Risks)
1.  **Context-Aware Sync**: ต้องมั่นใจว่า JSONB Metadata ที่ Agent เขียน มนุษย์สามารถอ่านและกรอกตามได้ (Schema Discovery)
2.  **Formula Version Drift**: จัดการความสัมพันธ์ระหว่าง Log เก่ากับสูตรที่ถูกแก้ไขใหม่
3.  **Search Performance**: การทำ Filter ข้ามหลายมิติ (Tags, Ingredients) ต้องทำได้เร็วบนมือถือ
4.  **Mobile Usage**: ต้องรองรับการใช้งานกลางแจ้ง (High Contrast, Large Touch Targets) และสภาวะเน็ตไม่เสถียร

## 🚀 Recent Change Signals
-   [x] Initial Foundation (Next.js + Drizzle + UI Tokens)
-   [*] **Next Target**: **Spray Formula Engine** + Smart Dynamic Form & Live Log Table
-   [ ] **Patch (2026-03-03)**: บูรณาการระบบสูตรยา (Base 200L) เข้ากับ Phase 1 อย่างละเอียด

---
*Updated by Non AI Oracle via /map skill on 2026-03-03 (Formula Engine Patch)*
