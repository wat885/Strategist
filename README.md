# Strategist v2: `San11-RE` (Clean-Room RTK11 Reverse-Engineering Edition)

เวอร์ชัน 2 ของโปรเจกต์ **Strategist** ที่ออกแบบใหม่ทั้งหมดในรูปแบบ **Clean-Room Reverse Engineering** ของ *Romance of the Three Kingdoms XI (Power Up Kit)* บนโครงสร้าง Monorepo แยก Headless Simulation Core ออกจาก Map Renderer 100%

## โครงสร้าง Monorepo

```text
packages/
├── san11-core/   # Deterministic Simulation Engine, Odd-R Hex Grid (รองรับถึง 200×200),
│                 # ZOC, Chain-Fire BFS, PKHookRegistry (FUNC_100..265), Exact San11PK Formulas
├── san11-data/   # 45 ขุนพลสามก๊ก (Affinity 0..149, Sworn/Spouse/Like/Hate), Skills,
│                 # ฉากศึกเกงจิ๋ว–เซ็กเพ็ก 48×48 (3 ก๊ก, 6 เมือง + 3 ด่าน + 4 ท่าเรือ)
└── san11-ai/     # Hierarchical Utility AI (รองรับพันธมิตร, ZOC, อุบาย, ก่อสร้าง, เสริมทัพ)
apps/
└── san11-web/    # React 19 San11 HUD + PixiJS v8 WebGL 2.5D Ink-Wash Map (ผ่าน IMapRenderer)
                  # + Live RE Formula Inspector HUD
```

## ฟีเจอร์เด่นฉบับ Reverse Engineering (Phases 0–2+)
- **สูตรคำนวณ San11PK แท้ + Live RE Formula Inspector:** กดเปิด `🔍 RE Inspector` เพื่อดูการคำนวณทีละขั้นของ `FUNC_163` (ทัพ 3 ขุนพล "บวกเพิ่มไม่ลดทอน" `A = 1 / 2 / 4 / ∞`), `FUNC_209` (Master Damage Formula `Atk²−Def²`, `RatioPart`, `ScalePart`), `FUNC_206` (อุบาย + Overrides เทพหยั่งรู้/ผู้หยั่งรู้ศึก/สะท้อนกล/กลลูกโซ่/ร้อยอุบาย), `FUNC_150/151` (เก็บภาษีทองวันที่ 1 ของเดือน + เก็บเกี่ยวข้าวประจำปีวันที่ 1 เดือน 7), `FUNC_152` (โลจิสติกส์เสบียง)
- **PKHookRegistry (`San11PK Vanilla` ↔ `SIRE Balanced`):** สลับ Preset สูตรคำนวณสดกลางเกมได้ทันทีจากแถบด้านบน
- **Swappable `IMapRenderer`:** ปัจจุบันขับเคลื่อนด้วย **PixiJS v8 WebGL 2.5D** พร้อมรองรับการเสียบ **Three.js 3D Renderer** ในอนาคตโดยไม่แก้ `@san11/core`
- **ZOC แท้ + Chain-Fire BFS + สิ่งปลูกสร้างระดับเดียว:** ทดสอบเดินติด ZOC, จุดกับดักไฟระเบิดลูกโซ่ที่ผาแดง, และสร้างสิ่งปลูกสร้างเศรษฐกิจระดับเดียว (พร้อมโบนัสโรงกษาปณ์/ยุ้งฉางรอบข้าง +50%) ได้ตั้งแต่เทิร์นแรก

## การรันและทดสอบ

```powershell
npm.cmd install
npm.cmd run dev     # เปิดเกมที่ http://localhost:5174
npm.cmd run test    # รัน Golden-Master Formula & Gameplay Tests (Vitest)
npm.cmd run build   # ตรวจ TypeScript strict ทุก Package + Production Build
```
