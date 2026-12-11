import React, { useMemo, useState } from 'react';
import {
  Base,
  computeFormationStats,
  DispatchUnitInput,
  DistrictPolicy,
  DomesticCommand,
  FACILITY_SPECS,
  FacilityType,
  formatOfficerName,
  GameState,
  getRelationshipDivisor,
  NameDisplayMode,
  Person,
  PKHookRegistry,
  ShipId,
  WEAPON_SPECS,
  WeaponId,
} from '@san11/core';
import { SKILL_CATALOG } from '@san11/data';

interface BaseCommandPanelProps {
  state: GameState;
  base: Base;
  nameDisplayMode: NameDisplayMode;
  onDispatch: (input: DispatchUnitInput) => void;
  onBuildFacility: (baseId: number, facilityType: FacilityType) => void;
  onDomestic: (baseId: number, action: DomesticCommand, officerId: number) => void;
  onTradeRice: (baseId: number, mode: 'buy_food' | 'sell_food', amount: number) => void;
  onStartDebate: (baseId: number, recruiterId: number, targetOfficerId: number) => void;
  onRecruitDirect: (baseId: number, recruiterId: number, targetOfficerId: number) => void;
  onReleaseCaptive: (baseId: number, captiveId: number) => void;
  onExecuteCaptive: (baseId: number, captiveId: number) => void;
  onRelocateOfficer: (officerId: number, targetBaseId: number) => void;
  onSetDistrictPolicy: (baseId: number, policy: DistrictPolicy) => void;
  onClose: () => void;
}

const DISPATCH_WEAPONS: WeaponId[] = [
  WeaponId.Spear,
  WeaponId.Halberd,
  WeaponId.Bow,
  WeaponId.Cavalry,
  WeaponId.Ram,
  WeaponId.Catapult,
  WeaponId.Sword,
  WeaponId.Transport,
];

export const BaseCommandPanel: React.FC<BaseCommandPanelProps> = ({
  state,
  base,
  nameDisplayMode,
  onDispatch,
  onBuildFacility,
  onDomestic,
  onTradeRice,
  onStartDebate,
  onRecruitDirect,
  onReleaseCaptive,
  onExecuteCaptive,
  onRelocateOfficer,
  onSetDistrictPolicy,
  onClose,
}) => {
  const [tab, setTab] = useState<'dispatch' | 'develop' | 'domestic' | 'personnel'>('dispatch');
  const [selectedOfficerIds, setSelectedOfficerIds] = useState<number[]>([]);
  const [weaponId, setWeaponId] = useState<WeaponId>(WeaponId.Spear);
  const [troops, setTroops] = useState<number>(6000);
  const [food, setFood] = useState<number>(8000);
  const [relocateOfficerId, setRelocateOfficerId] = useState<number>(0);
  const [relocateTargetBaseId, setRelocateTargetBaseId] = useState<number>(0);

  const force = state.forces[base.forceId];
  const isMine = base.forceId === state.activeForceId && !force?.isAI;

  const stationedOfficers = useMemo(
    () =>
      Object.values(state.persons)
        .filter((p) => p.baseId === base.id && p.status === 'active')
        .sort((a, b) => b.rankCommandCap - a.rankCommandCap),
    [state.persons, base.id]
  );

  const readyOfficers = stationedOfficers.filter((p) => !p.actionDone);
  const chosenOfficers: Person[] = selectedOfficerIds
    .map((id) => state.persons[id])
    .filter((p): p is Person => Boolean(p && p.baseId === base.id && p.status === 'active' && !p.actionDone));

  // Real-time San11 "Only Add, Never Subtract" 3-Officer Preview!
  const preview = useMemo(() => {
    if (chosenOfficers.length === 0) return null;
    const reg = new PKHookRegistry(state.hookPreset);
    return computeFormationStats(
      chosenOfficers,
      weaponId,
      force?.researchedTechs ?? [],
      reg,
      { turn: state.turn }
    );
  }, [chosenOfficers, weaponId, force?.researchedTechs, state.hookPreset, state.turn]);

  const toggleOfficer = (id: number) => {
    setSelectedOfficerIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const freeOrCaptiveOfficers = useMemo(
    () =>
      Object.values(state.persons).filter(
        (p) => p.baseId === base.id && (p.status === 'free' || p.status === 'captive')
      ),
    [state.persons, base.id]
  );

  const otherFriendlyBases = useMemo(
    () => Object.values(state.bases).filter((b) => b.forceId === base.forceId && b.id !== base.id),
    [state.bases, base.forceId, base.id]
  );

  const bestDebater = useMemo(
    () => [...readyOfficers].sort((a, b) => b.stats.int - a.stats.int)[0] ?? null,
    [readyOfficers]
  );

  const freeSlotsCount = base.devSlots.filter((pos) => {
    const t = state.map.tiles[pos.y * state.map.width + pos.x];
    return t && t.facilityId === -1;
  }).length;

  const baseTypeLabel = base.type === 'city' ? 'เมืองใหญ่' : base.type === 'gate' ? 'ด่านยุทธศาสตร์' : 'ท่าเรือ';

  return (
    <section className="hud-panel left-panel">
      <div className="panel-header">
        <div>
          <div className="panel-title">
            🏯 {base.name} · {baseTypeLabel}
          </div>
          <div style={{ fontSize: 11, color: base.forceId === 0 ? '#cbd5e1' : '#a8a29e' }}>
            {base.forceId === 0 ? '🏳️ เมืองว่างไร้เจ้าของ (เดินทัพเข้ายึดได้ทันที!)' : force?.name} · HP {base.hp}/{base.maxHp} · อัตราข้าว 1:{base.riceRate}
          </div>
        </div>
        <button className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="panel-body">
        <div className="stat-grid">
          <div className="stat-box">
            <div className="stat-label">ทหาร</div>
            <div className="stat-val" style={{ color: '#4ade80' }}>
              {base.troops.toLocaleString()}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">ทอง</div>
            <div className="stat-val" style={{ color: '#facc15' }}>
              {base.gold.toLocaleString()}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">เสบียง</div>
            <div className="stat-val" style={{ color: '#fde047' }}>
              {base.food.toLocaleString()}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Will / สงบ</div>
            <div className="stat-val">
              {base.will} / {base.order}
            </div>
          </div>
        </div>

        {isMine ? (
          <>
            <div className="tab-row">
              <button
                className={`btn ${tab === 'dispatch' ? 'btn-active' : ''}`}
                style={{ flex: 1, padding: '4px 5px', fontSize: 11 }}
                onClick={() => setTab('dispatch')}
              >
                ⚔️ ออกศึก
              </button>
              <button
                className={`btn ${tab === 'develop' ? 'btn-active' : ''}`}
                style={{ flex: 1, padding: '4px 5px', fontSize: 11 }}
                onClick={() => setTab('develop')}
              >
                🏗️ พัฒนา
              </button>
              <button
                className={`btn ${tab === 'domestic' ? 'btn-active' : ''}`}
                style={{ flex: 1, padding: '4px 5px', fontSize: 11 }}
                onClick={() => setTab('domestic')}
              >
                🌾 บริหาร
              </button>
              <button
                className={`btn ${tab === 'personnel' ? 'btn-active' : ''}`}
                style={{ flex: 1, padding: '4px 5px', fontSize: 11 }}
                onClick={() => setTab('personnel')}
              >
                👥 บุคลากร{freeOrCaptiveOfficers.length > 0 ? ` (${freeOrCaptiveOfficers.length})` : ''}
              </button>
            </div>

            {tab === 'dispatch' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div style={{ fontSize: 11, color: '#e5c07b' }}>
                  เลือกขุนพล 1–3 นาย (ยศสูงสุดเป็นแม่ทัพหลัก):
                </div>
                {readyOfficers.length === 0 ? (
                  <div style={{ fontSize: 11.5, color: '#a8a29e' }}>ไม่มีขุนพลว่างในฐานนี้</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 145, overflowY: 'auto' }}>
                    {readyOfficers.map((p) => {
                      const checked = selectedOfficerIds.includes(p.id);
                      const leader = chosenOfficers[0];
                      const relText =
                        checked && leader && leader.id !== p.id
                          ? `A=${getRelationshipDivisor(leader, p).divisor}`
                          : '';
                      return (
                        <button
                          key={p.id}
                          className={`action-card ${checked ? 'selected' : ''}`}
                          onClick={() => toggleOfficer(p.id)}
                        >
                          <div>
                            <strong>
                              {checked ? '☑ ' : '☐ '}
                              {formatOfficerName(p, nameDisplayMode)}
                            </strong>{' '}
                            <span style={{ fontSize: 10.5, color: '#a8a29e' }}>
                              นำ{p.stats.lead} รบ{p.stats.war} ป{p.stats.int} · หอก{p.aptitudes.spear}/ง้าว{p.aptitudes.halberd}/ธนู{p.aptitudes.bow}/ม้า{p.aptitudes.cavalry}
                            </span>
                          </div>
                          <span className="skill-badge">
                            {SKILL_CATALOG[p.skillId].nameTh} {relText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="form-row">
                  <span>เหล่าทัพ:</span>
                  <select
                    className="form-select"
                    value={weaponId}
                    onChange={(e) => setWeaponId(e.target.value as WeaponId)}
                  >
                    {DISPATCH_WEAPONS.map((w) => (
                      <option key={w} value={w}>
                        {WEAPON_SPECS[w].nameTh} (คลัง: {(base.weapons[w] ?? 0).toLocaleString()})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-row">
                  <span>ทหาร: {troops.toLocaleString()}</span>
                  <input
                    className="form-range"
                    type="range"
                    min={1000}
                    max={Math.max(1000, Math.min(preview?.maxTroops ?? 10000, base.troops))}
                    step={500}
                    value={troops}
                    onChange={(e) => setTroops(Number(e.target.value))}
                  />
                </div>

                <div className="form-row">
                  <span>เสบียง: {food.toLocaleString()}</span>
                  <input
                    className="form-range"
                    type="range"
                    min={1000}
                    max={Math.max(1000, Math.min(weaponId === WeaponId.Transport ? 30000 : 20000, base.food))}
                    step={1000}
                    value={food}
                    onChange={(e) => setFood(Number(e.target.value))}
                  />
                </div>

                {/* Live 3-Officer San11 Derivation Preview */}
                {preview && (
                  <div className="trace-card">
                    <div className="trace-title">
                      <span>พรีวิวค่าพลังทัพ (บวกเพิ่มไม่ลดทอน)</span>
                      <span>Apt {preview.unitAptitude}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: '#facc15' }}>
                      ATK {preview.atk} · DEF {preview.def} · INT {preview.unitInt} · Move {preview.move} · Cap {preview.maxTroops.toLocaleString()}
                    </div>
                  </div>
                )}

                <button
                  className="btn btn-primary"
                  disabled={chosenOfficers.length === 0}
                  onClick={() => {
                    onDispatch({
                      baseId: base.id,
                      officerIds: chosenOfficers.map((o) => o.id),
                      weaponId,
                      shipId: ShipId.TowerShip,
                      troops,
                      food,
                      gold: 300,
                    });
                    setSelectedOfficerIds([]);
                  }}
                >
                  🚩 สั่งเคลื่อนทัพออกศึก (-20 AP)
                </button>
              </div>
            )}

            {tab === 'develop' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div style={{ fontSize: 11.5, color: '#e5c07b' }}>
                  ช่องพัฒนาว่าง: {freeSlotsCount} / {base.devSlots.length} ช่อง (ระดับเดียว ไม่ต้องอัปเกรด)
                </div>

                {base.type === 'city' ? (
                  <div className="action-list">
                    {(['market', 'farm', 'barracks', 'forge', 'stable', 'workshop', 'mint', 'granary', 'academy'] as FacilityType[]).map(
                      (ft) => {
                        const spec = FACILITY_SPECS[ft];
                        return (
                          <button
                            key={ft}
                            className="action-card"
                            disabled={freeSlotsCount === 0 || base.gold < spec.goldCost}
                            onClick={() => onBuildFacility(base.id, ft)}
                          >
                            <div>
                              <div style={{ fontWeight: 600 }}>{spec.nameTh}</div>
                              <div style={{ fontSize: 10.5, color: '#a8a29e' }}>{spec.description}</div>
                            </div>
                            <span className="skill-badge">{spec.goldCost} ทอง</span>
                          </button>
                        );
                      }
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: 11.5, color: '#a8a29e' }}>
                    ด่านและท่าเรือไม่มีช่องพัฒนาเศรษฐกิจ — ใช้เป็นแนวป้องกันและฐานส่งเสบียง
                  </div>
                )}
              </div>
            )}

            {tab === 'domestic' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 11, color: '#a8a29e' }}>
                  ผู้ปฏิบัติงานอัตโนมัติ: {readyOfficers[0] ? formatOfficerName(readyOfficers[0], nameDisplayMode) : 'ไม่มีขุนพลว่าง'}
                </div>
                {(
                  [
                    ['recruit', '🪖 เกณฑ์ทหาร (-300 ทอง, สงบ -8)'],
                    ['drill', '🥁 ฝึกกำลังใจทหาร (+Will ฟรี)'],
                    ['patrol', '🛡️ ตรวจตราราษฎร (-100 ทอง, +สงบ)'],
                    ['forge', '⚒️ ตีอาวุธหอก/ง้าว/ธนู (-350 ทอง)'],
                    ['breed', '🐎 เพาะพันธุ์ม้าศึก (-400 ทอง)'],
                    ['workshop', '🏹 สร้างรถกระทุ้ง+เครื่องยิงหิน (-600 ทอง)'],
                  ] as Array<[DomesticCommand, string]>
                ).map(([cmd, label]) => (
                  <button
                    key={cmd}
                    className="btn"
                    disabled={readyOfficers.length === 0}
                    onClick={() => onDomestic(base.id, cmd, readyOfficers[0].id)}
                  >
                    {label}
                  </button>
                ))}

                <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 6, display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-jade"
                    style={{ flex: 1 }}
                    onClick={() => onTradeRice(base.id, 'buy_food', 500)}
                  >
                    🌾 ซื้อข้าว (+{500 * base.riceRate} / 500 ทอง)
                  </button>
                  <button
                    className="btn"
                    style={{ flex: 1 }}
                    onClick={() => onTradeRice(base.id, 'sell_food', 500 * base.riceRate)}
                  >
                    💰 ขายข้าว (+500 ทอง)
                  </button>
                </div>

                <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ fontSize: 11.5, color: '#e5c07b', fontWeight: 600 }}>
                    🏛️ มอบหมายเขตปกครองอัตโนมัติ (District Delegation)
                  </div>
                  <select
                    className="form-select"
                    value={base.districtPolicy ?? 'manual'}
                    onChange={(e) => onSetDistrictPolicy(base.id, e.target.value as DistrictPolicy)}
                  >
                    <option value="manual">✋ สั่งการด้วยตนเอง (Manual)</option>
                    <option value="develop_economy">🏗️ พัฒนาเศรษฐกิจ & ความสงบอัตโนมัติ</option>
                    <option value="supply_frontline">📦 ส่งกองลำเลียงเสบียงขึ้นแนวหน้าอัตโนมัติ</option>
                  </select>
                </div>
              </div>
            )}

            {tab === 'personnel' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 11.5, color: '#e5c07b', fontWeight: 600 }}>
                  🎯 ขุนพลอิสระ / เชลยศึกในฐานนี้ ({freeOrCaptiveOfficers.length})
                </div>
                {freeOrCaptiveOfficers.length === 0 ? (
                  <div style={{ fontSize: 11.5, color: '#a8a29e' }}>
                    ไม่มีขุนพลอิสระหรือเชลยศึกในฐานนี้ (ตีทัพศัตรูแตกหรือชนะดวลเพื่อจับเชลย!)
                  </div>
                ) : (
                  freeOrCaptiveOfficers.map((target) => (
                    <div key={target.id} className="trace-card" style={{ gap: 6 }}>
                      <div className="trace-title">
                        <span>
                          {target.status === 'captive' ? '⛓️ เชลย: ' : '🌟 อิสระ: '}
                          {formatOfficerName(target, nameDisplayMode)}
                        </span>
                        <span className="skill-badge">{SKILL_CATALOG[target.skillId].nameTh}</span>
                      </div>
                      <div style={{ fontSize: 10.5, color: '#cbd5e1' }}>
                        นำ {target.stats.lead} · รบ {target.stats.war} · ปัญญา {target.stats.int} · ปกครอง {target.stats.pol} · เสน่ห์ {target.stats.cha}
                      </div>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-primary"
                          style={{ fontSize: 11, padding: '3px 7px' }}
                          disabled={!bestDebater}
                          onClick={() => bestDebater && onStartDebate(base.id, bestDebater.id, target.id)}
                          title={bestDebater ? `ส่ง ${formatOfficerName(bestDebater, nameDisplayMode)} (INT ${bestDebater.stats.int}) เปิดโต๊ะโต้วาที` : 'ไม่มีขุนพลว่าง'}
                        >
                          🗣️ โต้วาที ({bestDebater ? formatOfficerName(bestDebater, nameDisplayMode) : '-'})
                        </button>
                        <button
                          className="btn btn-jade"
                          style={{ fontSize: 11, padding: '3px 7px' }}
                          disabled={!bestDebater}
                          onClick={() => bestDebater && onRecruitDirect(base.id, bestDebater.id, target.id)}
                        >
                          🤝 เกลี้ยกล่อมด่วน
                        </button>
                        {target.status === 'captive' && (
                          <>
                            <button
                              className="btn"
                              style={{ fontSize: 11, padding: '3px 7px' }}
                              onClick={() => onReleaseCaptive(base.id, target.id)}
                            >
                              🕊️ ปล่อยตัว (+30 TP)
                            </button>
                            <button
                              className="btn btn-danger"
                              style={{ fontSize: 11, padding: '3px 7px' }}
                              onClick={() => onExecuteCaptive(base.id, target.id)}
                            >
                              ⚔️ ประหาร
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}

                <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11.5, color: '#7dd3fc', fontWeight: 600 }}>
                    🏇 ย้ายขุนพลข้ามฐาน (-10 AP)
                  </div>
                  {readyOfficers.length === 0 || otherFriendlyBases.length === 0 ? (
                    <div style={{ fontSize: 11, color: '#a8a29e' }}>ไม่มีขุนพลว่างหรือฐานปลายทาง</div>
                  ) : (
                    <>
                      <div className="form-row">
                        <span>ขุนพล:</span>
                        <select
                          className="form-select"
                          value={relocateOfficerId || readyOfficers[0].id}
                          onChange={(e) => setRelocateOfficerId(Number(e.target.value))}
                        >
                          {readyOfficers.map((o) => (
                            <option key={o.id} value={o.id}>
                              {formatOfficerName(o, nameDisplayMode)} (นำ{o.stats.lead}/รบ{o.stats.war}/ป{o.stats.int})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-row">
                        <span>ปลายทาง:</span>
                        <select
                          className="form-select"
                          value={relocateTargetBaseId || otherFriendlyBases[0].id}
                          onChange={(e) => setRelocateTargetBaseId(Number(e.target.value))}
                        >
                          {otherFriendlyBases.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({b.type === 'city' ? 'เมือง' : b.type === 'gate' ? 'ด่าน' : 'ท่าเรือ'})
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        className="btn btn-jade"
                        onClick={() =>
                          onRelocateOfficer(
                            relocateOfficerId || readyOfficers[0].id,
                            relocateTargetBaseId || otherFriendlyBases[0].id
                          )
                        }
                      >
                        🏇 สั่งย้ายประจำการ (-10 AP)
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <div style={{ fontSize: 11.5, color: '#a8a29e' }}>
            {base.description} · ขุนพลประจำการ {stationedOfficers.length} นาย
          </div>
        )}
      </div>
    </section>
  );
};
