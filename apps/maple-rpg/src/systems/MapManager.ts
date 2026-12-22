import type { GameDatabase, MapData, NpcData, Rect } from '../engine/types';
import { rectsOverlap } from '../engine/types';
import type { FloatingTextManager } from '../entities/FloatingText';
import { LootDrop } from '../entities/LootDrop';
import { Mob } from '../entities/Mob';
import type { ParticleSystem } from '../entities/ParticleSystem';
import type { Player } from '../entities/Player';
import { TreasureChest, type ChestTier } from '../entities/TreasureChest';
import { FootholdMap } from '../physics/FootholdMap';
import type { AudioSystem } from './AudioSystem';

export class MapManager {
  private readonly db: GameDatabase;
  private readonly audio?: AudioSystem;

  public currentMapData!: MapData;
  public footholdMap!: FootholdMap;
  public mobs: Mob[] = [];
  public lootDrops: LootDrop[] = [];
  public chests: TreasureChest[] = [];
  public npcs: NpcData[] = [];
  public mapBannerTimer = 0;

  constructor(db: GameDatabase, audio?: AudioSystem) {
    this.db = db;
    this.audio = audio;
  }

  public loadMap(mapId: string, player: Player, targetPortalId?: string): void {
    const mapData = this.db.maps.maps[mapId];
    if (!mapData) {
      throw new Error(`Unknown mapId: ${mapId}`);
    }

    this.currentMapData = mapData;
    this.footholdMap = new FootholdMap(mapData);
    this.lootDrops = [];
    this.mobs = [];
    this.chests = [];
    this.npcs = (mapData.npcIds ?? [])
      .map((id) => this.db.npcs[id])
      .filter((npc): npc is NpcData => Boolean(npc));
    this.mapBannerTimer = 2.6;
    this.audio?.setTheme(mapData.theme);

    // Spawn mobs from WZ map data
    for (const spawn of mapData.spawns) {
      const mobData = this.db.mobs[spawn.mobId];
      if (!mobData) continue;
      this.mobs.push(new Mob(mobData, spawn, this.footholdMap));
    }

    // Place hidden exploration Treasure Chests on upper platforms of hunting/dungeon maps!
    if (mapData.spawns.length > 0) {
      const upperPlatforms = this.footholdMap.floors
        .filter((f) => f.canDropThrough && f.x2 - f.x1 >= 220)
        .sort((a, b) => a.y1 - b.y1);
      const isDeepZone =
        mapData.theme === 'ellinia_forest' ||
        mapData.theme === 'sleepywood_dungeon' ||
        mapData.theme === 'florina_beach' ||
        mapData.theme === 'mushmom_sanctuary' ||
        mapData.theme === 'cursed_sanctuary';
      const tier: ChestTier = isDeepZone ? 'silver' : 'wooden';
      const chosen = upperPlatforms.slice(0, 2);
      for (const plat of chosen) {
        const cx = Math.round((plat.x1 + plat.x2) * 0.5);
        const cy = plat.getYAtX(cx);
        this.chests.push(new TreasureChest(cx, cy, tier, false));
      }
    }

    // Place player at target portal or default spawn
    const portal = targetPortalId
      ? mapData.portals.find((p) => p.id === targetPortalId)
      : undefined;

    player.body.x = portal ? portal.x : mapData.defaultSpawn.x;
    player.body.y = portal ? portal.y - 2 : mapData.defaultSpawn.y;
    player.body.vx = 0;
    player.body.vy = 0;
    player.activeLadder = null;
    player.activeAttack = null;
    player.body.snapToGround(this.footholdMap);
    if (player.isAlive) {
      player.state = player.body.grounded ? 'IDLE' : 'JUMP';
    }
  }

  public findNearbyNpc(x: number, y: number, radius = 78): NpcData | null {
    let best: NpcData | null = null;
    let bestDist = radius;
    for (const npc of this.npcs) {
      const dist = Math.hypot(npc.x - x, npc.y - y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = npc;
      }
    }
    return best;
  }

  public findNearbyChest(x: number, y: number, radius = 72): TreasureChest | null {
    let best: TreasureChest | null = null;
    let bestDist = radius;
    for (const chest of this.chests) {
      if (!chest.isClosed) continue;
      const dist = Math.hypot(chest.x - x, chest.y - y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = chest;
      }
    }
    return best;
  }

  public spawnBossChest(x: number, y: number): void {
    this.chests.push(new TreasureChest(x, y, 'golden', true));
  }

  public spawnChestAt(x: number, y: number, tier: ChestTier): void {
    this.chests.push(new TreasureChest(x, y, tier, tier === 'golden'));
  }

  public spawnMobById(mobId: string, x: number, y: number): boolean {
    const mobData = this.db.mobs[mobId];
    if (!mobData) return false;
    const clampedX = Math.max(60, Math.min(this.currentMapData.bounds.width - 60, x));
    const floor =
      this.footholdMap.floors.find(
        (f) => clampedX >= f.x1 && clampedX <= f.x2 && f.y1 >= y - 40
      ) ?? this.footholdMap.floors[0];
    const spawn = {
      mobId,
      x: clampedX,
      y: floor ? floor.getYAtX(clampedX) : y,
      footholdId: floor?.id ?? 1,
      minX: Math.max(40, clampedX - 180),
      maxX: Math.min(this.currentMapData.bounds.width - 40, clampedX + 180),
    };
    this.mobs.push(new Mob(mobData, spawn, this.footholdMap));
    return true;
  }

  public openChest(
    chest: TreasureChest,
    player: Player,
    floatingText: FloatingTextManager,
    particles: ParticleSystem
  ): boolean {
    if (!chest.isClosed) return false;
    const { loot, isJackpot } = chest.open(player);
    this.audio?.play(chest.tier === 'golden' || isJackpot ? 'level_up' : 'quest');
    particles.spawnLevelUp(chest.x, chest.y);

    const banner = isJackpot
      ? '★ JACKPOT CHEST! x2 MESOS!'
      : chest.tier === 'golden'
        ? '★ GOLDEN BOSS CHEST!'
        : chest.tier === 'silver'
          ? 'SILVER TREASURE!'
          : 'TREASURE FOUND!';
    floatingText.spawn(chest.x, chest.y - 52, banner, 'level_up', 1.45);

    const total = loot.length;
    loot.forEach((drop, idx) => {
      const item = this.db.items[drop.itemId];
      if (!item) return;
      const spreadOffset = total === 1 ? 0 : (idx - (total - 1) / 2) * 52;
      const jitter = (Math.random() - 0.5) * 16;
      this.lootDrops.push(
        new LootDrop(item, drop.quantity, chest.x, chest.y - 12, spreadOffset + jitter)
      );
    });
    return true;
  }

  public openChestsInRect(
    hitbox: Rect,
    player: Player,
    floatingText: FloatingTextManager,
    particles: ParticleSystem
  ): boolean {
    let openedAny = false;
    for (const chest of this.chests) {
      if (chest.isClosed && rectsOverlap(hitbox, chest.getRect())) {
        if (this.openChest(chest, player, floatingText, particles)) {
          openedAny = true;
        }
      }
    }
    return openedAny;
  }

  public getActiveBoss(): Mob | null {
    for (const mob of this.mobs) {
      if (mob.data.isBoss && mob.isAlive) {
        return mob;
      }
    }
    return null;
  }

  public spawnMobLoot(mob: Mob): void {
    const droppedEntries: { itemId: string; quantity: number }[] = [];
    for (const entry of mob.data.drops) {
      if (Math.random() <= entry.chance) {
        const qty =
          entry.min + Math.floor(Math.random() * (entry.max - entry.min + 1));
        if (qty > 0) {
          droppedEntries.push({ itemId: entry.itemId, quantity: qty });
        }
      }
    }

    const total = droppedEntries.length;
    droppedEntries.forEach((drop, idx) => {
      const item = this.db.items[drop.itemId];
      if (!item) return;
      const spreadOffset = total === 1 ? 0 : (idx - (total - 1) / 2) * 58;
      const jitter = (Math.random() - 0.5) * 18;
      this.lootDrops.push(
        new LootDrop(item, drop.quantity, mob.body.x, mob.body.y, spreadOffset + jitter)
      );
    });
  }

  public tryPickupLoot(player: Player): boolean {
    if (!player.isAlive) return false;
    let closest: LootDrop | null = null;
    let closestDist = 72;

    for (const drop of this.lootDrops) {
      if (drop.collected || drop.pickingUp || !drop.body.grounded) continue;
      const dx = drop.body.x - player.body.x;
      const dy = drop.body.y - player.body.y;
      const dist = Math.hypot(dx, dy);
      if (dist < closestDist) {
        closestDist = dist;
        closest = drop;
      }
    }

    if (closest) {
      closest.startPickup();
      return true;
    }
    return false;
  }

  public update(
    player: Player,
    floatingText: FloatingTextManager,
    dt: number,
    onItemPickedUp?: () => void,
    onPoisonTick?: (mob: Mob, dmg: number) => void
  ): void {
    if (this.mapBannerTimer > 0) {
      this.mapBannerTimer = Math.max(0, this.mapBannerTimer - dt);
    }

    for (const mob of this.mobs) {
      mob.update(this.footholdMap, dt, player.body.x, player.isAlive, onPoisonTick);
    }

    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      c.update(dt);
      if (c.removed) {
        this.chests.splice(i, 1);
      }
    }

    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      const granted = drop.update(this.footholdMap, dt, player.body.x, player.body.y);
      if (granted) {
        player.addItem(drop.item.id, drop.quantity);
        this.audio?.play('pickup');
        const label =
          drop.item.id === 'meso'
            ? `+${drop.quantity} Mesos`
            : `+${drop.quantity} ${drop.item.name}`;
        floatingText.spawn(player.body.x, player.body.y - 52, label, 'pickup', 1.0);
        onItemPickedUp?.();
      }
      if (drop.collected) {
        this.lootDrops.splice(i, 1);
      }
    }
  }
}
