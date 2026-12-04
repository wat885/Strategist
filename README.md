# Strategist v2.0: `San11-RE` (Clean-Room RTK11 Reverse-Engineering Edition)

เวอร์ชันสมบูรณ์ (**Release v2.0**) ของเกมวางแผนสามก๊กแบบ **Clean-Room Reverse Engineering** ที่ถอดแบบสถาปัตยกรรม สูตรคำนวณคณิตศาสตร์ ระบบ Hook แบบ **San11PK + PK2.2/SIRE** และระบบยุทธศาสตร์ครบวงจรของ *Romance of the Three Kingdoms XI* พร้อมสลับ Renderer **`PixiJS v8 (2.5D) ↔ Three.js (3D หมุน 360°)`** ได้กลางเกม

## โครงสร้าง Monorepo

```text
packages/
├── san11-core/   # Headless Deterministic Engine, Odd-R Hex Grid (รองรับถึง 200×200),
│                 # ZOC, Chain-Fire BFS, PKHookRegistry (FUNC_100..265), Exact San11PK Formulas,
│                 # 3v3 Duel, Card Debate (Rage Mode), Diplomacy, Seasonal/Coalition Events
├── san11-data/   # 50+ ขุนพลสามก๊ก, สกิลติดตัว, และ 3 ฉากสมรภูมิ:
│                 # เกงจิ๋ว–เซ็กเพ็ก (48×48), ศึกกัวต๋อ (64×48), แผ่นดินจีนเต็มรูปแบบ (200×200)
└── san11-ai/     # Hierarchical Utility AI (การรบ/ถอยเติมเสบียง/ป้อมสนาม) + District Delegation AI
apps/
└── san11-web/    # React 19 Classic San11 HUD (ภาษาไทย 100%) + Dual WebGL Renderer
                  # (PixiJS v8 2.5D & Lazy-Loaded Three.js 3D) + RE Inspector + PKHook Mod Editor
```

## ฟีเจอร์หลักครบชุด (Release v2.0)
- **สูตรคำนวณ San11PK แท้ + RE Formula Inspector + PKHook Mod Editor:** ดูสมการทีละขั้น (`FUNC_150..212`), สลับ Preset **`San11PK Vanilla` ↔ `SIRE Balanced`**, และปรับค่าสูตรคำนวณสดพร้อม Export/Import Mod Pack JSON
- **Dual Renderer (`2.5D PixiJS ↔ 3D Three.js 360°`):** สลับมุมมองได้ทันทีผ่าน [`IMapRenderer`](packages/san11-core/src/schema/entities.ts) พร้อมเส้นทางเดินทัพ (Path Preview) และแอนิเมชันดาเมจ 60 FPS
- **3 ฉากสมรภูมิ + เลือกก๊กอิสระ / Hot-Seat Multiplayer:** เล่นได้ตั้งแต่ศึกเกงจิ๋ว (`48×48`), ศึกกัวต๋อ (`64×48`), จนถึง **แผ่นดินจีน `200×200` (40,000 ช่อง, 32 ฐานที่มั่น)**
- **ระบบยุทธศาสตร์ครบวงจร:** ทัพ 3 ขุนพล ("บวกเพิ่มไม่ลดทอน" `A = 1/2/4/∞`), ZOC แท้, กับดักไฟลูกโซ่ (Chain-Fire), 3v3 Tag-Team Duel, โต้วาที (Rage Mode), กองลำเลียงเติมเสบียงกลางสนาม, หอการทูต (บรรณาการ/สงบศึก/พันธมิตร/ไถ่เชลย), มอบหมายเขตปกครองอัตโนมัติ, เหตุการณ์ประวัติศาสตร์/ฤดูกาล/แนวร่วม Coalition, สารานุกรมขุนพล, Save/Load + JSON Snapshot, และเสียงประกอบ Web Audio

## คำสั่งรันและทดสอบ

```powershell
npm.cmd install
npm.cmd run dev     # เปิดเกมที่ http://localhost:5174
npm.cmd run test    # รัน Unit Tests ทั้งหมด (Vitest)
npm.cmd run build   # ตรวจ TypeScript strict ทุก Package + Production Code-Split Build
```
