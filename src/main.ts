import './style.css';
import { Camera } from './engine/Camera';
import { loadGameDatabase } from './engine/DataLoader';
import { GameLoop } from './engine/GameLoop';
import { InputManager } from './engine/InputManager';
import { FloatingTextManager } from './entities/FloatingText';
import { ParticleSystem } from './entities/ParticleSystem';
import { Pet } from './entities/Pet';
import { Player } from './entities/Player';
import { PlayerFSM } from './entities/PlayerFSM';
import { ProjectileManager } from './entities/Projectile';
import { DebugRenderer } from './render/DebugRenderer';
import { WorldRenderer } from './render/WorldRenderer';
import { AudioSystem } from './systems/AudioSystem';
import { CombatSystem } from './systems/CombatSystem';
import { MapManager } from './systems/MapManager';
import { ProgressionSystem } from './systems/ProgressionSystem';
import { QuestSystem } from './systems/QuestSystem';
import { SaveSystem } from './systems/SaveSystem';
import { CharacterCreateScreen } from './ui/CharacterCreateScreen';
import { ControlsWindow } from './ui/ControlsWindow';
import { HUDRenderer } from './ui/HUDRenderer';
import { InventoryWindow } from './ui/InventoryWindow';
import { PetWindow } from './ui/PetWindow';
import { QuestWindow } from './ui/QuestWindow';
import { ShopWindow } from './ui/ShopWindow';
import { SkillWindow } from './ui/SkillWindow';
import { StatWindow } from './ui/StatWindow';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  const statContainer = document.getElementById('stat-window') as HTMLElement;
  const invContainer = document.getElementById('inventory-window') as HTMLElement;
  const skillContainer = document.getElementById('skill-window') as HTMLElement;
  const shopContainer = document.getElementById('shop-window') as HTMLElement;
  const questContainer = document.getElementById('quest-window') as HTMLElement;
  const controlsContainer = document.getElementById('controls-window') as HTMLElement;
  const petContainer = document.getElementById('pet-window') as HTMLElement;
  const charCreateContainer = document.getElementById('char-create-overlay') as HTMLElement;
  const toastEl = document.getElementById('toast-banner') as HTMLElement;
  const petBtn = document.getElementById('btn-pet') as HTMLButtonElement;
  const keysBtn = document.getElementById('btn-keys') as HTMLButtonElement;
  const newCharBtn = document.getElementById('btn-new-char') as HTMLButtonElement;
  const saveBtn = document.getElementById('btn-save') as HTMLButtonElement;
  const resetBtn = document.getElementById('btn-reset') as HTMLButtonElement;

  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context');
  }

  let toastTimer: number | null = null;
  const showToast = (msg: string): void => {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2200);
  };

  const db = await loadGameDatabase();
  const input = new InputManager();
  const camera = new Camera(canvas.width, canvas.height);
  const audio = new AudioSystem();
  const particles = new ParticleSystem();
  const projectiles = new ProjectileManager();
  const floatingText = new FloatingTextManager();
  const quests = new QuestSystem(db);
  const saveSystem = new SaveSystem();

  const mapManager = new MapManager(db, audio);
  const initialMap = db.maps.maps[db.maps.initialMapId];
  const player = new Player(initialMap.defaultSpawn.x, initialMap.defaultSpawn.y);
  player.applyClassSetup('MapleHero', 'fighter', '#6b4226', db);
  const pet = new Pet(initialMap.defaultSpawn.x, initialMap.defaultSpawn.y);

  const fsm = new PlayerFSM();
  const progression = new ProgressionSystem(audio, particles);
  const combat = new CombatSystem(db, progression, quests, audio, particles, camera);

  const worldRenderer = new WorldRenderer();
  const debugRenderer = new DebugRenderer();
  const hudRenderer = new HUDRenderer();

  const unlockAudioOnce = (): void => {
    audio.unlock();
    window.removeEventListener('keydown', unlockAudioOnce);
    window.removeEventListener('pointerdown', unlockAudioOnce);
  };
  window.addEventListener('keydown', unlockAudioOnce);
  window.addEventListener('pointerdown', unlockAudioOnce);

  let statWindow!: StatWindow;
  let invWindow!: InventoryWindow;
  let skillWindow!: SkillWindow;
  let shopWindow!: ShopWindow;
  let questWindow!: QuestWindow;

  const refreshAllWindows = (autoSave = false): void => {
    statWindow.refresh();
    invWindow.refresh();
    skillWindow.refresh();
    shopWindow.refresh();
    questWindow.refresh();
    controlsWindow.refresh();
    if (autoSave) {
      saveSystem.save(mapManager.currentMapData.id, player, quests, pet);
    }
  };

  const usePotionWithFeedback = (itemId: string): void => {
    const healed = player.usePotion(itemId, db);
    if (!healed) return;
    audio.play('potion');
    if (healed.hpHealed > 0) {
      floatingText.spawn(player.body.x, player.body.y - 54, `+${healed.hpHealed} HP`, 'heal_hp');
    }
    if (healed.mpHealed > 0) {
      floatingText.spawn(player.body.x, player.body.y - 54, `+${healed.mpHealed} MP`, 'heal_mp');
    }
    refreshAllWindows();
  };

  statWindow = new StatWindow(statContainer, player, db, () => refreshAllWindows(true));
  invWindow = new InventoryWindow(invContainer, player, db, {
    onUsePotion: usePotionWithFeedback,
    onChanged: () => refreshAllWindows(true),
  });
  skillWindow = new SkillWindow(skillContainer, player, db, () => refreshAllWindows(true));
  shopWindow = new ShopWindow(shopContainer, player, db, audio, () => refreshAllWindows(true));
  questWindow = new QuestWindow(
    questContainer,
    player,
    db,
    quests,
    progression,
    floatingText,
    audio,
    () => refreshAllWindows(true)
  );
  const controlsWindow = new ControlsWindow(controlsContainer, player, db);
  const petWindow = new PetWindow(petContainer, pet, () => {
    saveSystem.save(mapManager.currentMapData.id, player, quests, pet);
  });

  // Restore saved progress if present
  const loadedMapId = saveSystem.load(player, quests, db, pet);
  const startMapId = loadedMapId ?? db.maps.initialMapId;
  mapManager.loadMap(startMapId, player);
  pet.snapToPlayer(player);
  camera.snapTo(
    player.body.x,
    player.body.y,
    mapManager.currentMapData.bounds.width,
    mapManager.currentMapData.bounds.height
  );

  const charCreate = new CharacterCreateScreen(
    charCreateContainer,
    db,
    ({ name, classId, hairColor }) => {
      player.applyClassSetup(name, classId, hairColor, db);
      quests.loadSaveData({ activeIds: [], completedIds: [], killCounts: {} });
      projectiles.clear();
      particles.clear();
      floatingText.clear();
      mapManager.loadMap(db.maps.initialMapId, player);
      pet.snapToPlayer(player);
      camera.snapTo(
        player.body.x,
        player.body.y,
        mapManager.currentMapData.bounds.width,
        mapManager.currentMapData.bounds.height
      );
      refreshAllWindows(true);
      showToast(`Welcome ${player.name} (${player.job})!`);
    },
    () => {
      showToast(`Continue — Lv.${player.level} ${player.name} (${player.job})`);
    }
  );

  // Show Character Creation on startup (with Continue button if save exists)
  charCreate.open(
    Boolean(loadedMapId),
    loadedMapId ? `Lv.${player.level} ${player.name} (${player.job})` : ''
  );

  petBtn.addEventListener('click', () => petWindow.toggle());
  keysBtn.addEventListener('click', () => controlsWindow.toggle());
  newCharBtn.addEventListener('click', () => {
    charCreate.open(true, `Lv.${player.level} ${player.name} (${player.job})`);
  });
  saveBtn.addEventListener('click', () => {
    if (saveSystem.save(mapManager.currentMapData.id, player, quests, pet)) {
      showToast('Game Saved!');
    }
  });
  resetBtn.addEventListener('click', () => {
    saveSystem.clear();
    window.location.reload();
  });

  // Allow clicking HUD shortcut badges & top-right pills directly
  canvas.addEventListener('click', (e) => {
    if (charCreate.isVisible) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;

    if (cy >= 44 && cy <= 64 && cx >= canvas.width - 116 && cx <= canvas.width - 14) {
      const muted = audio.toggleMute();
      showToast(muted ? 'Audio Muted' : 'Audio Enabled');
      return;
    }

    if (cy >= 44 && cy <= 64 && cx >= canvas.width - 220 && cx < canvas.width - 116) {
      controlsWindow.toggle();
      return;
    }

    const slotTop = canvas.height - 76 + 9;
    const slotBottom = slotTop + 44;
    if (cy >= slotTop && cy <= slotBottom) {
      if (cx >= 782 && cx <= 832) statWindow.toggle();
      else if (cx >= 838 && cx <= 888) skillWindow.toggle();
      else if (cx >= 894 && cx <= 944) invWindow.toggle();
      else if (cx >= 950 && cx <= 1000) questWindow.toggle();
    }
  });

  let portalCooldown = 0;
  let lootHoldCooldown = 0;
  let hitStopTimer = 0;

  const combatHooks = {
    onStatsChanged: () => refreshAllWindows(true),
    onHitStop: (sec: number) => {
      hitStopTimer = Math.max(hitStopTimer, sec);
    },
    onQuestProgress: () => questWindow.refresh(),
  };

  const loop = new GameLoop(
    (dt) => {
      // Pause gameplay input while Character Creation screen is open
      if (charCreate.isVisible) {
        input.endFrame();
        return;
      }

      if (portalCooldown > 0) portalCooldown = Math.max(0, portalCooldown - dt);
      if (lootHoldCooldown > 0) lootHoldCooldown = Math.max(0, lootHoldCooldown - dt);

      if (input.wasPressed('F1')) debugRenderer.enabled = !debugRenderer.enabled;
      if (input.wasPressed('KeyM')) {
        const muted = audio.toggleMute();
        showToast(muted ? 'Audio Muted' : 'Audio Enabled');
      }
      if (input.wasPressed('KeyS')) statWindow.toggle();
      if (input.wasPressed('KeyI')) invWindow.toggle();
      if (input.wasPressed('KeyK')) skillWindow.toggle();
      if (input.wasPressed('KeyQ')) questWindow.toggle();
      if (input.wasPressed('KeyH')) controlsWindow.toggle();
      if (input.wasPressed('KeyP')) petWindow.toggle();
      if (input.wasPressed('Escape')) {
        statWindow.close();
        invWindow.close();
        skillWindow.close();
        shopWindow.close();
        questWindow.close();
        controlsWindow.close();
        petWindow.close();
      }
      if (input.isDown('KeyZ') && lootHoldCooldown <= 0) {
        if (mapManager.tryPickupLoot(player)) {
          lootHoldCooldown = 0.08;
        }
      }
      if (input.wasPressed('Digit1')) {
        const healed = player.useQuickPotion('hp', db);
        if (healed && healed.hpHealed > 0) {
          audio.play('potion');
          floatingText.spawn(player.body.x, player.body.y - 54, `+${healed.hpHealed} HP`, 'heal_hp');
          refreshAllWindows();
        }
      }
      if (input.wasPressed('Digit2')) {
        const healed = player.useQuickPotion('mp', db);
        if (healed && healed.mpHealed > 0) {
          audio.play('potion');
          floatingText.spawn(player.body.x, player.body.y - 54, `+${healed.mpHealed} MP`, 'heal_mp');
          refreshAllWindows();
        }
      }

      // NPC interaction
      if (player.isAlive && (input.wasPressed('KeyE') || input.wasPressed('ArrowUp'))) {
        const npc = mapManager.findNearbyNpc(player.body.x, player.body.y);
        if (npc) {
          if (npc.role === 'shop') shopWindow.open(npc);
          else questWindow.openForNpc(npc);
          input.endFrame();
          return;
        }
      }

      // Portal transition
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
          audio.play('portal');
          floatingText.clear();
          particles.clear();
          projectiles.clear();
          shopWindow.close();
          mapManager.loadMap(portal.targetMapId, player, portal.targetPortalId);
          pet.snapToPlayer(player);
          saveSystem.save(mapManager.currentMapData.id, player, quests, pet);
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

      if (hitStopTimer > 0) {
        hitStopTimer = Math.max(0, hitStopTimer - dt);
        particles.update(dt * 0.35);
        floatingText.update(dt * 0.5);
        input.endFrame();
        return;
      }

      // Update Player FSM & Combat
      fsm.update(player, input, mapManager.footholdMap, db, dt, {
        onSkillStart: (skill) => {
          if (skill.kind === 'projectile') audio.play('swing');
          else if (skill.kind === 'aoe' || skill.kind === 'heal') audio.play('slash_blast');
          else if (skill.kind === 'dash' || skill.kind === 'teleport' || skill.kind === 'flash_jump') audio.play('dash');
          else if (skill.kind === 'buff') audio.play('buff');
          else audio.play(skill.mpCost > 0 ? 'power_strike' : 'swing');
        },
        onSkillHitFrame: (skill) => {
          combat.executeSkillHit(player, skill, mapManager, projectiles, floatingText, combatHooks);
        },
        onRespawn: () => {
          player.hp = player.maxHp;
          player.mp = player.maxMp;
          player.invulnTimer = 2.0;
          player.state = 'IDLE';
          floatingText.clear();
          particles.clear();
          projectiles.clear();
          mapManager.loadMap('henesys_town', player);
          pet.snapToPlayer(player);
          saveSystem.save(mapManager.currentMapData.id, player, quests, pet);
          camera.snapTo(
            player.body.x,
            player.body.y,
            mapManager.currentMapData.bounds.width,
            mapManager.currentMapData.bounds.height
          );
        },
      });

      // Update Projectiles, Pet Companion (Auto-Loot + Auto HP/MP), Monsters & Loot
      combat.updateProjectiles(player, projectiles, mapManager, floatingText, combatHooks, dt);
      pet.update(player, mapManager.lootDrops, db, floatingText, dt, {
        onAutoPotion: () => {
          audio.play('potion');
          refreshAllWindows();
        },
      });
      mapManager.update(player, floatingText, dt, () => {
        invWindow.refresh();
        questWindow.refresh();
      });

      // Monster touch & Boss slam damage check
      combat.checkMobTouchDamage(player, fsm, mapManager.mobs, floatingText);

      // Particles, Floating numbers & smooth camera
      particles.update(dt);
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
        pet,
        mapManager.mobs,
        mapManager.npcs,
        mapManager.lootDrops,
        projectiles.items,
        particles.items,
        floatingText.items,
        db,
        quests,
        1 / 60
      );
      debugRenderer.render(ctx, camera, mapManager.footholdMap, player, mapManager.mobs);
      hudRenderer.render(ctx, canvas.width, canvas.height, player, mapManager, db, quests, audio);
    }
  );

  loop.start();
}

bootstrap().catch((err) => {
  console.error('Failed to bootstrap MapleStory Classic RPG:', err);
});
