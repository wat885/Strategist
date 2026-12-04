# สถาปัตยกรรมโค้ด Strategist (สำหรับผู้เรียนและนักพัฒนา)

โปรเจกต์ **Strategist** ออกแบบให้แยกความรับผิดชอบเป็น 3 ชั้นชัดเจน เพื่อให้ผู้ที่สนใจศึกษาการสร้างเกมวางแผน Turn-based Hex (แนว Romance of the Three Kingdoms 11) สามารถอ่าน ทดสอบ และต่อยอดได้ง่าย

## โครงสร้างโฟลเดอร์

```text
src/
├── types/
│   └── game.ts               # โครงสร้างข้อมูลกลางทั้งหมด (Single Source of Truth)
├── data/                     # ชั้นข้อมูล JSON — แก้ด่าน/ขุนพล/เรื่องเล่าได้โดยไม่ต้องแก้โค้ด
│   ├── officers.json         # ข้อมูลขุนพล 5 ค่าสถานะ, Aptitude (S-C), Trait และประวัติย่อ
│   ├── chronicles.json       # ม้วนสารเล่าประวัติศาสตร์สามก๊กและหลักยุทธศาสตร์
│   └── scenarios/
│       └── jingzhou.json     # แผนที่ศึกชิงเกงจิ๋ว 16×12 Hex, เมือง, สิ่งปลูกสร้างตั้งต้น
├── engine/                   # ชั้นตรรกะเกมล้วน (Pure TypeScript, 0 UI Dependency)
│   ├── hex.ts                # พิกัด Axial (q, r), Offset <-> Axial, Dijkstra Pathfinding
│   ├── traits.ts             # ตารางสกิลขุนพล, แพ้ทางอาวุธ 4 สาย, ข้อมูลสิ่งปลูกสร้าง
│   ├── city.ts               # ปฏิทิน 10 วัน, เศรษฐกิจเมือง, สร้างบนช่อง Hex, ยกทัพ
│   ├── combat.ts             # คำนวณดาเมจ, ท่าไม้ตาย 4 สาย, ตีเมือง, หอธนู, ไฟไหม้
│   ├── stratagem.ts          # อุบายเพลิง (ลามป่า/กับดักไฟ), ปั่นป่วน, ปลุกใจ, สะท้อนกล
│   ├── debate.ts             # มินิเกมโต้วาทีแบบดวลการ์ด 3 สาย (เหตุผล/กาลเวลา/เรื่องราว)
│   ├── chronicles.ts         # ตัวตรวจเงื่อนไขปลดล็อกบันทึกประวัติศาสตร์ลง Codex
│   ├── ai.ts                 # Heuristic AI แยก 2 ขั้น: บริหารเมือง + ยุทธวิธีสนามรบ
│   ├── gameState.ts          # โหลดฉาก, จบเทิร์น, Save/Load ผ่าน localStorage
│   └── __tests__/            # Unit tests (Vitest) ครบทุกโมดูลหลัก
└── ui/                       # ชั้นแสดงผล (HTML5 Canvas 2D + React HUD)
    ├── HexCanvas.tsx         # เรนเดอร์แผนที่พู่กันจีน 2D, Pan/Zoom, ไฮไลต์, ไฟ, ดาเมจลอย
    ├── TopBar.tsx            # แถบบน: ปฏิทิน 10 วัน, AP, ตำราสามก๊ก, Save/Load, จบเทิร์น
    ├── CityPanel.tsx         # แผงบริหารเมืองและโต้วาทีเกลี้ยกล่อมขุนพลอิสระ
    ├── UnitPanel.tsx         # แผงสั่งการกองทัพ 4 สาย, ท่าไม้ตาย, อุบาย, สิ่งปลูกสร้างสนามรบ
    ├── DebateModal.tsx       # หน้าต่างมินิเกมโต้วาทีขุนพล
    ├── ChronicleModal.tsx    # ม้วนสารเล่าประวัติศาสตร์และหลักยุทธศาสตร์
    ├── CodexModal.tsx        # ตำราสามก๊กและทำเนียบขุนพล
    └── BattleLog.tsx         # บันทึกเหตุการณ์รบ
```

## จุดเรียนรู้สำคัญในโค้ด

1. **ระบบพิกัด Hex (`src/engine/hex.ts`):**
   - แผนที่ใน JSON วาดเป็นสี่เหลี่ยม `(col, row)` เพื่อให้อ่านง่าย จากนั้นแปลงเป็นพิกัด **Axial `(q, r)`** สำหรับคำนวณระยะทาง (`hexDistance`), เพื่อนบ้าน 6 ทิศ (`getNeighbors`) และหาช่องเดินได้ด้วย **Dijkstra (`getReachableHexes`)** ตามต้นทุนภูมิประเทศของทัพแต่ละสาย
2. **Pure Engine & Immutability (`src/engine/*.ts`):**
   - ทุกฟังก์ชันใน `engine/` รับ `GameState` และคืน `GameState` ใหม่โดยไม่พึ่งพา React หรือ DOM ทำให้เขียน Unit Test ด้วย Vitest ได้เร็วมาก
3. **Data-Driven Design (`src/data/*.json`):**
   - อยากเพิ่มขุนพลใหม่ → เพิ่มใน `src/data/officers.json`
   - อยากเพิ่มเกร็ดประวัติศาสตร์/หลักพิชัยสงคราม → เพิ่มใน `src/data/chronicles.json`
   - อยากออกแบบสมรภูมิใหม่ (เช่น ศึกเซ็กเพ็ก หรือศึกกัวต๋อ) → สร้างไฟล์ JSON ใหม่รูปแบบเดียวกับ `src/data/scenarios/jingzhou.json`
