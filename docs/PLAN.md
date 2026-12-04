# แผนการพัฒนาเกม Strategist (สามก๊ก: ยุทธศาสตร์เพื่อการศึกษา)

> เอกสารนี้ใช้เป็น **Single Source of Truth** สำหรับการพัฒนาและต่อยอดในรอบถัดไป (รอบหน้าสามารถแท็ก `@docs/PLAN.md` เพื่อให้ AI เข้าใจโครงสร้างและต่อยอดได้ทันทีโดยประหยัด Token)

## 1. เป้าหมายและหลักการออกแบบ (Core Vision)

สร้างเกมวางแผนการรบบนเว็บแบบ Turn-based **2D Hex Grand Strategy** ที่ถอดแบบกลไกหลักจาก **Romance of the Three Kingdoms XI (ROTK 11)** ในธีมภาพพู่กันจีน (Ink-wash) โดย **ไม่มีระบบตอบคำถาม/Quiz** แต่เน้นการเรียนรู้ 2 มิติอย่างเป็นธรรมชาติ:

1. **เล่าเรื่องประวัติศาสตร์สามก๊ก + หลักยุทธศาสตร์ (Narrative & Codex):** สอดแทรกเกร็ดประวัติศาสตร์และหลักพิชัยสงครามผ่านเหตุการณ์ในเกม (`src/data/chronicles.json`) และ **ตำราสามก๊ก (Codex)**
2. **โปรเจกต์เพื่อการศึกษาการเขียนโค้ด (Educational Codebase):** แยกชั้น **Data (`JSON`) → Pure Engine (`TypeScript`) → Canvas Renderer → React HUD** ชัดเจน ไฟล์ขนาดเล็ก (< 300 บรรทัดโดยประมาณ) มี Unit Tests และมี [ARCHITECTURE.md](../ARCHITECTURE.md)
3. **Zero Runtime Token Cost:** รันบน Browser 100% ด้วยกติกาเกม, ข้อมูล JSON และ Deterministic Heuristic AI

---

## 2. สถาปัตยกรรมระบบ

```mermaid
flowchart TB
    subgraph Data["1. Data Layer (JSON)"]
        S["src/data/scenarios/jingzhou.json"]
        O["src/data/officers.json"]
        C["src/data/chronicles.json"]
    end

    subgraph Engine["2. Pure Game Engine (src/engine/ — ทดสอบด้วย Vitest)"]
        HEX["hex.ts (Axial Math & Dijkstra Pathfinding)"]
        CITY["city.ts (10-Day Turn, AP, Build Grid, Economy)"]
        COMBAT["combat.ts (4 Unit Types, Tactics, Will, Traits)"]
        STRAT["stratagem.ts (Fire Spread, Confuse, Rally)"]
        DEBATE["debate.ts (ROTK 11 Card-Clash Debate)"]
        AI["ai.ts (Heuristic Domestic & Tactical AI)"]
        STATE["gameState.ts (Scenario Loader, End Turn, Save/Load)"]
    end

    subgraph Presentation["3. Presentation Layer (src/ui/)"]
        CANVAS["HexCanvas.tsx (Canvas 2D — Ink-Wash, ResizeObserver, Auto-Fit)"]
        HUD["TopBar · CityPanel · UnitPanel · BattleLog"]
        LORE["DebateModal · ChronicleModal · CodexModal"]
    end

    Data --> STATE
    HEX & CITY & COMBAT & STRAT & DEBATE & AI --> STATE
    STATE --> CANVAS & HUD & LORE
    CANVAS & HUD & LORE -->|Actions| STATE
```

---

## 3. กติกา ROTK 11 ที่นำมาใช้

| ระบบจาก ROTK 11 | สถานะและการทำงานในปัจจุบัน |
|---|---|
| **Seamless Hex Map & Terrain** | ช่อง Hex Pointy-top (Axial `q, r` แปลงจาก Odd-R Offset): ที่ราบ, ป่า (+15% Def, ติดไฟได้), ภูเขา (+25% Def, ม้าเข้าไม่ได้), แม่น้ำ/สะพาน, ถนน, เมือง, ช่องพัฒนาเมือง (`buildSlot`) |
| **10-Day Turn & Action Points (AP)** | 1 เทิร์น = 10 วัน (ต้น/กลาง/ปลายเดือน) ต้นเดือนเก็บเงินตลาดและเสบียงนาข้าว กองทัพนอกเมืองกินเสบียงทุกเทิร์น คำสั่งเมืองใช้ AP |
| **On-Map City Building Grid** | ช่อง `buildSlot` รอบเมืองละ 5 ช่อง: ตลาด, นาข้าว, ค่ายทหาร, โรงตีเหล็ก, คอกม้า, สำนักบัณฑิต (+10% อุบาย, +10 AP/เทิร์น) + สิ่งปลูกสร้างสนามรบ (หอธนู, กับดักไฟ) |
| **4 Unit Types + Tactics + Will** | หอก (ชนะม้า, ผลัก+สับสน, เดิน 3) · ง้าว (ชนะหอก, กวาด AoE, เดิน 3) · ธนู (ชนะง้าว, ศรเพลิงระยะ 2 ช่อง, เดิน 3) · ม้าศึก (ชนะธนู, ชาร์จทะลวง, เดิน 5 / ม้าสายฟ้า 6) + ความถนัด `S–C` + `Will` |
| **Officers & Traits** | ค่าพลัง 5 ด้าน (`Lead / War / Int / Pol / Cha`) + สกิลติดตัว 10 แบบ เช่น `divineStrategy` (ขงเบ้ง), `godOfWar` (กวนอู), `fierceGeneral` (เตียวหุย), `insight` (จูล่ง), `deepCounsel` (สุมาอี้) |
| **Pure ROTK 11 Stratagems** | วางเพลิง (ไฟลามป่า/จุดกับดักไฟ), ปั่นป่วน (Stun), ปลุกใจ (ฟื้น Will) คำนวณจาก `INT` + `Trait` + `Academy` (ไม่มีการตอบคำถาม) |
| **ROTK 11 Card Debate** | ดวลโต้วาที 5 ยกด้วยการ์ด 3 สาย (**เหตุผล / กาลเวลา / เรื่องราว**) + การ์ดพิเศษ (`ตวาด / ลบล้าง / ไตร่ตรอง`) + เกจโทสะ (Rage Burst) เพื่อเกลี้ยกล่อมขุนพลอิสระ/เชลย |
| **Historical Chronicles & Codex** | ม้วนสารเล่าประวัติศาสตร์สามก๊กและหลักยุทธศาสตร์เมื่อเกิดเหตุการณ์สำคัญ + หน้าตำราสามก๊กและทำเนียบขุนพล |

---

## 4. สถานะการพัฒนา (Completed Milestones)

### Milestone 1: Project Scaffold, Data Schema & 2D Ink-Wash Hex Map
- [x] ตั้งค่า Vite + React 19 + TypeScript (Strict) + Vitest (`package.json`, `tsconfig.json`, `vite.config.ts`)
- [x] สร้าง Data Layer: [src/types/game.ts](../src/types/game.ts), [src/data/officers.json](../src/data/officers.json), [src/data/scenarios/jingzhou.json](../src/data/scenarios/jingzhou.json), [src/data/chronicles.json](../src/data/chronicles.json)
- [x] สร้าง [src/engine/hex.ts](../src/engine/hex.ts) พร้อม Unit Tests ([hex.test.ts](../src/engine/__tests__/hex.test.ts))
- [x] สร้าง [src/ui/HexCanvas.tsx](../src/ui/HexCanvas.tsx) สไตล์พู่กันจีน + `ResizeObserver` + Auto-Fit เต็มจอ

### Milestone 2: Core ROTK 11 Engine (City, 10-Day Turn, Combat & Traits)
- [x] สร้าง [src/engine/traits.ts](../src/engine/traits.ts), [src/engine/city.ts](../src/engine/city.ts), [src/engine/combat.ts](../src/engine/combat.ts), [src/engine/gameState.ts](../src/engine/gameState.ts)
- [x] สร้าง HUD: [TopBar.tsx](../src/ui/TopBar.tsx), [CityPanel.tsx](../src/ui/CityPanel.tsx), [UnitPanel.tsx](../src/ui/UnitPanel.tsx)
- [x] Unit Tests ([city.test.ts](../src/engine/__tests__/city.test.ts), [combat.test.ts](../src/engine/__tests__/combat.test.ts))

### Milestone 3: ROTK 11 Stratagems, Card Debate & Chronicles / Codex
- [x] สร้าง [src/engine/stratagem.ts](../src/engine/stratagem.ts), [src/engine/debate.ts](../src/engine/debate.ts), [src/engine/chronicles.ts](../src/engine/chronicles.ts)
- [x] สร้าง UI Modals: [DebateModal.tsx](../src/ui/DebateModal.tsx), [ChronicleModal.tsx](../src/ui/ChronicleModal.tsx), [CodexModal.tsx](../src/ui/CodexModal.tsx)
- [x] Unit Tests ([stratagem.test.ts](../src/engine/__tests__/stratagem.test.ts), [debate.test.ts](../src/engine/__tests__/debate.test.ts))

### Milestone 4: Heuristic AI Opponent, Polish & Learning Docs
- [x] สร้าง [src/engine/ai.ts](../src/engine/ai.ts) พร้อม Unit Tests ([ai.test.ts](../src/engine/__tests__/ai.test.ts))
- [x] สร้าง [BattleLog.tsx](../src/ui/BattleLog.tsx), [inkwash.css](../src/styles/inkwash.css), [ARCHITECTURE.md](../ARCHITECTURE.md), [README.md](../README.md)
- [x] ปรับสมดุลระยะเดิน/ตีเมือง และแก้ Layout แผนที่ให้ขยายเต็มจอทุกความละเอียด

---

## 5. แผนต่อยอดรอบถัดไป (Milestone 5+ Backlog)

สามารถเลือกหยิบหัวข้อด้านล่างไปทำต่อในแชตถัดไปทีละฟีเจอร์ได้ทันที:

- [ ] **ระบบดวลตัวต่อตัว (Duel Mini-Game):** สไตล์ ROTK 11 เมื่อขุนพลสายบู๊ปะทะกัน (กวนอู vs แฮหัวตุ้น / เตียวหุย vs เตียวเลี้ยว)
- [ ] **รองรับ 3 ก๊ก (เพิ่มฝ่ายซุนกวน — ง่อก๊ก) และระบบการทูต:** ขอเป็นพันธมิตร, สงบศึก, ส่งเครื่องบรรณาการ
- [ ] **ฉากสมรภูมิใหม่ (Scenario Selector):** เพิ่มหน้าจอเลือกฉาก เช่น *ศึกเซ็กเพ็ก (Chibi)* พร้อมทัพเรือรบ (Naval Unit) และลมตะวันออก หรือ *ศึกกัวต๋อ (Guandu)*
- [ ] **ระบบรองแม่ทัพ (Deputy Officers) และอาวุธตีเมือง (Ram / Tower):** จัดขุนพล 1 ทัพได้สูงสุด 3 นาย (แม่ทัพ + รองแม่ทัพ 2 คน) รวมค่าสถานะและสกิลแบบ ROTK 11 แท้ ๆ
- [ ] **ระบบอัปเกรดและรวมสิ่งปลูกสร้าง (Power Up Kit Style):** อัปเกรดตลาด/นาข้าวเป็น Lv.2–3 หรือรวม 2 ช่องติดกัน
- [ ] **สายวิจัยเทคโนโลยี (Tech Research Tree):** วิจัยสายหอก, ง้าว, ธนู, ม้า, อุบายไฟ และปราการป้องกัน
- [ ] **ส่งเสบียง/ย้ายขุนพลระหว่างเมือง (Transport & Relocate):** ส่งเงิน เสบียง ทหาร และย้ายขุนพลข้ามเมืองได้
- [ ] **UX/Visual Polish:** เสียงกลองศึก/เสียงอาวุธ (Web Audio API แบบไม่ต้องโหลดไฟล์), ภาพพอร์ตเทรตขุนพลสไตล์พู่กัน, โหมด Hot-seat เล่น 2 คนบนเครื่องเดียวกัน

---

## 6. คำสั่งสำหรับพัฒนาและทดสอบ

> หมายเหตุบนเครื่อง Windows ที่ PowerShell บล็อก `npm.ps1` ให้ใช้ `npm.cmd`

```powershell
npm.cmd run dev    # เปิดเซิร์ฟเวอร์พัฒนา
npm.cmd run test   # รัน Unit Tests ทั้งหมด (Vitest)
npm.cmd run build  # ตรวจ TypeScript (strict) และสร้าง Production Build
```
