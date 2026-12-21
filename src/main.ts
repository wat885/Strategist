import './style.css';
import { Camera } from './engine/Camera';
import { loadGameDatabase } from './engine/DataLoader';
import { GameLoop } from './engine/GameLoop';
import { InputManager } from './engine/InputManager';
import { FloatingTextManager } from './entities/FloatingText';
import { Player } from './entities/Player';
import { PlayerFSM } from './entities/PlayerFSM';
import { DebugRenderer } from './render/DebugRenderer';
import { WorldRenderer } from './render/WorldRenderer';
import { CombatSystem } from './systems/CombatSystem';
import { MapManager } from './systems/MapManager';
import { ProgressionSystem } from './systems/ProgressionSystem';
import { HUDRenderer } from './ui/HUDRenderer';
import { StatWindow } from './ui/StatWindow';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  const statContainer = document.getElementById('stat-window') as HTMLElement;

  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context');
  }

  const db = await loadGameDatabase();
  const input = new InputManager();
  const camera = new Camera(canvas.width, canvas.height);

  const mapManager = new MapManager(db);
  const initialMap = db.maps.maps[db.maps.initialMapId];
  const player = new Player(initialMap.defaultSpawn.x, initialMap.defaultSpawn.y);
  const fsm = new PlayerFSM();

  const floatingText = new FloatingTextManager();
  const progression = new ProgressionSystem();
  const combat = new CombatSystem(db, progression);

  const worldRenderer = new WorldRenderer();
  const debugRenderer = new DebugRenderer();
  const hudRenderer = new HUDRenderer();
  const statWindow = new StatWindow(statContainer, player, db);

  mapManager.loadMap(db.maps.initialMapId, player);
  camera.snapTo(
    player.body.x,
    player.body.y,
    mapManager.currentMapData.bounds.width,
    mapManager.currentMapData.bounds.height
  );

  let portalCooldown = 0;

  const loop = new GameLoop(
    (dt) => {
      if (portalCooldown > 0) {
        portalCooldown = Math.max(0, portalCooldown - dt);
      }

      // Global utility keys
      if (input.wasPressed('F1')) {
        debugRenderer.enabled = !debugRenderer.enabled;
      }
      if (input.wasPressed('KeyS')) {
        statWindow.toggle();
      }
      if (input.wasPressed('KeyZ')) {
        mapManager.tryPickupLoot(player);
      }
      if (input.wasPressed('Digit1')) {
        const healed = player.usePotion('red_potion', db);
        if (healed && healed.hpHealed > 0) {
          floatingText.spawn(player.body.x, player.body.y - 54, `+${healed.hpHealed} HP`, 'heal_hp');
        }
      }
      if (input.wasPressed('Digit2')) {
        const healed = player.usePotion('blue_potion', db);
        if (healed && healed.mpHealed > 0) {
          floatingText.spawn(player.body.x, player.body.y - 54, `+${healed.mpHealed} MP`, 'heal_mp');
        }
      }

      // Portal transition (Up key while standing on a portal)
      if (
        portalCooldown <= 0 &&
        player.isAlive &&
        player.body.grounded &&
        input.wasPressed('ArrowUp')
      ) {
        const portal = mapManager.footholdMap.findOverlappingPortal(
          player.body.x,
          player.body.y
        );
        if (portal) {
          portalCooldown = 0.6;
          floatingText.clear();
          mapManager.loadMap(portal.targetMapId, player, portal.targetPortalId);
          camera.snapTo(
            player.body.x,
            player.body.y,
            mapManager.currentMapData.bounds.width,
            mapManager.currentMapData.bounds.height
          );
          input.endFrame();
          return;
        }
      }

      // Update Player FSM & Combat
      fsm.update(player, input, mapManager.footholdMap, db, dt, {
        onSkillHitFrame: (skill) => {
          combat.executeSkillHit(player, skill, mapManager, floatingText, () => {
            statWindow.refresh();
          });
        },
        onRespawn: () => {
          player.hp = player.maxHp;
          player.mp = player.maxMp;
          player.invulnTimer = 2.0;
          player.state = 'IDLE';
          floatingText.clear();
          mapManager.loadMap('henesys_town', player);
          camera.snapTo(
            player.body.x,
            player.body.y,
            mapManager.currentMapData.bounds.width,
            mapManager.currentMapData.bounds.height
          );
        },
      });

      // Update Monsters & Loot
      mapManager.update(player, floatingText, dt);

      // Monster touch damage check
      combat.checkMobTouchDamage(player, fsm, mapManager.mobs, floatingText);

      // Floating numbers & smooth camera
      floatingText.update(dt);
      camera.follow(
        player.body.x,
        player.body.y,
        mapManager.currentMapData.bounds.width,
        mapManager.currentMapData.bounds.height,
        dt
      );

      input.endFrame();
    },
    () => {
      worldRenderer.render(
        ctx,
        camera,
        mapManager.footholdMap,
        player,
        mapManager.mobs,
        mapManager.lootDrops,
        floatingText.items,
        1 / 60
      );
      debugRenderer.render(ctx, camera, mapManager.footholdMap, player, mapManager.mobs);
      hudRenderer.render(ctx, canvas.width, canvas.height, player, mapManager, db);
    }
  );

  loop.start();
}

bootstrap().catch((err) => {
  console.error('Failed to bootstrap MapleStory Classic prototype:', err);
});
