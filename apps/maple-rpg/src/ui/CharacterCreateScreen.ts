import type { Archetype, ClassData, GameDatabase } from '../engine/types';
import { Player } from '../entities/Player';
import { drawMaplePlayer } from '../render/SpriteArt';
import type { SlotSummary } from '../systems/SaveSystem';

const HAIR_SWATCHES = [
  '#6b4226',
  '#1e293b',
  '#b45309',
  '#dc2626',
  '#2563eb',
  '#7e22ce',
  '#15803d',
  '#e2e8f0',
];

const ARCHETYPES: { id: Archetype; label: string; thai: string }[] = [
  { id: 'warrior', label: 'Warrior', thai: 'นักรบ (3 สาย)' },
  { id: 'archer', label: 'Bowman', thai: 'นักธนู (2 สาย)' },
  { id: 'mage', label: 'Magician', thai: 'นักเวท (3 สาย)' },
  { id: 'thief', label: 'Thief', thai: 'โจร (2 สาย)' },
  { id: 'pirate', label: 'Pirate', thai: 'โจรสลัด (2 สาย)' },
];

export interface CharacterCreateResult {
  slotIndex: number;
  name: string;
  classId: string;
  hairColor: string;
}

export class CharacterCreateScreen {
  private readonly el: HTMLElement;
  private readonly db: GameDatabase;
  private readonly onCreate: (result: CharacterCreateResult) => void;
  private readonly onLoadSlot: (slotIndex: number) => void;
  private readonly onDeleteSlot: (slotIndex: number) => void;

  private activeArchetype: Archetype = 'warrior';
  private selectedClassId = 'fighter';
  private selectedSlot = 0;
  private slots: SlotSummary[] = [];
  private charName = 'MapleHero';
  private hairColor = '#6b4226';
  private visible = false;
  private previewRaf: number | null = null;
  private previewPlayer: Player;

  constructor(
    container: HTMLElement,
    db: GameDatabase,
    onCreate: (result: CharacterCreateResult) => void,
    onLoadSlot: (slotIndex: number) => void,
    onDeleteSlot: (slotIndex: number) => void
  ) {
    this.el = container;
    this.db = db;
    this.onCreate = onCreate;
    this.onLoadSlot = onLoadSlot;
    this.onDeleteSlot = onDeleteSlot;
    this.previewPlayer = new Player(90, 128);
    this.previewPlayer.applyClassSetup(this.charName, this.selectedClassId, this.hairColor, db);

    this.el.addEventListener('click', this.onClick);
    this.el.addEventListener('input', this.onInput);
  }

  public get isVisible(): boolean {
    return this.visible;
  }

  public open(slots: SlotSummary[], preferredSlot = 0): void {
    this.slots = slots;
    // Default creation target to first empty slot if available
    const firstEmpty = slots.find((s) => !s.occupied);
    this.selectedSlot = firstEmpty ? firstEmpty.slotIndex : preferredSlot;
    this.visible = true;
    this.el.classList.remove('hidden');
    this.render();
    this.startPreviewLoop();
  }

  public updateSlots(slots: SlotSummary[]): void {
    this.slots = slots;
    if (this.visible) {
      this.render();
    }
  }

  public close(): void {
    this.visible = false;
    this.el.classList.add('hidden');
    if (this.previewRaf !== null) {
      cancelAnimationFrame(this.previewRaf);
      this.previewRaf = null;
    }
  }

  private readonly onInput = (e: Event): void => {
    const target = e.target as HTMLInputElement;
    if (target.id === 'cc-name-input') {
      this.charName = target.value.slice(0, 14);
      this.previewPlayer.name = this.charName.trim() || 'MapleHero';
    }
  };

  private readonly onClick = (e: MouseEvent): void => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset.action;

    if (action === 'archetype') {
      const arch = target.dataset.arch as Archetype | undefined;
      if (arch) {
        this.activeArchetype = arch;
        const first = Object.values(this.db.classes).find((c) => c.archetype === arch);
        if (first) {
          this.selectClass(first);
        }
        this.render();
      }
      return;
    }
    if (action === 'class') {
      const cid = target.dataset.classId;
      const cls = cid ? this.db.classes[cid] : undefined;
      if (cls) {
        this.selectClass(cls);
        this.render();
      }
      return;
    }
    if (action === 'hair') {
      const color = target.dataset.color;
      if (color) {
        this.hairColor = color;
        this.previewPlayer.hairColor = color;
        this.render();
      }
      return;
    }
    if (action === 'start') {
      const finalName = this.charName.trim() || 'MapleHero';
      this.close();
      this.onCreate({
        slotIndex: this.selectedSlot,
        name: finalName,
        classId: this.selectedClassId,
        hairColor: this.hairColor,
      });
      return;
    }
    if (action === 'select_slot') {
      this.selectedSlot = Number(target.dataset.slot ?? 0);
      this.render();
      return;
    }
    if (action === 'play_slot') {
      const slotIdx = Number(target.dataset.slot ?? 0);
      this.close();
      this.onLoadSlot(slotIdx);
      return;
    }
    if (action === 'delete_slot') {
      const slotIdx = Number(target.dataset.slot ?? 0);
      this.onDeleteSlot(slotIdx);
    }
  };

  private selectClass(cls: ClassData): void {
    this.selectedClassId = cls.id;
    this.hairColor = cls.defaultHairColor;
    this.previewPlayer.applyClassSetup(this.charName, cls.id, this.hairColor, this.db);
  }

  private startPreviewLoop(): void {
    if (this.previewRaf !== null) cancelAnimationFrame(this.previewRaf);
    const tick = (now: number): void => {
      if (!this.visible) return;
      const canvas = this.el.querySelector<HTMLCanvasElement>('#cc-preview-canvas');
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Soft sunlit Maple backdrop inside preview card
          const bg = ctx.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, '#38bdf8');
          bg.addColorStop(0.65, '#bae6fd');
          bg.addColorStop(1, '#4ade80');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          ctx.fillStyle = '#22c55e';
          ctx.fillRect(0, h - 32, w, 32);

          ctx.save();
          ctx.translate(w / 2, h - 26);
          ctx.scale(1.65, 1.65);
          this.previewPlayer.body.x = 0;
          this.previewPlayer.body.y = 0;
          drawMaplePlayer(ctx, this.previewPlayer, this.db, now / 1000);
          ctx.restore();
        }
      }
      this.previewRaf = requestAnimationFrame(tick);
    };
    this.previewRaf = requestAnimationFrame(tick);
  }

  private render(): void {
    const cls = this.db.classes[this.selectedClassId] ?? this.db.classes.fighter;
    const branchClasses = Object.values(this.db.classes).filter(
      (c) => c.archetype === this.activeArchetype
    );
    const skills = cls.skillIds
      .map((id) => this.db.skills[id])
      .filter(Boolean);

    this.el.innerHTML = `
      <div class="cc-panel">
        <div class="cc-header">
          <div>
            <div class="cc-title">MAPLESTORY CLASSIC — เลือกตัวละคร / สร้างตัวละคร (3 Slots)</div>
            <div class="cc-subtitle">เลือกเล่นจาก 3 ช่องเซฟ หรือสร้างสายอาชีพใหม่จาก 10 อาชีพคลาสสิก</div>
          </div>
        </div>

        <div class="cc-slots-bar">
          ${this.slots
            .map((s) => {
              const clsName = this.db.classes[s.classId]?.name ?? s.classId;
              const isSelected = s.slotIndex === this.selectedSlot;
              if (s.occupied) {
                return `
                  <div class="cc-slot-card occupied ${isSelected ? 'target' : ''}">
                    <div>
                      <div class="cc-slot-title">Slot ${s.slotIndex + 1}: ${s.name}</div>
                      <div class="cc-slot-sub">Lv.${s.level} ${clsName}</div>
                    </div>
                    <div class="cc-slot-actions">
                      <button class="mini-btn claim" data-action="play_slot" data-slot="${s.slotIndex}">เล่นต่อ</button>
                      <button class="mini-btn" data-action="select_slot" data-slot="${s.slotIndex}" title="สร้างทับช่องนี้">ทับ</button>
                      <button class="stat-close" data-action="delete_slot" data-slot="${s.slotIndex}" title="ลบตัวละคร">×</button>
                    </div>
                  </div>
                `;
              }
              return `
                <button class="cc-slot-card empty ${isSelected ? 'target' : ''}" data-action="select_slot" data-slot="${s.slotIndex}">
                  <div class="cc-slot-title">Slot ${s.slotIndex + 1} (ว่าง)</div>
                  <div class="cc-slot-sub">${isSelected ? '★ กำลังสร้างลงช่องนี้' : 'คลิกเพื่อสร้างตัวละครช่องนี้'}</div>
                </button>
              `;
            })
            .join('')}
        </div>

        <div class="cc-body">
          <!-- Left: Live Chibi Character Preview + Name + Hair -->
          <div class="cc-left">
            <canvas id="cc-preview-canvas" width="210" height="190"></canvas>

            <label class="cc-label">ชื่อตัวละคร (Name)</label>
            <input id="cc-name-input" class="cc-input" type="text" maxlength="14" value="${this.charName}" placeholder="MapleHero" />

            <label class="cc-label">สีผม (Hair Color)</label>
            <div class="cc-swatches">
              ${HAIR_SWATCHES.map(
                (hex) =>
                  `<button class="cc-swatch ${this.hairColor === hex ? 'active' : ''}" data-action="hair" data-color="${hex}" style="background:${hex}" title="${hex}"></button>`
              ).join('')}
            </div>

            <div class="cc-stats-box">
              <div class="cc-stat-title">ค่าสถานะตั้งต้น (${cls.primaryStat.toUpperCase()} หลัก)</div>
              <div class="cc-stat-grid">
                <span>HP <b>${cls.baseStats.maxHp}</b></span>
                <span>MP <b>${cls.baseStats.maxMp}</b></span>
                <span>STR <b>${cls.baseStats.str}</b></span>
                <span>DEX <b>${cls.baseStats.dex}</b></span>
                <span>INT <b>${cls.baseStats.int}</b></span>
                <span>LUK <b>${cls.baseStats.luk}</b></span>
              </div>
            </div>
          </div>

          <!-- Right: Archetype Tabs + Class Cards + Skills Preview -->
          <div class="cc-right">
            <div class="cc-arch-tabs">
              ${ARCHETYPES.map(
                (a) => `
                  <button class="cc-arch-tab ${this.activeArchetype === a.id ? 'active' : ''}" data-action="archetype" data-arch="${a.id}">
                    <div>${a.label}</div>
                    <small>${a.thai}</small>
                  </button>
                `
              ).join('')}
            </div>

            <div class="cc-class-grid">
              ${branchClasses
                .map(
                  (c) => `
                    <button class="cc-class-card ${c.id === this.selectedClassId ? 'selected' : ''}" data-action="class" data-class-id="${c.id}" style="--accent:${c.accentColor}">
                      <div class="cc-card-top">
                        <span class="cc-card-name">${c.thaiName}</span>
                        <span class="cc-card-tag">${c.branchLabel}</span>
                      </div>
                      <div class="cc-card-desc">${c.description}</div>
                    </button>
                  `
                )
                .join('')}
            </div>

            <div class="cc-skills-box">
              <div class="cc-stat-title">สกิลประจำสาย ${cls.name} (กด Shift / A / D / F)</div>
              <div class="cc-skills-grid">
                ${skills
                  .map(
                    (s) => `
                      <div class="cc-skill-pill">
                        <span class="cc-skill-key" style="border-color:${s.vfxColor};color:${s.vfxColor}">${s.hotkey}</span>
                        <div>
                          <div class="cc-skill-name">${s.name}</div>
                          <div class="cc-skill-desc">${s.description}</div>
                        </div>
                      </div>
                    `
                  )
                  .join('')}
              </div>
            </div>

            <button class="cc-start-btn" data-action="start">เริ่มผจญภัยด้วย ${cls.thaiName} (Slot ${this.selectedSlot + 1})!</button>
          </div>
        </div>
      </div>
    `;
  }
}
