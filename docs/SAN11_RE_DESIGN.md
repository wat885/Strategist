# แผนและเอกสารออกแบบรายละเอียด: Strategist v2 (`San11-RE` — Clean-Room RTK11 Reverse-Engineering Edition)

> [!IMPORTANT]
> เอกสารฉบับนี้เป็น **พิมพ์เขียวเชิงวิศวกรรม (Engineering Blueprint)** สำหรับสร้างเกมเวอร์ชันใหม่ (**v2: `San11-RE`**) ที่ยกระดับจาก v1 MVP ([`feat/rotk11-mvp`](file:///D:/example/Strategist/README.md)) จากเกมที่ "ได้แรงบันดาลใจจาก RTK11" ไปสู่ **Clean-Room Reverse-Engineered Engine** ที่ถอดแบบสถาปัตยกรรม โครงสร้างตารางข้อมูล สูตรคำนวณคณิตศาสตร์ ระบบ Hook แบบ **San11PK + PK2.2/SIRE** และกลไกยุทธศาสตร์เชิงลึกของ *Romance of the Three Kingdoms XI (Power Up Kit)* อย่างครบถ้วน โดยไม่คัดลอกไฟล์ไบนารีหรือ Assets ที่มีลิขสิทธิ์

---

## 1. เปรียบเทียบ v1 MVP vs v2 (`San11-RE`)

| มิติ | v1 MVP (`feat/rotk11-mvp`) | v2 (`San11-RE` — Reverse-Engineering Edition) |
| :--- | :--- | :--- |
| **ขนาดแผนที่ & ภูมิประเทศ** | `16×12` Hex, 8 ภูมิประเทศ, 1 เมือง = 1 ช่อง | สูงสุด **`200×200` Odd-R Hex** (40,000 ช่อง), **16 ภูมิประเทศ**, แบ่งอาณาเขต `areaId`, ฐาน 3 ชนิด (**เมือง / ด่าน / ท่าเรือ**) |
| **การเคลื่อนที่ & ZOC** | เดินตามระยะพื้นฐาน ไม่มี ZOC | **ZOC (Zone of Control) แท้แบบ San11**, ผ่านทัพพันธมิตรได้, Matrix ค่าเดินแยกตามเหล่าทัพ×ภูมิประเทศ, สกิล `遁走` (หลบหลีก ZOC) |
| **โครงสร้างกองทัพ** | 1 ขุนพลหลัก, 4 เหล่าทัพ (หอก/ง้าว/ธนู/ม้า) | **3 ขุนพลต่อ 1 ทัพ** (แม่ทัพ + รอง 2), **10 ประเภททัพ** (ดาบ/หอก/ง้าว/ธนู/ม้า/กระทุ้ง/หอตีเมือง/เครื่องยิงหิน/รถไฟ/กองลำเลียง) + **3 ระดับเรือรบ** |
| **สูตรคำนวณการรบ** | สูตรเส้นตรงอย่างง่าย | **San11PK Master Damage Formula** (กำลังสองของ `Atk²−Def²`, `RatioPart`, `ScalePart`, กฎ "บวกเพิ่มไม่ลดทอน" ของรองแม่ทัพ, Assist Attack) |
| **ขุนพล & ความสัมพันธ์** | 5 ค่าสถานะ, 10 Trait, ไม่มี Affinity/Loyalty | 5 ค่าสถานะ + EXP, 6 Aptitude (`C–S`), **วงแหวน Affinity `0–149`**, สาบาน/คู่สมรส/ชอบ/เกลียด, Loyalty, ยศ/เพดานทหาร, **100 สกิล (Event-Driven)** |
| **เศรษฐกิจ & โลจิสติกส์** | ทอง+ข้าวเพิ่มทุกเทิร์น, 6 สิ่งปลูกสร้าง Lv.1 | **ทองเก็บทุกวันที่ 1 ของเดือน, ข้าวเก็บปีละครั้งวันที่ 1 เดือน 7**, ตลาดแลกข้าว `1:3–1:7`, **PUK รวมสิ่งปลูกสร้าง Lv.1→3**, สายส่งเสบียง & ภาวะอดอยาก |
| **กลยุทธ์สนามรบ** | 3 อุบาย, 2 สิ่งปลูกสร้างสนามรบ | อุบายครบชุด + **กับดักไฟระเบิดลูกโซ่ (Chain-Fire)**, กลองศึก/แท่นดนตรี/ค่าย/ป้อม/หินถล่ม, **32 เทคโนโลยี (8 สาย×4 ขั้น)** ใช้ `TP` |
| **ระบบย่อย & การทูต** | โต้วาทีอย่างง่าย, AI ฝ่ายเดียว, ไม่มีการทูต | **ดวล 3v3 Tag-Team**, **โต้วาทีฉบับเต็ม (Rage Mode)**, **การทูต/พันธมิตร/ไถ่ตัวเชลย/แนวร่วม**, **ระบบเขตปกครอง (District AI)** |
| **เครื่องมือ Reverse Engineering** | ไม่มี | **PK2.2-Style Hook Registry (`FUNC_100..265`)**, **Formula Inspector HUD** ดูสมการคำนวณสดทุกการโจมตี, Deterministic Seed & Replay |

---

## 2. สถาปัตยกรรมระบบ (4-Layer Clean-Room San11 Architecture)

ออกแบบให้แยก **Headless Simulation Core** ออกจาก **Renderer/UI** 100% เพื่อรองรับ Unit Test เทียบสูตร San11PK, Deterministic Replay, AI Simulation และระบบ Modding Hooks

```mermaid
flowchart TB
    subgraph Client["Layer 4: Presentation & Tools (apps/san11-web)"]
        Pixi["PixiJS v8 WebGL 2.5D Hex Map<br/>Chunked 200x200 + Ink-Wash Shaders"]
        HUD["React 19 Classic San11 HUD<br/>Minimap, Radial Menu, Cut-ins"]
        Inspector["RE Formula Inspector & Debug Panel<br/>Live Formula Breakdown + Hook Monitor"]
    end

    subgraph AI["Layer 3: Strategic & Tactical AI (packages/san11-ai)"]
        ForceAI["Force Strategy Planner<br/>Diplomacy, Tech, War Targets"]
        DistrictAI["District / Corps Delegation<br/>Logistics, Convoys, Domestic"]
        TacticalAI["Unit Utility AI<br/>ZOC Pathing, Tactic/Stratagem EV"]
    end

    subgraph Core["Layer 2: Deterministic Simulation Core (packages/san11-core)"]
        CmdBus["Command Dispatcher & Turn State Machine<br/>10-Day Xun Loop + Seeded PRNG"]
        Hooks["PKHookRegistry (FUNC_100..265)<br/>Moddable Formulas & Skill Event Bus"]
        Subsystems["Subsystems: Combat / Stratagem / ZOC / Economy<br/>Logistics / Diplomacy / Duel / Debate / Tech"]
    end

    subgraph Data["Layer 1: Relational Data & Schemas (packages/san11-data)"]
        Tables["San11-Equivalent Entity Tables<br/>Person, Force, District, Base, Unit, Skill, Tech"]
        Scenarios["Scenario Packs + Binary/JSON Snapshots<br/>Jingzhou 48x48 / Chibi 64x48 / China 200x200"]
    end

    Client -->|"Dispatch Commands"| CmdBus
    Client -.->|"Read State + Trace Logs"| Inspector
    AI -->|"Dispatch Commands"| CmdBus
    CmdBus --> Subsystems
    Subsystems <--> Hooks
    Subsystems <--> Tables
    Scenarios --> Tables
    CmdBus -.->|"State Diff & Animation Events"| Pixi
    CmdBus -.->|"UI Snapshot"| HUD
```

### หลักการสำคัญของ Core Engine
1. **Deterministic Simulation:** ทุกการสุ่ม (คริติคอล, อุบาย, จับกุม, อีเวนต์ฤดูกาล) ผ่าน Seeded PRNG (`xoshiro128**`) ที่ผูกกับ `GameState.rngState` ทำให้บันทึก Replay ได้เป็นไฟล์ขนาดเล็ก (เก็บเฉพาะ Command Log) และทดสอบซ้ำได้ 100%
2. **Command + Event Trace Pattern:** ทุกคำสั่งสร้าง `FormulaTrace` แนบมากับผลลัพธ์ เช่น Breakdown ค่า `DmgCoeff`, `Atk²`, `Def²`, `RatioPart`, `ScalePart`, `Modifiers` เพื่อให้ **RE Formula Inspector** แสดงสมการสดให้ผู้เล่น/นักพัฒนาตรวจสอบได้เหมือนเปิด Debugger ดู `San11PK.exe`
3. **PK2.2 / SIRE Hook Architecture:** แยกสูตรคำนวณทุกตัวเป็นฟังก์ชันที่ลงทะเบียนผ่าน `HookId` (คล้าย `pk::set_func` ของ PK2.2) ทำให้สามารถสลับโหมด **Vanilla San11PK** ↔ **SIRE Rebalance** ↔ **Custom Mod** ได้โดยไม่แก้โค้ดแกนกลาง

---

## 3. โครงสร้างข้อมูลเชิงลึก (Relational Entity Model)

แทนที่จะเก็บข้อมูลซ้อนกันแบบ Tree ลึก เราใช้ **Flat Relational Tables อ้างอิงด้วย Integer ID** (เหมือน Struct Array ในหน่วยความจำของ San11 เช่น `person[0..849]`, `building[0..999]`, `unit[0..999]`, `force[0..46]`) เพื่อความเร็วสูงสุดในการคำนวณและ Serialize

```mermaid
erDiagram
    FORCE ||--o{ DISTRICT : "delegates"
    FORCE ||--o{ DIPLOMACY : "relations"
    DISTRICT ||--o{ BASE : "governs"
    BASE ||--o{ FACILITY : "owns dev_slots"
    BASE ||--o{ PERSON : "stations"
    FORCE ||--o{ UNIT : "commands"
    UNIT ||--|{ PERSON : "leader + 2 deputies"
    PERSON }o--|| SKILL : "innate skill"
    PERSON }o--o{ PERSON : "sworn/spouse/like/hate"
    FORCE }o--o{ TECH : "researched"
    HEX_TILE }o--|| BASE : "areaId territory"
    HEX_TILE ||--o| FIELD_STRUCTURE : "fort/trap/tower"
```

### สเปกตารางข้อมูลหลัก (`packages/san11-core/src/schema/`)

#### 3.1 `HexMap` & `HexTile` (Odd-R Coordinate System)
- ขนาดมาตรฐานรองรับได้ตั้งแต่ `48×48` ไปจนถึง **`200×200`** (`uint32` packed flat arrays / TypedArrays สำหรับความเร็วในการทำ Pathfinding และ ZOC)
- **16 ประเภทภูมิประเทศ (Terrain IDs `0..15`):**
  - **บก:** `0: grass` (ทุ่งหญ้า), `1: earth` (พื้นดิน), `2: sand` (ทราย — ม้าวิ่งเร็ว, กับดักขุดได้), `3: wetland` (หนองน้ำ — เดินช้ามาก, ห้ามใช้ท่าบางชนิด), `4: poison` (บึงพิษ — เสียทหารทุกเทิร์นเว้นมีสกิล `解毒`), `5: forest` (ป่า — ลามไฟ/ซุ่ม/หอก-ธนูได้เปรียบ/ห้ามชาร์จม้า), `6: mountain_path` (ทางเขาแคบ — สร้างกับดักหินถล่มได้), `7: highland` (ที่ราบสูง), `8: ford` (หาดตื้น — ข้ามน้ำไม่ต้องใช้เรือ), `9: road` (ถนนหลวง — ลดค่าเดิน), `10: cliff` (หน้าผาผ่านไม่ได้)
  - **น้ำ:** `11: river` (แม่น้ำ — แปลงเป็นเรืออัตโนมัติ), `12: sea` (ทะเล/แม่น้ำกว้าง), `13: bridge` (สะพาน)
  - **พื้นที่ฐาน:** `14: base_footprint` (ตัวเมือง/ด่าน/ท่าเรือ), `15: dev_slot` (ช่องพัฒนาเศรษฐกิจรอบเมือง 10–18 ช่องต่อเมือง)
- **ข้อมูลต่อช่อง:** `terrainId`, `areaId` (ขึ้นกับเมืองใด), `elevation` (ความสูงสำหรับเรนเดอร์ 2.5D), `ownerForceId`, `unitId | -1`, `structureId | -1`, `fireTurns`, `isRoad`, `trapData`

#### 3.2 `Base` (ฐานที่มั่น 3 ชนิดเหมือน San11)
- `type`: `'city'` (เมืองใหญ่ มีพื้นที่ `dev_slot` 10–18 ช่อง, สร้างเศรษฐกิจ/โรงอาวุธ/ค่ายทหาร) | `'gate'` (ด่านภูเขา ขวางคอขวดยุทธศาสตร์, ป้องกันสูงมาก) | `'port'` (ท่าเรือ คุมเส้นทางน้ำและจุดขึ้นบก)
- `hp / maxHp`, `gold`, `food`, `troops`, `energy` (กำลังใจทหาร `0–100`, ขยายถึง `120` ด้วย Tech), `order` (ความสงบ `0–100`), `weapons` (`spear`, `halberd`, `bow`, `horse`, `ram`, `tower`, `catapult`, `juggernaut`, `towerShip`, `warship`), `devSlots[]`

#### 3.3 `Person` (ขุนพล)
- **Core Stats (`1–100`, max `120`):** `lead`, `war`, `int`, `pol`, `cha` + `statExp[5]` (สะสมจากการรบ/บริหารเพื่อเพิ่มค่าสถานะ)
- **6 Aptitudes (`0:C, 1:B, 2:A, 3:S`):** `spear`, `halberd`, `bow`, `cavalry`, `siege`, `navy` + `aptitudeExp[6]`
- **Hidden & Social Matrix:**
  - `affinity: 0..149` (วงกลมสมมาตร — ระยะห่าง $\Delta_{\text{aff}} = \min(|a-b|,\ 150 - |a-b|)$)
  - `relationships`: `swornGroupId`, `spouseId`, `fatherId`, `likedIds[]`, `hatedIds[]`
  - `personality`: `'timid' | 'calm' | 'bold' | 'reckless'`
  - `ambition`, `loyalty` (`0–100`), `merit` (ความดีความชอบ → เลื่อนยศ), `rankId` (กำหนดเพดานทหาร `5,000 → 18,000`)
  - `skillId` (1 สกิลหลัก + ช่องเสริมตามกติกา PUK/Mod)
  - `status`: `'active' | 'deployed' | 'moving' | 'captive' | 'free' | 'unborn' | 'dead'`
  - `actionDone: boolean`, `birthYear`, `deathYear`, `appearanceYear`

#### 3.4 `Unit` (กองทัพในสนามรบ)
- `officers: [leaderId, deputy1Id?, deputy2Id?]` (จัดได้ 1–3 นาย; ยศสูงสุดเป็นแม่ทัพหลักโดยอัตโนมัติ)
- `weaponId`: `sword` (ฉุกเฉินไม่มีอาวุธ), `spear`, `halberd`, `bow`, `cavalry`, `ram`, `tower`, `catapult`, `juggernaut`, `transport` (กองลำเลียง)
- `shipId`: `raft` (แพ/เรือเล็กฟรี), `towerShip` (เรือหอรบ), `warship` (เรือประจัญบาน)
- `troops`, `maxTroops`, `will` (`0–120`), `food`, `gold`, `carriedWeapons` (สำหรับกองลำเลียง)
- `status`: `'normal' | 'confused' | 'stunned' | 'routed'`, `statusTurns`
- `pos: { x, y }`, `actionDone`, `hasMoved`, `originBaseId`

---

## 4. สูตรคำนวณแบบ Reverse Engineering (Exact San11PK Math)

> [!NOTE]
> สูตรทั้งหมดด้านล่างถอดแบบจากงานวิจัย Reverse Engineering ของชุมชน San11PK (`红色三倍速高达`, `SIRE`, `PK2.2`) และจัดทำเป็น **Pure Functions** ใน `packages/san11-core/src/formulas/` พร้อมชุดทดสอบ **Golden-Master Unit Tests**

### 4.1 สูตรคำนวณค่าพลังทัพ 3 ขุนพล ("บวกเพิ่ม ไม่ลดทอน")

เมื่อจัดทัพประกอบด้วย แม่ทัพหลัก ($L$) และรองแม่ทัพ ($D_1, D_2$):

1. **ค่าความสัมพันธ์ตัวหาร ($A$):**
   - สาบานเป็นพี่น้อง (`Sworn`) หรือ คู่สมรส (`Spouse`): $A = 1$ (ดึงค่าสูงกว่ามาใช้เต็ม 100%)
   - ชื่นชม/สนิทสนม (`Liked`): $A = 2$ (+50% ของส่วนต่าง)
   - ทั่วไป (`Normal`): $A = 4$ (+25% ของส่วนต่าง)
   - เกลียดชัง (`Hated`): $A = \infty$ (ไม่บวกเพิ่ม)

2. **Effective Stat สำหรับ Attack (`WAR`) และ Defense (`LEAD`):**
   $$\text{EffStat} = \text{Stat}_L + \sum_{d \in \{D_1, D_2\}} \left\lfloor \frac{\max(0,\ \text{Stat}_d - \text{Stat}_L)}{A(L, d)} \right\rfloor$$
   *(รองแม่ทัพที่ค่าพลังต่ำกว่าแม่ทัพหลักจะไม่ดึงค่าพลังลง — กฎ "只加不减")*

3. **Effective INT และ Aptitude:**
   $$\text{UnitINT} = \max(\text{INT}_L,\ \text{INT}_{D_1},\ \text{INT}_{D_2})$$
   $$\text{UnitApt} = \max(\text{Apt}_L,\ \text{Apt}_{D_1},\ \text{Apt}_{D_2})$$

4. **Unit Attack & Defense สุดท้าย:**
   $$\text{UnitATK} = \left\lfloor (\text{EffWAR} \times W_{\text{atk}}(\text{weapon}) + B_{\text{tech}}) \times M_{\text{apt}}(\text{UnitApt}) \right\rfloor$$
   $$\text{UnitDEF} = \left\lfloor (\text{EffLEAD} \times W_{\text{def}}(\text{weapon}) + B_{\text{tech}}) \times M_{\text{apt}}(\text{UnitApt}) \right\rfloor$$
   - ตัวคูณความถนัด $M_{\text{apt}}$: `S = 1.0`, `A = 0.9`, `B = 0.8`, `C = 0.7`, `Sword = 0.6` (อัปเกรด Tech สายอาวุธเพิ่มโบนัส +10% ถึง +15%)
   - **Skills:** สกิลติดตัวของขุนพลทั้ง 3 นาย **ทำงานพร้อมกัน (Stacking)**

---

### 4.2 Master Combat Damage Formula (สูตรความเสียหายหลักของ San11PK)

$$\text{Damage} = \left\lfloor \left[ \left( \sqrt{\text{DmgCoeff} \times 64} + \max\!\left(0, \left\lfloor \frac{\text{Atk}^2 - \max(40, \text{Def})^2}{300} \right\rfloor\right) + \max\!\left(0, \left\lfloor \frac{T_{\text{atk}} - T_{\text{def}}}{2000} \right\rfloor\right) + 50 \right) \times 10 \times \text{RatioPart} \times \text{ScalePart} \right] \times \text{Modifiers} \right\rfloor$$

โดยองค์ประกอบย่อยคำนวณดังนี้:
- **`DmgCoeff` (ค่าสัมประสิทธิ์ท่าโจมตี):**
  - โจมตีปกติประชิด = `10`, โจมตีปกติระยะไกล (ธนู) = `0`
  - หอก (Spear) ขั้น 1 / 2 / 3 = `25 / 30 / 35` (ผลักถอย / ทะลวง / วนรอบทำให้สับสน)
  - ง้าว (Halberd) ขั้น 1 / 2 / 3 = `25 / 30 / 33` (ดึงเข้า / กวาด 3 ช่อง / กวาดรอบตัว 6 ช่อง)
  - ธนู (Bow) ขั้น 1 / 2 / 3 = `10 / 20 / 25` (ศรเพลิง / ทะลุแนวตรง / ฝนธนู AoE)
  - ม้า (Cavalry) ขั้น 1 / 2 / 3 = `30 / 35 / 40` (พุ่งชนมีโอกาสบาดเจ็บแม่ทัพ / ผลักถอย / ชาร์จทะลวง 2 ช่อง)
  - อาวุธตีเมือง: `Ram = 20` (โบนัสหนักต่อ HP สิ่งปลูกสร้าง), `FireArrow = 15`, `Catapult = 35` (AoE 7 ช่อง)
  - เรือรบ ขั้น 1 / 2 / 3 = `15 / 25 / 35`
- **`RatioPart` (ดุลกำลังรบสองฝ่าย):**
  $$A = (\lfloor T_{\text{atk}} \times 0.01 \rfloor + 300) \times (\text{Atk} + 50)^2, \quad B = (\lfloor T_{\text{def}} \times 0.01 \rfloor + 300) \times (\text{Def} + 50)^2$$
  $$\text{RatioPart} = \frac{\text{trunc}(100 \cdot \frac{A}{A+B} - 50) + 50}{100}$$
- **`ScalePart` (เส้นโค้งรากที่สองของจำนวนทหาร + หอกลองศึก):**
  $$\text{ScalePart} = \min\!\left(\sqrt{\lfloor T_{\text{atk}} / 4 \rfloor},\ 40\right) \times 0.00047619 \times M_{\text{drum}} + \lfloor T_{\text{atk}} / 200 \rfloor \times 0.01$$
- **`Modifiers` (ตัวคูณต่อเนื่อง):**
  $$\text{Modifiers} = M_{\text{crit}} \times M_{\text{counter}} \times M_{\text{tech}} \times M_{\text{skill}} \times M_{\text{terrain}} \times M_{\text{diff}}$$
  - คริติคอล ($M_{\text{crit}}$): `1.15` (และเพิ่มผลพิเศษ เช่น ผลักไกลขึ้น, สับสน 2 เทิร์น, ลดกำลังใจหนัก)
  - ชนะทางเหล่าทัพ ($M_{\text{counter}}$): **หอก > ม้า > ง้าว > หอก** (`1.15` vs `0.85`), ม้า > ธนู (`1.15`), อาวุธตีเมืองแพ้ประชิด (`0.80`)
  - เทคโนโลยี ($M_{\text{tech}}$): ขั้นฝึกฝน `1.10`, ขั้นหัวกะทิ `1.15`
- **Assist Attack (โจมตีประสาน):** พันธมิตรที่ประชิดเป้าหมายมีโอกาสตีซ้ำฟรี (100% หากเป็นพี่น้องสาบาน/คู่สมรส/มีสกิล `輔佐`, ลดหลั่นตาม Affinity)
- **Counter-Attack (ตีโต้):** เกิดขึ้นเฉพาะการโจมตีประชิดใส่เป้าหมายที่ไม่ได้สับสน (ยกเว้นท่าไม้ตายบางชนิดหรือสกิล `反撃` / ง้าวมีเกราะลดตีโต้)

---

### 4.3 สูตรอุบาย (Stratagem Success, Crit & Overrides)

1. **ลำดับการตรวจสอบพิเศษ (Priority Overrides — เหมือน San11 100%):**
   - เป้าหมายมีสกิล `洞察` (Insight — จูล่ง): **ล้มเหลวทันที 0%**
   - เป้าหมายมีสกิล `明鏡` / `規律` / `沉着`: ป้องกันสถานะเฉพาะทางทันที
   - ผู้ใช้มีสกิล `神算` (Divine Strategy — ขงเบ้ง) และ $\text{INT}_{\text{atk}} > \text{INT}_{\text{def}}$: **สำเร็จ 100% + คริติคอล 100%**
   - ผู้ใช้มีสกิล `虚実` (โจโฉ) และ $\text{INT}_{\text{atk}} > \text{INT}_{\text{def}}$: **สำเร็จ 100%**
   - ผู้ใช้มีสกิล `火神` (จิวยี่): อุบายไฟสำเร็จ 100% หาก INT สูงกว่า + ความเสียหายไฟ ×2
2. **สูตรพื้นฐานเมื่อไม่ติด Override:**
   $$P_{\text{base}} = \text{clamp}\!\left(55 + (\text{INT}_{\text{atk}} - \text{INT}_{\text{def}}) \times K_{\text{strat}} + O_{\text{personality}} + B_{\text{abnormal}} + B_{\text{terrain}},\ 5,\ 95\right)$$
   - เป้าหมายติดสถานะผิดปกติอยู่แล้ว: $B_{\text{abnormal}} = +10\%$
   - นิสัยเป้าหมาย ($O_{\text{personality}}$): `Reckless (+3%)`, `Bold (+1%)`, `Calm (-1%)`, `Timid (-3%)`
   - หากล้มเหลวและเป้าหมายมีสกิล `反計` (สุมาอี้) + $\text{INT}_{\text{def}} > \text{INT}_{\text{atk}}$: **สะท้อนอุบายกลับใส่ผู้ใช้ทันที!**
   - สกิล `連環` (บังทอง): อุบายที่สำเร็จจะ **ชิ่งใส่ศัตรูที่อยู่ติดเป้าหมายเพิ่มอีก 1 ทัพ**
   - สกิล `百出` (ซุนฮิว): ลดค่ากำลังใจ (Will) ในการใช้ทุกอุบายเหลือเพียง **1 หน่วย**!

---

### 4.4 ระบบ ZOC & Movement Matrix

- **ZOC Rule:** เมื่อทัพเดินเข้าสู่ช่องที่ประชิด (ระยะ 1 Hex) ศัตรูที่ไม่ได้ติดสถานะ `Confused/Stunned` หรือป้อม/เมืองศัตรู ค่า Movement ที่เหลือในเทิร์นนั้นจะ **ถูกตัดเป็น 0 ทันที** (เดินอ้อมไม่ได้ในเทิร์นเดียว)
- **ข้อยกเว้น ZOC:** สกิล `遁走` (Escape), ทัพที่กำลังถอยเข้าเมือง/ด่าน/ท่าเรือฝ่ายตนเอง, หรือศัตรูติดสถานะสับสน
- **ค่า Movement พื้นฐานต่อเทิร์น:** `Cavalry = 32`, `Sword/Spear/Halberd/Bow/Transport = 22–24`, `Siege = 16–18` (+Tech/Skill `行軍` +4)

---

### 4.5 เศรษฐกิจ ปฏิทิน 10 วัน และระบบโลจิสติกส์เสบียง

- **จังหวะปฏิทิน 36 เทิร์น/ปี (10 วัน = 1 เทิร์น):**
  - **วันที่ 1 ของทุกเดือน (12 ครั้ง/ปี):** เก็บภาษีทองคำจากตลาด + หักเงินเดือนขุนพล + ตรวจเหตุการณ์โจร/กบฏหาก `Order < 80`
  - **วันที่ 1 เดือน 7 (ปีละ 1 ครั้ง — เอกลักษณ์ San11):** เก็บเกี่ยวข้าวทั้งปีจากนาข้าวและยุ้งฉาง! ทำให้ผู้เล่นต้องคำนวณเสบียงตลอด 36 เทิร์น และใช้พ่อค้าแลกทอง↔ข้าวตามอัตราตลาดที่ผันผวนรายเดือน (`1:3` ถึง `1:7`)
  - **ฤดูกาล (Spring / Summer / Autumn / Winter):** เปลี่ยนทิศลม (ส่งผลต่อการลามไฟ!), ภัยพิบัติ (ตั๊กแตน/โรคระบาด/น้ำท่วม/หิมะตกเพิ่มค่าเดิน), และการเก็บเกี่ยวอุดมสมบูรณ์
- **การบริโภคเสบียงกองทัพ (Supply Consumption):**
  $$\text{FoodPerTurn} = \max\!\left(10,\ \left\lceil \frac{\text{Troops}}{1000} \times R_{\text{supply}} \right\rceil\right)$$
  - หาก `Unit.food === 0`: สูญเสียกำลังใจ `-15/เทิร์น` และทหารหนีทัพ `10–15%/เทิร์น` จนทัพแตก! ต้องส่ง **กองลำเลียง (Transport Unit)** จากเมืองหลังบ้านมาเติมเสบียงกลางสนามรบ หรือยึดท่าเรือ/ด่านหน้าเป็นฐานส่งกำลังบำรุง
- **PUK Facility Absorption (รวมสิ่งปลูกสร้าง Lv.1 → Lv.2 → Lv.3):**
  - สร้าง `Market` / `Farm` / `Barracks` / `Forge` / `Stable` บนช่อง `dev_slot` ที่ติดกัน แล้วสั่ง **Absorb (รวมร่าง)** เพื่ออัปเกรดเป็น Lv.2 (รายได้ 1.5×) และ Lv.3 (รายได้ 2.0×) โดยคืนช่องว่างให้สร้าง **โรงกษาปณ์ (`Mint` +50% ทองรอบข้าง)** หรือ **ยุ้งฉางใหญ่ (`Granary` +50% ข้าวรอบข้าง)**

---

### 4.6 สูตรจับกุมขุนพล (Capture) และความภักดี (Loyalty)

- เมื่อตีทัพศัตรูแตก (Troops เหลือ 0) และทัพศัตรูไม่ได้อยู่ติดฐานฝ่ายตนเอง:
  $$P_{\text{capture}} = \text{Base}(25\%) + B_{\text{surrounded}} + B_{\text{skill}}(\text{捕縛} \Rightarrow 100\%) - R_{\text{horse}}(\text{ม้าดี/สกิล 強運/血路} \Rightarrow 0\%)$$
- เชลยสามารถ **เกลี้ยกล่อม (Recruit)**, **ขังไว้รอเจรจาไถ่ตัว (Ransom)**, **ปล่อยตัว (เพิ่มชื่อเสียง/ความสัมพันธ์)** หรือ **ประหาร (สร้างความแค้น `Hated` กับญาติ/พี่น้องสาบาน!)**

---

## 5. ระบบย่อยครบชุดของ San11PK (Core Subsystems)

### 5.1 ระบบ 100 สกิลแบบ Event-Driven (`SkillRegistry`)
แทนที่จะเขียน `if/else` กระจายทั่วโค้ด ทุกสกิลจะลงทะเบียนเป็น **Declarative Modifiers / Event Listeners** ผูกกับ Hook ของ Engine แบ่งเป็น 7 หมวด:
1. **Movement & Terrain:** `行軍` (+Move), `遁走` (ทะลุ ZOC), `強行` (+Move ยกเว้นอาวุธหนัก), `長駆` (+Move ม้า), `操舵` (+Move เรือ), `踏破` (ลดโทษทางเขา/กับดัก)
2. **Offense & Critical:** `飛将` (ลิโป้ — ทะลุ ZOC + คริทุกเหล่าเมื่อ WAR สูงกว่า), `闘神` (เตียวหุย — คริหอก/ง้าว), `神将` (กวนอู — คริทุกโจมตีเมื่อ WAR สูงกว่า), `覇王` (เซี่ยงอวี่ — คริทุกท่า), `勇将`, `槍神/戟神/弓神/騎神`, `白馬` (ยิงธนูบนหลังม้า + คริ), `捕縛` (จับกุม 100%), `掃討/威風` (ลดกำลังใจศัตรูหนัก)
3. **Defense:** `藤甲` (ลดดาเมจกายภาพ 50% แต่โดนไฟ 2×), `金剛` (กันดาเมจต่ำกว่า 500), `不屈` (กันดาเมจเมื่อทหาร < 3,000), `鉄壁` (ไม่โดนโจมตีประสาน)
4. **Stratagem:** `神算`, `虚実`, `深謀`, `洞察`, `反計`, `火神`, `連環`, `百出`, `鬼門` (สายฟ้า/เวทมนตร์), `秘計`, `看破`
5. **Support & Will:** `輔佐` (ตีประสานสูง), `昂揚` (ฆ่าทัพฟื้น Will +10), `奏楽` (ฟื้น Will พันธมิตรรอบตัวทุกเทิร์น), `詩想` (เพิ่มผลแท่นดนตรี), `怒髪` (โดนตีแล้วได้ Will), `護衛` (กันแม่ทัพบาดเจ็บ/ตาย)
6. **Domestic & Logistics:** `富豪` (+50% ทอง), `米道` (+50% ข้าว), `徴税`, `能吏` (ผลิตอาวุธ 2×), `繁殖` (ผลิตม้า 2×), `名声` (เกณฑ์ทหาร 1.5×), `眼力` (ค้นพบขุนพล 100%), `仁政` (ขุนพลไม่ลด Loyalty)
7. **Special / Disaster:** `風水` (กันภัยพิบัติ), `祈願` (โอกาสเก็บเกี่ยวทองคำ), `築城` (สร้างป้อม 2×), `搬運` (+Move กองลำเลียง)

### 5.2 ระบบวิจัยเทคโนโลยี 32 โหนด (8 Branches × 4 Tiers)
ใช้ **`Tech Points (TP)`** (แยกจาก AP) + ขุนพล 1–3 นายวิจัยใช้เวลา 1–3 เทิร์น:
- **4 สายอาวุธ (Spear / Halberd / Bow / Cavalry):** ขั้น 1 ปลดล็อกโบนัส → ขั้น 2 ฝึกฝน (+10%) → ขั้น 3 ความสามารถพิเศษ (เช่น ยิงข้ามป่า/หอกกันม้า/ง้าวเกราะหนัก/ยิงบนม้า) → ขั้น 4 เหล่าหัวกะทิ (+15% & เพดานกำลังใจ/พลัง)
- **สายฝึกฝน (`Training`):** เพิ่มกำลังใจสูงสุด `100→120`, เพิ่มทหารต่อทัพ `+3,000`, ฟื้นกำลังใจ
- **สายป้องกัน (`Defense`):** เพิ่ม HP เมือง/ป้อม, เพิ่มความแรงหอธนู/กับดัก, สร้างป้อมหิน/เครื่องยิงหิน
- **สายอุบายไฟ (`Fire`):** ปลดล็อกลูกไฟ/กับดักไฟใหญ่/รถพ่นไฟ `Juggernaut` / ขยายระยะจุดไฟ
- **สายบริหาร (`Admin`):** เพิ่ม AP recovery, ลดค่าบำรุง, เร่งพัฒนาเมือง, เพิ่มอัตราเกณฑ์ทหาร

### 5.3 ระบบสิ่งปลูกสร้างสนามรบ & ปฏิกิริยาลูกโซ่กับดักไฟ (Chain-Fire)
- **สิ่งปลูกสร้างป้องกัน:** `Camp` (ลดบริโภคเสบียงรอบตัว), `Fort / Citadel` (ป้องกัน + ยิงโต้), `Arrow Tower` (ยิงอัตโนมัติระยะ 2), `Catapult Tower` (ยิง AoE ระยะ 3), `Drum Platform` (+ATK รอบข้าง 3 ช่อง), `Music Platform` (+Will รอบข้างทุกเทิร์น)
- **กับดัก (Traps):** `Fire Pit` (หลุมไฟ), `Fire Ball` (ลูกไฟกลิ้ง 3 ช่อง), `Flame Orb` (ระเบิดไฟ AoE 7 ช่อง), `Poison Trap` (หมอกพิษ), `Rockfall` (หินถล่มเฉพาะทางเขา)
- **Chain Detonation Algorithm:** เมื่อช่องใดติดไฟหรือโดนลูกไฟ จะทำ BFS ตรวจกับดักไฟที่อยู่ในระยะระเบิดและ **จุดระเบิดต่อกันเป็นโดมิโนในเทิร์นเดียว** (พร้อมแอนิเมชันต่อเนื่องแบบ San11 — จุดเด่นศึกเซ็กเพ็กและศึกหุบเขาฮัวหยง!)

### 5.4 ระบบดวลตัวต่อตัว (San11 3-Officer Tag-Team Duel)
- เกิดขึ้นได้เมื่อสั่งท้าดวล (`Duel`) หรือสุ่มติดจากการชาร์จม้า/ท่าไม้ตาย
- **Stance 4 แบบ:** `Balanced`, `Aggressive` (+ATK / +Spirit แต่โดนหนัก), `Defensive` (ลดดาเมจ / ชะลอ), `Focus` (เร่งเกจ Spirit)
- **Spirit Gauge (`0–300`):** สะสมเพื่อปล่อยท่า **Critical Strike (100)**, **Defense Break (100)**, **Musou / Ultimate (200–300)**
- **Tag-Team:** หากมีรองแม่ทัพในทัพ สามารถเปลี่ยนตัวลงมาช่วยหรือรุมสู้ได้เมื่อจังหวะพร้อม!
- **ผลลัพธ์:** ชนะ = ลดกำลังใจศัตรูฮวบ + บาดเจ็บ/จับกุมแม่ทัพศัตรูทันที

### 5.5 ระบบโต้วาทีฉบับเต็ม (San11 Card Debate)
- ยกระดับจาก v1 ให้ครบเหมือน San11: การ์ด 3 หัวข้อ (`Reason / Time / Story`) ขนาด `Small / Mid / Large` + การ์ดพิเศษ (`Shout`, `Ignore`, `Calm`, `Think`, `Deceive`), ระบบ **เปลี่ยนหัวข้อกลางเกม**, และ **Rage Mode** (เกจโทสะเต็ม = เข้าโหมดคลั่ง 3 เทิร์น ตีแรงทุกใบ + การ์ดพิเศษ)

### 5.6 ระบบการทูตและเขตปกครอง (Diplomacy & District Delegation)
- **Diplomacy:** ความสัมพันธ์ `0–100` (`Hostile` → `Neutral` → `Trusted` → `Allied`), คำสั่ง: ส่งบรรณาการ, ขอสงบศึก (Truce 12–24 เดือน), จับมือพันธมิตร (Alliance), ขอกำลังเสริม, ไถ่ตัว/แลกเชลย, เกลี้ยกล่อมให้ยอมจำนน, และ **Coalition** (หลายก๊กร่วมมือต้านก๊กที่ใหญ่เกินไป)
- **District (軍団):** เมื่อยึดได้มากกว่า 3–4 เมือง ผู้เล่นสามารถตั้ง **เขตปกครองแนวหลัง** มอบหมายแม่ทัพใหญ่คุมเขตและกำหนดนโยบาย (`Send Supplies to Frontline`, `Attack City X`, `Develop Economy`) เพื่อลดภาระ Micromanagement เหมือน San11 ปลายเกม!

---

## 6. สถาปัตยกรรม Hook Engine & Reverse-Engineering Inspector

เพื่อให้สมกับคอนเซปต์ **"RTK11 Reverse Engineering"** เรามี 2 ฟีเจอร์ระดับวิศวกรรมที่ฝังอยู่ใน Core ตั้งแต่ Day 1:

### 6.1 `PKHookRegistry` (จำลอง Slot System ของ PK2.2)
```typescript
export enum HookId {
  FUNC_100_BUILD_COST = 100,
  FUNC_150_CITY_GOLD_INCOME = 150,
  FUNC_151_CITY_FOOD_INCOME = 151,
  FUNC_163_UNIT_ATK_DEF = 163,
  FUNC_168_UNIT_MOVE_COST = 168,
  FUNC_206_STRATAGEM_CHANCE = 206,
  FUNC_209_ATTACK_DAMAGE = 209,
  FUNC_210_COUNTER_DAMAGE = 210,
  FUNC_211_CAPTURE_CHANCE = 211,
  FUNC_212_FIRE_DAMAGE = 212,
  FUNC_255_AI_DISPATCH = 255,
}
```
- นักพัฒนา/ผู้เล่นสามารถเปิดโหมด **Preset** (`San11PK Vanilla` / `SIRE Balanced` / `Hardcore Realism`) หรือโหลด Custom JSON/JS Hook Overrides ได้ทันที

### 6.2 Live Formula Inspector (RE Debug Overlay)
- ปุ่มสลับมุมมอง `[RE Inspector]` บนหน้าจอเกม:
  - คลิกที่บันทึกการรบหรือชี้เมาส์ที่เป้าหมายเพื่อดู **สมการตัวเลขจริงทุกขั้นตอน** (เช่น `Atk=104 (GuanYu 97 + ZhangFei 98/A=1) × S(1.0)`, `DmgCoeff=35`, `RatioPart=0.61`, `ScalePart=1.18`, `Crit=1.15` → `Damage = 2,418`)
  - ดู Layer ข้อมูลดิบบนแผนที่ได้แบบ Overlay: **ZOC Heatmap**, **Area Territory Borders**, **Supply Line Reach**, **AI Threat / Utility Scores**

---

## 7. โครงสร้างโปรเจกต์ & Tech Stack แนะนำ

แนะนำให้ขึ้น **Branch ใหม่** (เช่น `feat/san11-re`) หรือสร้างเป็น **Workspace Monorepo** เพื่อรักษา v1 MVP (`feat/rotk11-mvp`) ไว้เปรียบเทียบและอ้างอิงได้อย่างสะอาด:

```text
strategist/
├── packages/
│   ├── san11-core/          # Headless Deterministic Engine (Zero DOM/React deps)
│   │   ├── schema/          # Relational tables, Types, Binary/JSON Codec
│   │   ├── map/             # Odd-R 200x200 Grid, ZOC, Dijkstra/A*, Chain-Fire BFS
│   │   ├── formulas/        # Exact San11PK math + FormulaTrace generator
│   │   ├── hooks/           # PKHookRegistry (FUNC_100..265) + Skill Event Bus
│   │   ├── subsystems/      # Combat, Stratagem, Economy, Logistics, Tech, Diplomacy, Duel, Debate
│   │   └── __tests__/       # Golden-Master Formula Verification & Determinism tests
│   ├── san11-data/          # Master Tables (Officers, 100 Skills, 32 Techs, 16 Terrains) + Scenarios
│   └── san11-ai/            # Force Planner, District Delegation, Tactical Utility AI
└── apps/
    └── san11-web/           # React 19 (HUD/Modals/RE Inspector) + PixiJS v8 (WebGL 2.5D Hex Map)
```

### Tech Stack
- **Core & AI:** TypeScript 5.7+ (Strict), Seeded PRNG, TypedArrays สำหรับ Grid `200×200`, Vitest
- **Map Renderer:** **PixiJS v8 (WebGL2)** — เรนเดอร์แผนที่ `200×200` (40,000 ช่อง) ที่ **60 FPS** ผ่าน Chunked Tilemap + Viewport Culling + 2.5D Elevation/Ink-Wash Shaders + Smooth Zoom/Pan + Minimap Texture
- **HUD & Modals:** React 19 + CSS Ink-Wash Classic San11 Theme (Radial Context Menu เมื่อคลิก Hex/Unit, Cut-in Portrait สำหรับท่าไม้ตายและคริติคอล)
- **Audio (Procedural):** Web Audio API เสียงกลองศึก เสียงดาบ/ธนู/ไฟ และดนตรีบรรยากาศ (Zero external copyright assets)

---

## 8. แผนการพัฒนาแบบแบ่งเฟส (Phased Implementation Roadmap)

ทุกเฟสออกแบบให้ **Build ผ่าน, มี Golden-Master Tests ตรวจสอบสมการ, และเล่นทดสอบได้จริง** ไม่ต้องรอเสร็จทั้งหมด:

### Phase 0: Core Scaffolding, Schema & Formula Engine (Foundation)
- ตั้งค่า Monorepo (`san11-core`, `san11-data`, `san11-ai`, `san11-web`)
- สร้าง Relational Tables, Seeded PRNG, Command Bus, และ `PKHookRegistry`
- เขียนชุดสูตร San11PK (`UnitStats`, `MasterDamage`, `Stratagem`, `Capture`, `Supply`) พร้อม **Golden-Master Unit Tests** เทียบกับตารางตัวเลขมาตรฐานของ San11PK

### Phase 1: Hex World Engine, ZOC & 2.5D WebGL Map (`48×48` Playable Slice)
- พัฒนา `HexMap` (รองรับสูงสุด `200×200`, ช่วงแรกเริ่มทดสอบด้วยฉาก **ศึกเกงจิ๋ว 208 (`48×48`)** ที่มีเมือง + ด่าน + ท่าเรือ + แม่น้ำแยงซี)
- ระบบ ZOC, Movement Matrix 16 ภูมิประเทศ, Pathfinding (A* + ZOC stop)
- สร้าง **PixiJS v8 2.5D Ink-Wash Map Renderer** + Camera Zoom/Pan + Minimap + Overlay ZOC/Territory

### Phase 2: 3-Officer Military Combat, Siege, Naval & Chain-Fire
- ระบบจัดทัพ 3 ขุนพล (Leader + 2 Deputies) พร้อมกฎ Relationship Divisor และ Aptitude Inheritance
- ทัพครบ 10 ชนิด + เรือ 3 ระดับ + ท่าไม้ตายตามระดับ Aptitude (`B/A/S`) + Assist Attack + Counter-Attack
- อุบายสนามรบครบชุด + สิ่งปลูกสร้างสนามรบ (หอธนู/กลอง/แท่นดนตรี/ค่าย) + **กับดักไฟระเบิดลูกโซ่ (Chain-Fire BFS)**
- เปิดใช้งาน **RE Formula Inspector HUD** ดูสมการคำนวณสดในเกม

### Phase 3: Authentic San11 Economy, PUK Absorption & Logistics
- ปฏิทิน 10 วัน, ฤดูกาล, **เก็บทองทุกวันที่ 1 / เก็บข้าววันที่ 1 เดือน 7**, ตลาดแลกข้าวผันผวน
- ระบบ **PUK Facility Absorption (Lv.1 → Lv.2 → Lv.3)** + Mint / Granary / Academy
- ระบบ **กองลำเลียง (Transport Unit)**, สายส่งเสบียง, ภาวะอดอยาก, และระบบย้ายขุนพล/เชลยศึก

### Phase 4: 100 Skills, 32-Node Tech Tree, Duel, Debate & Diplomacy
- ทยอยเติมชุดสกิล 100 สกิลลงใน `SkillRegistry` (แบ่งกลุ่ม Core 40 สกิลสำคัญก่อน แล้วขยายครบ 100)
- **32-Node Tech Tree UI** และระบบสะสม `TP`
- **3v3 Tag-Team Duel Mini-Game** + **Full Card Debate (Rage Mode)**
- **Diplomacy System:** พันธมิตร, สงบศึก, ส่งบรรณาการ, ไถ่ตัวเชลย, และ Coalition

### Phase 5: Hierarchical AI & District Delegation
- **Tactical Utility AI:** ประเมิน ZOC, จุดกับดักไฟ, ลำดับการใช้ท่าไม้ตาย/อุบาย, การล้อมตีจับกุม
- **District / Corps AI:** บริหารเมืองแนวหลัง, ผลิตอาวุธ, และจัดส่งขบวนลำเลียงเสบียงขึ้นแนวหน้าอัตโนมัติ
- **Force Strategic AI:** การทูต, เลือกสายวิจัย Tech, และการวางเป้าหมายบุกยึดเมือง/ด่าน/ท่าเรือ

### Phase 6: Iconic Scenarios & Full-China Scale (`200×200`) + Modding Sandbox
- ฉาก **ศึกเซ็กเพ็ก (Red Cliffs 208 — `64×48`)** เน้นทัพเรือ ลมตะวันออก และ Chain-Fire
- ฉาก **แผนที่แผ่นดินจีนเต็มรูปแบบ (`200×200` — ยุคขุนศึก / สามก๊ก 207)** พร้อมเมือง/ด่าน/ท่าเรือครบภูมิภาค
- เครื่องมือ **Scenario & Hook Mod Editor** ส่งออก/นำเข้า JSON Mod Packs

---

## 9. ประเด็นสำคัญที่อยากให้คุณยืนยันก่อนเริ่มลงมือ (Decision Checkpoints)

ก่อนเริ่มสร้าง Phase 0 รบกวนยืนยันแนวทางใน 4 ข้อนี้ครับ:

1. **การจัดวางโค้ดเทียบกับ v1 MVP:**
   - **ตัวเลือก A (แนะนำ):** สร้าง Branch ใหม่ `feat/san11-re` แตกจาก `main` และวางเป็น Monorepo (`packages/san11-core`, `packages/san11-data`, `packages/san11-ai`, `apps/san11-web`) โดยยังคงเก็บ v1 ไว้ที่ branch `feat/rotk11-mvp`
   - **ตัวเลือก B:** เก็บทั้ง v1 และ v2 ไว้ใน repo เดียวกันคนละโฟลเดอร์ (`apps/v1-mvp`, `apps/v2-san11-re`)
2. **Renderer ของแผนที่:**
   - **ตัวเลือก A (แนะนำ):** **PixiJS v8 (WebGL 2D/2.5D)** — เบา เร็ว ลื่น 60fps แม้แผนที่ `200×200`, วาดธีมพู่กันจีนได้คมมาก
   - **ตัวเลือก B:** **Three.js (Full 3D Isometric Terrain)** — ใกล้เคียงกล้อง 3D หมุนได้ของ San11 แต่ใช้เวลาสร้าง Asset/Shader มากกว่า
3. **ความเป๊ะของสูตร San11PK:**
   - **ตัวเลือก A (แนะนำ):** ใช้สูตร **San11PK Vanilla** เป็น Default Preset + มี **SIRE Balanced Preset** ให้สลับได้ผ่าน `PKHookRegistry`
   - **ตัวเลือก B:** ปรับสมดุลใหม่ตั้งแต่ต้นให้เน้นเกมเพลย์กระชับ (ลดความโหดของสกิล `神算`/`飛将`)
4. **ขอบเขตฉากแรกสำหรับทดสอบ Phase 0–3:**
   - เริ่มด้วย **ฉากเกงจิ๋ว–เซ็กเพ็กขยาย (`48×48`, 3 ก๊ก: เล่าปี่ / โจโฉ / ซุนกวน, ~45 ขุนพล, 6 เมือง + 3 ด่าน + 4 ท่าเรือ)** เพื่อทดสอบทั้งทัพบก ทัพเรือ การทูต และโลจิสติกส์ ก่อนขยายเป็นแผนที่ใหญ่ `200×200` ใน Phase 6 — โอเคไหมครับ?
