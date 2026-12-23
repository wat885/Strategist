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
import { assets } from './render/AssetManager';
import { WorldRenderer } from './render/WorldRenderer';
import { AudioSystem } from './systems/AudioSystem';
import { AutoBattleSystem } from './systems/AutoBattleSystem';
import { CombatSystem } from './systems/CombatSystem';
import { MapManager } from './systems/MapManager';
import { ProgressionSystem } from './systems/ProgressionSystem';
import { QuestSystem } from './systems/QuestSystem';
import { SaveSystem } from './systems/SaveSystem';
import { CharacterCreateScreen } from './ui/CharacterCreateScreen';
import { CheatWindow } from './ui/CheatWindow';
import { ControlsWindow } from './ui/ControlsWindow';
import { HUDRenderer } from './ui/HUDRenderer';
import { InventoryWindow } from './ui/InventoryWindow';
import { PetWindow } from './ui/PetWindow';
import { QuestWindow } from './ui/QuestWindow';
import { ShopWindow } from './ui/ShopWindow';
import { SkillWindow } from './ui/SkillWindow';
import { StatWindow } from './ui/StatWindow';
import { TouchControls } from './ui/TouchControls';
import { WorldMapWindow } from './ui/WorldMapWindow';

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
  const worldMapContainer = document.getElementById('worldmap-window') as HTMLElement;
  const cheatContainer = document.getElementById('cheat-window') as HTMLElement;
  const charCreateContainer = document.getElementById('char-create-overlay') as HTMLElement;
  const mobileHudEl = document.getElementById('mobile-hud') as HTMLElement;
  const touchContainer = document.getElementById('touch-controls') as HTMLElement;
  const toastEl = document.getElementById('toast-banner') as HTMLElement;
  const mapBtn = document.getElementById('btn-map') as HTMLButtonElement;
  const petBtn = document.getElementById('btn-pet') as HTMLButtonElement;
  const autoBtn = document.getElementById('btn-auto') as HTMLButtonElement;
  const keysBtn = document.getElementById('btn-keys') as HTMLButtonElement;
  const cheatsBtn = document.getElementById('btn-cheats') as HTMLButtonElement;
  const touchBtn = document.getElementById('btn-touch') as HTMLButtonElement;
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
  assets.preloadAll();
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

  const warpToMap = (targetMapId: string, cost = 0): void => {
    if (cost > 0) {
      if (player.mesos < cost) {
        showToast(`Need ${cost} Mesos for Victoria Cab!`);
        return;
      }
      player.mesos -= cost;
    }
    audio.play('portal');
    floatingText.clear();
    particles.clear();
    projectiles.clear();
    shopWindow.close();
    mapManager.loadMap(targetMapId, player);
    pet.snapToPlayer(player);
    worldMapWindow.updateMap(mapManager.currentMapData.id);
    saveSystem.save(mapManager.currentMapData.id, player, quests, pet);
    camera.snapTo(
      player.body.x,
      player.body.y,
      mapManager.currentMapData.bounds.width,
      mapManager.currentMapData.bounds.height
    );
    showToast(`Arrived at ${mapManager.currentMapData.name}!`);
  };

  const useConsumableWithFeedback = (itemId: string): void => {
    const item = db.items[itemId];
    if (!item) return;

    // Nearest Town Return Scroll (warps to the nearest town of your current region!)
    if (item.isReturnScroll) {
      if (player.removeItem(itemId, 1)) {
        const nearest = mapManager.currentMapData.nearestTownId ?? 'henesys_town';
        warpToMap(nearest, 0);
        refreshAllWindows(true);
      }
      return;
    }

    // Classic Weapon / Armor / Gloves / Cape / Shoes / Chaos Upgrade Scroll!
    if (item.scrollSlot || item.isChaosScroll) {
      const res = player.applyScroll(itemId, db);
      if (!res) {
        showToast('Cannot scroll (no matching gear equipped or already +10)');
        return;
      }
      if (res.success) {
        audio.play('level_up');
        particles.spawnLevelUp(player.body.x, player.body.y);
        const tag = item.isChaosScroll ? `CHAOS (${res.delta >= 0 ? `+${res.delta}` : res.delta})` : `SCROLL SUCCESS!`;
        floatingText.spawn(player.body.x, player.body.y - 72, `${tag} ${res.itemName} (+${res.newLevel})`, 'level_up', 1.6);
        showToast(`${tag} ${res.itemName} is now +${res.newLevel}!`);
      } else {
        audio.play('hit');
        floatingText.spawn(player.body.x, player.body.y - 68, 'Scroll Failed...', 'player_hit', 1.2);
        showToast('Scroll Failed (gear remained safe)');
      }
      refreshAllWindows(true);
      return;
    }

    // Potions & Buff Consumables
    const healed = player.usePotion(itemId, db);
    if (!healed) return;
    audio.play(healed.buffName ? 'buff' : 'potion');
    if (healed.buffName) {
      particles.spawnBuffAura(player.body.x, player.body.y, item.color);
      floatingText.spawn(player.body.x, player.body.y - 66, `${healed.buffName}!`, 'level_up', 1.4);
      showToast(`Active Buff: ${healed.buffName}!`);
    }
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
    onUseConsumable: useConsumableWithFeedback,
    onChanged: () => refreshAllWindows(true),
  });
  skillWindow = new SkillWindow(
    skillContainer,
    player,
    db,
    () => refreshAllWindows(true),
    (tier, jobName) => {
      audio.play('level_up');
      particles.spawnLevelUp(player.body.x, player.body.y);
      floatingText.spawn(player.body.x, player.body.y - 96, `${tier}TH JOB: ${jobName.toUpperCase()}!`, 'level_up', 2.2);
      showToast(`Job Advancement! You are now a ${jobName}! (+5 AP / +5 SP)`);
      refreshAllWindows(true);
    }
  );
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
  const petWindow = new PetWindow(petContainer, pet, player, () => {
    saveSystem.save(mapManager.currentMapData.id, player, quests, pet);
  });
  const worldMapWindow = new WorldMapWindow(worldMapContainer, db, player, warpToMap);

  // Restore Slot 0 if present so background shows a valid map
  const slotsAtBoot = saveSystem.listSlots();
  const firstOccupied = slotsAtBoot.find((s) => s.occupied);
  const loadedMapId = firstOccupied
    ? saveSystem.load(player, quests, db, pet, firstOccupied.slotIndex)
    : null;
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
    ({ slotIndex, name, classId, hairColor }) => {
      saveSystem.activeSlot = slotIndex;
      player.applyClassSetup(name, classId, hairColor, db);
      quests.loadSaveData({ activeIds: [], completedIds: [], killCounts: {} });
      projectiles.clear();
      particles.clear();
      floatingText.clear();
      mapManager.loadMap(db.maps.initialMapId, player);
      pet.snapToPlayer(player);
      worldMapWindow.updateMap(mapManager.currentMapData.id);
      camera.snapTo(
        player.body.x,
        player.body.y,
        mapManager.currentMapData.bounds.width,
        mapManager.currentMapData.bounds.height
      );
      refreshAllWindows(true);
      showToast(`Created Slot ${slotIndex + 1}: ${player.name} (${player.job})!`);
    },
    (slotIndex) => {
      const mId = saveSystem.load(player, quests, db, pet, slotIndex);
      if (mId) {
        projectiles.clear();
        particles.clear();
        floatingText.clear();
        mapManager.loadMap(mId, player);
        pet.snapToPlayer(player);
        worldMapWindow.updateMap(mapManager.currentMapData.id);
        camera.snapTo(
          player.body.x,
          player.body.y,
          mapManager.currentMapData.bounds.width,
          mapManager.currentMapData.bounds.height
        );
        refreshAllWindows();
        showToast(`Loaded Slot ${slotIndex + 1}: Lv.${player.level} ${player.name} (${player.job})`);
      }
    },
    (slotIndex) => {
      saveSystem.deleteSlot(slotIndex);
      charCreate.updateSlots(saveSystem.listSlots());
      showToast(`Deleted Slot ${slotIndex + 1}`);
    }
  );

  // Show 3-Slot Character Select & Creation on startup
  charCreate.open(saveSystem.listSlots(), saveSystem.activeSlot);

  const cheatWindow = new CheatWindow(
    cheatContainer,
    player,
    db,
    mapManager,
    combat,
    floatingText,
    particles,
    audio,
    {
      onMutated: () => refreshAllWindows(true),
      onWarpMap: (targetMapId) => {
        projectiles.clear();
        particles.clear();
        floatingText.clear();
        mapManager.loadMap(targetMapId, player);
        pet.snapToPlayer(player);
        worldMapWindow.updateMap(mapManager.currentMapData.id);
        camera.snapTo(
          player.body.x,
          player.body.y,
          mapManager.currentMapData.bounds.width,
          mapManager.currentMapData.bounds.height
        );
        audio.play('portal');
        refreshAllWindows(true);
        showToast(`GM Warped -> ${mapManager.currentMapData.name}`);
      },
      onToast: showToast,
      getCombatHooks: () => combatHooks,
    }
  );

  const autoBattle = new AutoBattleSystem();
  const toggleAutoBattle = (): void => {
    const on = autoBattle.toggle(input);
    autoBtn.classList.toggle('active', on);
    autoBtn.textContent = on ? '🤖 AUTO: ON (T)' : '🤖 AUTO (T)';
    showToast(on ? '🤖 Auto-Farm ON!' : 'Auto-Farm OFF');
  };

  mapBtn.addEventListener('click', () => worldMapWindow.toggle(mapManager.currentMapData.id));
  petBtn.addEventListener('click', () => petWindow.toggle());
  autoBtn.addEventListener('click', toggleAutoBattle);
  keysBtn.addEventListener('click', () => controlsWindow.toggle());
  cheatsBtn.addEventListener('click', () => cheatWindow.toggle());
  const touchControls = new TouchControls(touchContainer, mobileHudEl, input, {
    onStats: () => statWindow.toggle(),
    onSkills: () => skillWindow.toggle(),
    onInv: () => invWindow.toggle(),
    onQuests: () => questWindow.toggle(),
    onMap: () => worldMapWindow.toggle(mapManager.currentMapData.id),
    onPet: () => petWindow.toggle(),
    onChars: () => {
      autoBattle.setEnabled(false, input);
      autoBtn.classList.remove('active');
      autoBtn.textContent = '🤖 AUTO (T)';
      saveSystem.save(mapManager.currentMapData.id, player, quests, pet);
      charCreate.open(saveSystem.listSlots(), saveSystem.activeSlot);
    },
    onCheats: () => cheatWindow.toggle(),
    onToggleAuto: toggleAutoBattle,
    onToggleMute: () => {
      const muted = audio.toggleMute();
      showToast(muted ? 'Audio Muted' : 'Audio Enabled');
    },
  });
  touchBtn.addEventListener('click', () => {
    const shown = touchControls.toggleForceVisible();
    showToast(shown ? 'Touch Pad Shown' : 'Touch Pad Hidden');
  });
  newCharBtn.addEventListener('click', () => {
    saveSystem.save(mapManager.currentMapData.id, player, quests, pet);
    charCreate.open(saveSystem.listSlots(), saveSystem.activeSlot);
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
      if (input.wasPressed('KeyT')) toggleAutoBattle();
      if (input.wasPressed('KeyW')) worldMapWindow.toggle(mapManager.currentMapData.id);
      if (input.wasPressed('F9')) cheatWindow.toggle();
      if (input.wasPressed('Escape')) {
        statWindow.close();
        invWindow.close();
        skillWindow.close();
        shopWindow.close();
        questWindow.close();
        controlsWindow.close();
        petWindow.close();
        worldMapWindow.close();
        cheatWindow.close();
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

      // Treasure Chest or NPC interaction (KeyE or ArrowUp)
      if (player.isAlive && (input.wasPressed('KeyE') || input.wasPressed('ArrowUp'))) {
        const chest = mapManager.findNearbyChest(player.body.x, player.body.y);
        if (chest && mapManager.openChest(chest, player, floatingText, particles)) {
          input.endFrame();
          return;
        }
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
          worldMapWindow.updateMap(mapManager.currentMapData.id);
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

      // Auto-Farm / Auto-Battle AI (generates virtual keys before FSM runs)
      autoBattle.update(player, mapManager, input, db, audio, floatingText, dt, () =>
        refreshAllWindows()
      );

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

      // Update Projectiles, Combo, Pet Companion, Monsters & Loot
      combat.updateCombo(dt);
      combat.updateProjectiles(player, projectiles, mapManager, floatingText, combatHooks, dt);
      pet.update(player, mapManager.lootDrops, db, floatingText, dt, {
        onAutoPotion: () => {
          audio.play('potion');
          refreshAllWindows();
        },
      });
      mapManager.update(
        player,
        floatingText,
        dt,
        () => {
          invWindow.refresh();
          questWindow.refresh();
        },
        (mob, dmg) => {
          combat.handlePoisonTick(player, mob, dmg, mapManager, floatingText, combatHooks);
        }
      );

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

      touchControls.sync(player, db, mapManager, quests, audio, dt, autoBattle.enabled);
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
        mapManager.chests,
        mapManager.lootDrops,
        projectiles.items,
        particles.items,
        floatingText.items,
        db,
        quests,
        1 / 60
      );
      debugRenderer.render(ctx, camera, mapManager.footholdMap, player, mapManager.mobs);
      hudRenderer.render(
        ctx,
        canvas.width,
        canvas.height,
        player,
        mapManager,
        db,
        quests,
        audio,
        combat.comboCount,
        autoBattle.enabled
      );
    }
  );

  loop.start();
}

bootstrap().catch((err) => {
  console.error('Failed to bootstrap LeafStory Classic RPG:', err);
});
