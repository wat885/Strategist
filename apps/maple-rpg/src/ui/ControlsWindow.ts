import type { GameDatabase } from '../engine/types';
import type { Player } from '../entities/Player';

export class ControlsWindow {
  private readonly el: HTMLElement;
  private readonly player: Player;
  private readonly db: GameDatabase;
  private visible = false;

  constructor(container: HTMLElement, player: Player, db: GameDatabase) {
    this.el = container;
    this.player = player;
    this.db = db;
    this.el.addEventListener('click', this.onClick);
    this.render();
  }

  public get isVisible(): boolean {
    return this.visible;
  }

  public toggle(): void {
    this.visible = !this.visible;
    this.el.classList.toggle('hidden', !this.visible);
    if (this.visible) {
      this.render();
    }
  }

  public close(): void {
    this.visible = false;
    this.el.classList.add('hidden');
  }

  public refresh(): void {
    if (this.visible) {
      this.render();
    }
  }

  private readonly onClick = (e: MouseEvent): void => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (target?.dataset.action === 'close') {
      this.close();
    }
  };

  private render(): void {
    const cls = this.player.getClassData(this.db);
    const basic = this.db.skills[cls.basicSkillId];
    const s0 = this.db.skills[cls.skillIds[0]];
    const s1 = this.db.skills[cls.skillIds[1]];
    const s2 = this.db.skills[cls.skillIds[2]];
    const s3 = this.db.skills[cls.skillIds[3]];

    this.el.innerHTML = `
      <div class="stat-header">
        <span>KEY GUIDE — ปุ่มควบคุม (${cls.name})</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        <div class="key-group">
          <div class="key-group-title">การเคลื่อนที่ (Movement)</div>
          <div class="key-row"><span class="key-caps"><kbd>←</kbd> <kbd>→</kbd></span><span>เดินซ้าย / ขวา</span></div>
          <div class="key-row"><span class="key-caps"><kbd>↓</kbd></span><span>ก้มหมอบ (Prone)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>↑</kbd> / <kbd>↓</kbd></span><span>ปีนเชือก / บันได</span></div>
          <div class="key-row"><span class="key-caps"><kbd>Alt</kbd> / <kbd>Space</kbd></span><span>กระโดด (<kbd>↓</kbd>+กระโดด เพื่อลงชั้นล่าง)</span></div>
        </div>

        <div class="key-group">
          <div class="key-group-title">สกิลสาย ${cls.thaiName} (กดค้างตีรัวได้!)</div>
          <div class="key-row"><span class="key-caps"><kbd>Ctrl</kbd></span><span><b>${basic?.name ?? 'Attack'}</b> — โจมตีพื้นฐาน</span></div>
          <div class="key-row"><span class="key-caps"><kbd>Shift</kbd></span><span><b>${s0?.name ?? '-'}</b> — ${s0?.description ?? ''}</span></div>
          <div class="key-row"><span class="key-caps"><kbd>A</kbd></span><span><b>${s1?.name ?? '-'}</b> — (อัปใน K)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>D</kbd></span><span><b>${s2?.name ?? '-'}</b> — (อัปใน K)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>F</kbd></span><span><b>${s3?.name ?? '-'}</b> — (อัปใน K)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>V</kbd></span><span><b>${cls.thirdJobSkillId ? (this.db.skills[cls.thirdJobSkillId]?.name ?? '3rd Job') : '3rd Job'}</b> — สกิลคลาส 3 (Lv.6+)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>G</kbd></span><span><b>${cls.ultimateSkillId ? (this.db.skills[cls.ultimateSkillId]?.name ?? 'Ultimate') : 'Ultimate'}</b> — ท่าไม้ตาย (Lv.5+)</span></div>
        </div>

        <div class="key-group">
          <div class="key-group-title">ไอเทม & โต้ตอบ (Items & World)</div>
          <div class="key-row"><span class="key-caps"><kbd>Z</kbd></span><span>เก็บไอเทม / Meso (กดค้างกวาดของได้)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>1</kbd> / <kbd>2</kbd></span><span>กดใช้ยาเพิ่ม HP / MP</span></div>
          <div class="key-row"><span class="key-caps"><kbd>E</kbd> / <kbd>↑</kbd></span><span>คุยกับ NPC (ร้านค้า/เควส) / เข้า Portal วาร์ป</span></div>
          <div class="key-row"><span class="key-caps"><kbd>R</kbd></span><span>เกิดใหม่ที่ Henesys Park (เมื่อตาย)</span></div>
        </div>

        <div class="key-group">
          <div class="key-group-title">หน้าต่าง & ระบบ (Menus & System)</div>
          <div class="key-row"><span class="key-caps"><kbd>S</kbd> / <kbd>K</kbd></span><span>Stats (AP) / Skills (SP)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>I</kbd> / <kbd>Q</kbd> / <kbd>P</kbd></span><span>กระเป๋า / เควส / ตั้งค่าสัตว์เลี้ยง (Auto-Loot & Pot)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>W</kbd> / <kbd>H</kbd> / <kbd>M</kbd> / <kbd>Esc</kbd></span><span>แผนที่โลก / คู่มือปุ่ม / ปิดเสียง / ปิดหน้าต่าง</span></div>
        </div>
      </div>
    `;
  }
}
