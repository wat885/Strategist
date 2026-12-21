export class ControlsWindow {
  private readonly el: HTMLElement;
  private visible = false;

  constructor(container: HTMLElement) {
    this.el = container;
    this.el.addEventListener('click', this.onClick);
    this.render();
  }

  public get isVisible(): boolean {
    return this.visible;
  }

  public toggle(): void {
    this.visible = !this.visible;
    this.el.classList.toggle('hidden', !this.visible);
  }

  public close(): void {
    this.visible = false;
    this.el.classList.add('hidden');
  }

  private readonly onClick = (e: MouseEvent): void => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (target?.dataset.action === 'close') {
      this.close();
    }
  };

  private render(): void {
    this.el.innerHTML = `
      <div class="stat-header">
        <span>KEY GUIDE — ปุ่มควบคุมทั้งหมด (H)</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        <div class="key-group">
          <div class="key-group-title">การเคลื่อนที่ (Movement)</div>
          <div class="key-row"><span class="key-caps"><kbd>←</kbd> <kbd>→</kbd></span><span>เดินซ้าย / ขวา</span></div>
          <div class="key-row"><span class="key-caps"><kbd>↓</kbd></span><span>ก้มหมอบ (Prone)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>↑</kbd> / <kbd>↓</kbd></span><span>ปีนเชือก / บันได</span></div>
          <div class="key-row"><span class="key-caps"><kbd>Alt</kbd> / <kbd>Space</kbd></span><span>กระโดด (กด <kbd>↓</kbd>+กระโดด เพื่อลงชั้นล่าง)</span></div>
        </div>

        <div class="key-group">
          <div class="key-group-title">การต่อสู้ & สกิล (Combat & Skills)</div>
          <div class="key-row"><span class="key-caps"><kbd>Ctrl</kbd></span><span>Basic Swing — ฟันดาบปกติ</span></div>
          <div class="key-row"><span class="key-caps"><kbd>Shift</kbd></span><span>Power Strike — ฟันหนักแรงสูง</span></div>
          <div class="key-row"><span class="key-caps"><kbd>A</kbd></span><span>Slash Blast — ตีหมู่รอบตัว (อัปใน K)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>D</kbd></span><span>Iron Body — บัฟเพิ่ม DEF ลดดาเมจ (อัปใน K)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>F</kbd></span><span>Warrior Rush — พุ่งฟันทะลวง (อัปใน K)</span></div>
        </div>

        <div class="key-group">
          <div class="key-group-title">ไอเทม & โต้ตอบ (Items & World)</div>
          <div class="key-row"><span class="key-caps"><kbd>Z</kbd></span><span>เก็บไอเทม / Meso บนพื้น</span></div>
          <div class="key-row"><span class="key-caps"><kbd>1</kbd> / <kbd>2</kbd></span><span>กดใช้ยาเพิ่ม HP / MP</span></div>
          <div class="key-row"><span class="key-caps"><kbd>E</kbd> / <kbd>↑</kbd></span><span>คุยกับ NPC (ร้านค้า/เควส) / เข้า Portal วาร์ป</span></div>
          <div class="key-row"><span class="key-caps"><kbd>R</kbd></span><span>เกิดใหม่ที่ Henesys Park (เมื่อตาย)</span></div>
        </div>

        <div class="key-group">
          <div class="key-group-title">หน้าต่าง & ระบบ (Menus & System)</div>
          <div class="key-row"><span class="key-caps"><kbd>S</kbd></span><span>Stats — อัปค่าสถานะ STR/DEX/INT/LUK (AP)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>K</kbd></span><span>Skills — ปลดล็อก & อัปเลเวลสกิล (SP)</span></div>
          <div class="key-row"><span class="key-caps"><kbd>I</kbd></span><span>Inventory — กระเป๋าของ & สวมใส่อาวุธ/ชุด</span></div>
          <div class="key-row"><span class="key-caps"><kbd>Q</kbd></span><span>Quest Log — ดูความคืบหน้า & รับรางวัลเควส</span></div>
          <div class="key-row"><span class="key-caps"><kbd>H</kbd></span><span>เปิด/ปิดคู่มือปุ่มกดนี้</span></div>
          <div class="key-row"><span class="key-caps"><kbd>M</kbd></span><span>เปิด/ปิดเสียงเพลงและเอฟเฟกต์</span></div>
          <div class="key-row"><span class="key-caps"><kbd>Esc</kbd></span><span>ปิดหน้าต่างทั้งหมด</span></div>
          <div class="key-row"><span class="key-caps"><kbd>F1</kbd></span><span>แสดง/ซ่อนกรอบ Hitbox (Debug)</span></div>
        </div>
      </div>
    `;
  }
}
