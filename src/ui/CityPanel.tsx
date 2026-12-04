import React, { useEffect, useState } from 'react';
import { getCityBuildSlots, getCityFreeOfficers, getCityOfficers } from '../engine/city';
import { BUILDINGS, UNIT_TYPES } from '../engine/traits';
import type { City, CityBuildingType, GameState, UnitType } from '../types/game';

interface CityPanelProps {
  state: GameState;
  city: City;
  pendingBuild: { cityId: string; buildingType: CityBuildingType; officerId: string } | null;
  onStartBuild: (cityId: string, buildingType: CityBuildingType, officerId: string) => void;
  onCancelBuild: () => void;
  onRecruit: (cityId: string, officerId: string) => void;
  onProduce: (cityId: string, officerId: string, weaponType: UnitType) => void;
  onDrill: (cityId: string, officerId: string) => void;
  onDeploy: (cityId: string, officerId: string, unitType: UnitType, troops: number) => void;
  onStartDebate: (cityId: string, playerOfficerId: string, targetOfficerId: string) => void;
}

const CITY_BUILDINGS: CityBuildingType[] = [
  'market',
  'farm',
  'barracks',
  'forge',
  'stable',
  'academy',
];

export const CityPanel: React.FC<CityPanelProps> = ({
  state,
  city,
  pendingBuild,
  onStartBuild,
  onCancelBuild,
  onRecruit,
  onProduce,
  onDrill,
  onDeploy,
  onStartDebate,
}) => {
  const faction = state.factions[city.factionId];
  const isPlayerCity = city.factionId === 'shu';
  const allOfficers = getCityOfficers(state, city.id, false);
  const availableOfficers = getCityOfficers(state, city.id, true);
  const freeOfficers = getCityFreeOfficers(state, city.id);
  const emptySlots = getCityBuildSlots(state, city.id);

  const [selectedOfficerId, setSelectedOfficerId] = useState<string>(availableOfficers[0]?.id ?? '');
  const [buildType, setBuildType] = useState<CityBuildingType>('market');
  const [weaponType, setWeaponType] = useState<UnitType>('spear');
  const [deployTroops, setDeployTroops] = useState<number>(3000);

  useEffect(() => {
    if (!allOfficers.some((o) => o.id === selectedOfficerId)) {
      setSelectedOfficerId(availableOfficers[0]?.id ?? allOfficers[0]?.id ?? '');
    }
  }, [city.id, state.turn, allOfficers, availableOfficers, selectedOfficerId]);

  const activeOfficer = state.officers[selectedOfficerId];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h3>
              เมือง{city.name} <span className="muted">({city.chineseName})</span>
            </h3>
            <div className="muted">{city.description}</div>
          </div>
          <span className="faction-tag" style={{ background: faction?.color }}>
            {faction?.shortName}
          </span>
        </div>

        <div className="stat-grid">
          <div className="stat-box">
            <span>กำแพงเมือง</span>
            <strong>{city.hp}/{city.maxHp}</strong>
          </div>
          <div className="stat-box">
            <span>ทหารในเมือง</span>
            <strong>{city.troops.toLocaleString()}</strong>
          </div>
          <div className="stat-box">
            <span>เงิน (Gold)</span>
            <strong>{city.gold.toLocaleString()}</strong>
          </div>
          <div className="stat-box">
            <span>เสบียง (Food)</span>
            <strong>{city.food.toLocaleString()}</strong>
          </div>
          <div className="stat-box">
            <span>กำลังใจ (Will)</span>
            <strong>{city.will}</strong>
          </div>
          <div className="stat-box">
            <span>ช่องสร้างว่าง</span>
            <strong>{emptySlots.length} ช่อง</strong>
          </div>
        </div>

        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--ink-muted)' }}>
          คลังอาวุธ: หอก {city.weapons.spear.toLocaleString()} · ง้าว {city.weapons.halberd.toLocaleString()} · ธนู{' '}
          {city.weapons.bow.toLocaleString()} · ม้า {city.weapons.cavalry.toLocaleString()}
        </div>
      </div>

      {isPlayerCity && (
        <>
          <div className="panel-card">
            <div className="form-row">
              <label>
                <strong>เลือกขุนพลประจำเมือง ({availableOfficers.length}/{allOfficers.length} พร้อมสั่งการ)</strong>
              </label>
              <select
                value={selectedOfficerId}
                onChange={(e) => setSelectedOfficerId(e.target.value)}
                disabled={allOfficers.length === 0}
              >
                {allOfficers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} (นำ {o.stats.lead} / บู๊ {o.stats.war} / ปัญญา {o.stats.int} / บริหาร {o.stats.pol})
                    {o.actedThisTurn ? ' [ทำงานแล้ว]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <label>สร้างสิ่งปลูกสร้างบนช่อง Hex รอบเมือง</label>
              <select value={buildType} onChange={(e) => setBuildType(e.target.value as CityBuildingType)}>
                {CITY_BUILDINGS.map((b) => (
                  <option key={b} value={b}>
                    {BUILDINGS[b].name} — เงิน {BUILDINGS[b].goldCost}, AP {BUILDINGS[b].apCost} ({BUILDINGS[b].description})
                  </option>
                ))}
              </select>
              {pendingBuild ? (
                <button className="btn btn-danger btn-sm" onClick={onCancelBuild}>
                  ยกเลิกการเลือกช่องสร้างบนแผนที่
                </button>
              ) : (
                <button
                  className="btn btn-gold btn-sm"
                  disabled={!activeOfficer || activeOfficer.actedThisTurn || emptySlots.length === 0}
                  onClick={() => onStartBuild(city.id, buildType, selectedOfficerId)}
                >
                  เลือกช่องสร้างบนแผนที่ ({emptySlots.length} ช่องว่าง)
                </button>
              )}
            </div>

            <div className="btn-grid" style={{ marginTop: 8 }}>
              <button
                className="btn btn-sm"
                disabled={!activeOfficer || activeOfficer.actedThisTurn}
                onClick={() => onRecruit(city.id, selectedOfficerId)}
              >
                เกณฑ์ทหาร (300G / 15AP)
              </button>
              <button
                className="btn btn-sm"
                disabled={!activeOfficer || activeOfficer.actedThisTurn}
                onClick={() => onDrill(city.id, selectedOfficerId)}
              >
                ฝึกซ้อมทัพ (+Will / 10AP)
              </button>
            </div>

            <div className="form-row" style={{ marginTop: 8 }}>
              <label>ผลิตอาวุธ (350G / 15AP — ต้องมีโรงตีเหล็กหรือคอกม้า)</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <select
                  style={{ flex: 1 }}
                  value={weaponType}
                  onChange={(e) => setWeaponType(e.target.value as UnitType)}
                >
                  {(Object.keys(UNIT_TYPES) as UnitType[]).map((wt) => (
                    <option key={wt} value={wt}>
                      {UNIT_TYPES[wt].name} (คงคลัง {city.weapons[wt].toLocaleString()})
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn-sm"
                  disabled={!activeOfficer || activeOfficer.actedThisTurn}
                  onClick={() => onProduce(city.id, selectedOfficerId, weaponType)}
                >
                  ผลิต
                </button>
              </div>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-header">
              <h3>ยกทัพออกศึก (10 AP)</h3>
            </div>
            <div className="form-row">
              <label>
                สายกองทัพ {activeOfficer ? `(ความถนัด: ${activeOfficer.aptitude[weaponType]})` : ''}
              </label>
              <select value={weaponType} onChange={(e) => setWeaponType(e.target.value as UnitType)}>
                {(Object.keys(UNIT_TYPES) as UnitType[]).map((wt) => (
                  <option key={wt} value={wt}>
                    {UNIT_TYPES[wt].name} — ความถนัด {activeOfficer?.aptitude[wt] ?? '-'} (มีอาวุธ {city.weapons[wt]})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>จำนวนทหาร: {deployTroops.toLocaleString()} นาย</label>
              <input
                type="range"
                min={1000}
                max={6000}
                step={500}
                value={deployTroops}
                onChange={(e) => setDeployTroops(Number(e.target.value))}
              />
            </div>
            <button
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={!activeOfficer}
              onClick={() => onDeploy(city.id, selectedOfficerId, weaponType, deployTroops)}
            >
              ส่งทัพ{activeOfficer?.name ?? ''} ออกศึก!
            </button>
          </div>

          {freeOfficers.length > 0 && (
            <div className="panel-card" style={{ borderColor: 'var(--gold)' }}>
              <div className="panel-header">
                <h3>ขุนพลอิสระ/เชลยในเมือง (โต้วาทีเกลี้ยกล่อม)</h3>
              </div>
              {freeOfficers.map((target) => (
                <div
                  key={target.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <div>
                    <strong>{target.name}</strong>{' '}
                    <span className="muted">(บู๊ {target.stats.war} / ปัญญา {target.stats.int})</span>
                  </div>
                  <button
                    className="btn btn-gold btn-sm"
                    disabled={!activeOfficer || activeOfficer.actedThisTurn}
                    onClick={() => onStartDebate(city.id, selectedOfficerId, target.id)}
                  >
                    โต้วาที (15 AP)
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
