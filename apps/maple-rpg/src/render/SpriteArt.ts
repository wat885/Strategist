import type { GameDatabase, NpcData } from '../engine/types';
import type { Mob } from '../entities/Mob';
import { PET_CATALOG, type Pet } from '../entities/Pet';
import type { Player } from '../entities/Player';
import type { TreasureChest } from '../entities/TreasureChest';
import type { QuestSystem } from '../systems/QuestSystem';
import { assets } from './AssetManager';

const INK = '#2a1d17';

export function drawMaplePlayer(
  ctx: CanvasRenderingContext2D,
  player: Player,
  db: GameDatabase,
  time: number
): void {
  const x = player.body.x;
  const y = player.body.y;
  const isDead = player.state === 'DEAD';
  const isProne = player.state === 'PRONE';
  const isClimb = player.state === 'CLIMB';
  const isJump = player.state === 'JUMP';
  const isWalk = player.state === 'WALK';
  const isAttack = player.state === 'ATTACK' && Boolean(player.activeAttack);
  const isHit = player.state === 'HIT';

  const armorItem = player.equipment.armor ? db.items[player.equipment.armor] : null;
  const hatItem = player.equipment.hat ? db.items[player.equipment.hat] : null;
  const weaponItem = player.equipment.weapon ? db.items[player.equipment.weapon] : null;

  const tunicColor = armorItem?.color ?? '#3b82f6';
  const tunicShade =
    player.equipment.armor === 'knight_plate'
      ? '#991b1b'
      : player.equipment.armor === 'iron_mail'
        ? '#475569'
        : '#1d4ed8';

  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft ground shadow
  ctx.fillStyle = 'rgba(20, 24, 38, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 1, isProne ? 22 : 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Classic MapleStory carved gravestone when dead
  if (isDead) {
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-18, -42, 36, 42, [16, 16, 3, 3]);
    ctx.fill();
    ctx.stroke();

    // Inner stone bevel & moss
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(-14, -38, 28, 34, [13, 13, 2, 2]);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(-11, -6, 4, 0, Math.PI * 2);
    ctx.arc(-6, -4, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.font = '900 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('R.I.P', 0, -19);
    ctx.restore();
    return;
  }

  // Flip horizontally to facing direction (except climb which is symmetric back-view)
  const facing = player.body.facing;
  const breathe = !isWalk && !isJump ? Math.sin(time * 3.5) * 1.1 : 0;
  const walkCycle = isWalk ? player.animTime * 15 : 0;
  const walkBob = isWalk ? Math.abs(Math.sin(walkCycle)) * 3.2 : 0;
  const isBlinking = Math.sin(time * 0.9) > 0.975 && !isHit && !isAttack;

  // 3-phase attack swing angle
  let swingPhase = 0;
  if (isAttack && player.activeAttack) {
    swingPhase = Math.min(
      1,
      player.activeAttack.elapsedMs / player.activeAttack.skill.castDurationMs
    );
  }

  ctx.save();
  if (!isClimb) {
    ctx.scale(facing, 1);
  }

  if (isProne) {
    // Classic Maple Prone Pose
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    // Boots sticking back
    ctx.beginPath();
    ctx.roundRect(-24, -10, 12, 8, 4);
    ctx.fill();
    ctx.stroke();

    // Horizontal torso
    ctx.fillStyle = tunicColor;
    ctx.beginPath();
    ctx.roundRect(-16, -18, 28, 15, 6);
    ctx.fill();
    ctx.stroke();

    // Head looking forward
    drawChibiHead(ctx, 13, -22, false, isBlinking, isHit, hatItem?.id ?? null, hatItem?.color ?? null, player.hairColor, time);

    // Weapon held low in front
    if (weaponItem) {
      ctx.save();
      ctx.translate(14, -9);
      ctx.rotate(Math.PI * 0.48);
      drawEquippedWeapon(ctx, weaponItem.id, weaponItem.color, weaponItem.weaponVisual ?? 'sword');
      ctx.restore();
    }
  } else {
    const bodyY = -walkBob - breathe;

    // 0. Style Aura Ring (behind player)
    if (player.auraStyle !== 'none') {
      const auraColor =
        player.auraStyle === 'gold'
          ? 'rgba(250, 204, 21, 0.45)'
          : player.auraStyle === 'flame'
            ? 'rgba(249, 115, 22, 0.48)'
            : player.auraStyle === 'frost'
              ? 'rgba(56, 189, 248, 0.48)'
              : 'rgba(168, 85, 247, 0.5)';
      const pulse = 1 + Math.sin(time * 6) * 0.08;
      ctx.save();
      const ag = ctx.createRadialGradient(0, -24 + bodyY, 4, 0, -24 + bodyY, 34 * pulse);
      ag.addColorStop(0, auraColor);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, -24 + bodyY, 34 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 0b. Style Wings (Angel / Demon / Fairy behind body!)
    if (!isClimb && player.wingStyle !== 'none') {
      const flap = Math.sin(time * 7) * 5;
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      if (player.wingStyle === 'angel') {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(-6, -26 + bodyY);
        ctx.quadraticCurveTo(-28, -42 + bodyY + flap, -24, -18 + bodyY);
        ctx.quadraticCurveTo(-18, -14 + bodyY, -6, -18 + bodyY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (player.wingStyle === 'demon') {
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.moveTo(-6, -26 + bodyY);
        ctx.lineTo(-28, -44 + bodyY + flap);
        ctx.lineTo(-22, -16 + bodyY);
        ctx.lineTo(-14, -22 + bodyY);
        ctx.lineTo(-6, -16 + bodyY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (player.wingStyle === 'fairy') {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.78)';
        ctx.beginPath();
        ctx.ellipse(-16, -28 + bodyY + flap * 0.6, 12, 7, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(244, 114, 182, 0.72)';
        ctx.beginPath();
        ctx.ellipse(-13, -18 + bodyY - flap * 0.4, 9, 5, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 1. Fluttering Equipped Cape Model (Pink Adventurer / Gaia / Crimson Balrog Wings Cape!)
    if (!isClimb) {
      const capeWave = Math.sin(time * 8 + (isWalk ? 2 : 0)) * (isWalk || isJump ? 5 : 2);
      const capeId = player.equipment.cape;
      const equippedCape = capeId ? db.items[capeId] : null;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;

      if (capeId === 'balrog_wings_cape') {
        // Jagged Crimson Balrog Demon Cape with dark trim!
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.moveTo(-6, -28 + bodyY);
        ctx.lineTo(-24 - capeWave * 0.7, -34 + bodyY);
        ctx.lineTo(-20 - capeWave, -12 + bodyY);
        ctx.lineTo(-14 - capeWave * 0.5, -17 + bodyY);
        ctx.lineTo(-12 - capeWave * 0.6, -6 + bodyY);
        ctx.lineTo(-4, -10 + bodyY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-8, -26 + bodyY);
        ctx.lineTo(-20 - capeWave * 0.6, -29 + bodyY);
        ctx.stroke();
      } else if (capeId === 'gaia_cape') {
        // Radiant Yellow Gaia Cape with royal gold hem
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(-6, -29 + bodyY);
        ctx.quadraticCurveTo(-21 - capeWave * 0.6, -18 + bodyY, -19 - capeWave, -6 + bodyY);
        ctx.lineTo(-4, -9 + bodyY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(-12 - capeWave * 0.4, -16 + bodyY, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle =
          equippedCape?.color ?? (player.equipment.armor === 'knight_plate' ? '#fbbf24' : '#ef4444');
        ctx.beginPath();
        ctx.moveTo(-6, -28 + bodyY);
        ctx.quadraticCurveTo(-17 - capeWave * 0.5, -18 + bodyY, -16 - capeWave, -8 + bodyY);
        ctx.lineTo(-4, -10 + bodyY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 2. Back Arm + Equipped Glove Model
    const gloveItem = player.equipment.gloves ? db.items[player.equipment.gloves] : null;
    const shoeItem = player.equipment.shoes ? db.items[player.equipment.shoes] : null;
    if (!isClimb) {
      ctx.fillStyle = '#fed7aa';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      const backArmAngle = isWalk ? -Math.sin(walkCycle) * 0.45 : isJump ? -0.7 : 0.15;
      ctx.save();
      ctx.translate(5, -24 + bodyY);
      ctx.rotate(backArmAngle);
      ctx.beginPath();
      ctx.roundRect(-3, 0, 6, 12, 3);
      ctx.fill();
      ctx.stroke();
      if (gloveItem) {
        ctx.fillStyle = gloveItem.color;
        ctx.beginPath();
        ctx.roundRect(-3.6, 6, 7.2, 6.5, 3);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Articulated Legs + Equipped Shoes Model (Snowshoes / Facestompers / Classic Boots!)
    const legSwing = isWalk ? Math.sin(walkCycle) * 6 : isClimb ? Math.sin(player.body.y * 0.18) * 4 : 0;
    const jumpTuck = isJump ? -4 : 0;
    const backBootColor = shoeItem?.color ?? '#78350f';
    const frontBootColor = shoeItem?.color ?? '#92400e';
    const isSnowshoe = player.equipment.shoes === 'snowshoes' || player.equipment.shoes === 'yellow_snowshoes';
    const isFacestomper = player.equipment.shoes === 'facestompers';

    // Back leg
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(-8 - legSwing * 0.6, -12 + jumpTuck, 7, 11, 3);
    ctx.fill();
    ctx.stroke();
    // Back boot
    ctx.fillStyle = backBootColor;
    ctx.beginPath();
    ctx.roundRect(-9 - legSwing * 0.6, -5 + jumpTuck, isFacestomper ? 12 : 10, 6, 3);
    ctx.fill();
    ctx.stroke();
    if (isSnowshoe) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-9 - legSwing * 0.6, -6.5 + jumpTuck, 9, 2.2);
    }

    // Front leg
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(1 + legSwing * 0.6, -12 + (isJump ? -2 : 0), 7, 11, 3);
    ctx.fill();
    ctx.stroke();
    // Front boot
    ctx.fillStyle = frontBootColor;
    ctx.beginPath();
    ctx.roundRect(0 + legSwing * 0.6, -5 + (isJump ? -2 : 0), isFacestomper ? 12 : 10, 6, 3);
    ctx.fill();
    ctx.stroke();
    if (isSnowshoe) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0 + legSwing * 0.6, -6.5 + (isJump ? -2 : 0), 9, 2.2);
    } else if (isFacestomper) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(7 + legSwing * 0.6, -4 + (isJump ? -2 : 0), 3, 3.5);
    }

    // 4. Torso (Equipped Armor Model: Dragon Lord / Dyle Scale / Sauna Robe / Classic Tunic!)
    ctx.fillStyle = tunicColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-11, -30 + bodyY, 22, 21, 6);
    ctx.fill();
    ctx.stroke();

    // Lower shading band on torso
    ctx.fillStyle = tunicShade;
    ctx.beginPath();
    ctx.roundRect(-10, -17 + bodyY, 20, 7, [0, 0, 5, 5]);
    ctx.fill();

    if (player.equipment.armor === 'dragon_armor') {
      // Dragon Lord Armor: Golden shoulder pauldrons & glowing ruby chest core!
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(-11, -27 + bodyY, 5, 4, -0.3, 0, Math.PI * 2);
      ctx.ellipse(11, -27 + bodyY, 5, 4, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, -27 + bodyY);
      ctx.lineTo(4, -22 + bodyY);
      ctx.lineTo(0, -17 + bodyY);
      ctx.lineTo(-4, -22 + bodyY);
      ctx.closePath();
      ctx.fill();
    } else if (player.equipment.armor === 'dyle_scale_armor') {
      // Dyle Scale Mail: Emerald ridge plates
      ctx.fillStyle = '#34d399';
      ctx.fillRect(-9, -27 + bodyY, 18, 3);
      ctx.fillRect(-8, -22 + bodyY, 16, 2.5);
    } else if (player.equipment.armor === 'sauna_robe') {
      // Classic Maple Sauna Robe: White towel trim!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-10, -29 + bodyY, 20, 3.5);
      ctx.fillRect(-2, -29 + bodyY, 4, 18);
    } else {
      // White collar & leather belt
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-5, -30 + bodyY);
      ctx.lineTo(0, -25 + bodyY);
      ctx.lineTo(5, -30 + bodyY);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#78350f';
    ctx.fillRect(-10.5, -15 + bodyY, 21, 3.5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-2.5, -15.5 + bodyY, 5, 4.5);

    // 5. Chibi Head (Large, expressive, 2-head proportion)
    drawChibiHead(
      ctx,
      0,
      -44 + bodyY,
      isClimb,
      isBlinking,
      isHit,
      hatItem?.id ?? null,
      hatItem?.color ?? null,
      player.hairColor,
      time
    );

    // 6. Front Arm + Weapon
    if (isClimb) {
      const climbArm = Math.sin(player.body.y * 0.18) * 4;
      ctx.fillStyle = '#fed7aa';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-15, -30 + climbArm, 6, 12, 3);
      ctx.roundRect(9, -30 - climbArm, 6, 12, 3);
      ctx.fill();
      ctx.stroke();
    } else {
      const wVisual = weaponItem?.weaponVisual ?? 'sword';
      let armAngle = isWalk ? Math.sin(walkCycle) * 0.45 : isJump ? -0.9 : -0.15;
      let weaponAngle = -0.35;
      let thrustX = 0;
      let thrustY = 0;

      if (isAttack) {
        if (wVisual === 'bow' || wVisual === 'crossbow') {
          // Horizontal draw & release with crisp recoil
          if (swingPhase < 0.35) {
            const t = swingPhase / 0.35;
            armAngle = -1.45;
            weaponAngle = -1.52;
            thrustX = -2 * t;
          } else if (swingPhase < 0.65) {
            const t = (swingPhase - 0.35) / 0.3;
            armAngle = -1.55 - Math.sin(t * Math.PI) * 0.18;
            weaponAngle = -1.62;
            thrustX = -4 * (1 - t);
          } else {
            armAngle = -1.25;
            weaponAngle = -1.35;
          }
        } else if (wVisual === 'staff') {
          // Raise magic staff high overhead to channel spells!
          const lift = Math.sin(Math.min(1, swingPhase * 1.4) * Math.PI * 0.5);
          armAngle = -0.4 - lift * 2.05;
          weaponAngle = -0.5 - lift * 1.85;
          thrustY = -4 * lift;
        } else if (wVisual === 'dagger' || wVisual === 'claw') {
          // Ultra-fast forward stab / wrist-flick throwing pose
          if (swingPhase < 0.2) {
            armAngle = -0.9;
            weaponAngle = -0.8;
            thrustX = -3;
          } else if (swingPhase < 0.55) {
            const t = (swingPhase - 0.2) / 0.35;
            armAngle = -0.9 + t * 2.15;
            weaponAngle = -0.8 + t * 2.35;
            thrustX = 8 * Math.sin(t * Math.PI);
          } else {
            armAngle = 0.85;
            weaponAngle = 1.05;
          }
        } else if (wVisual === 'knuckle') {
          // Forward lunging brawler punch / uppercut!
          if (swingPhase < 0.22) {
            armAngle = 0.65;
            weaponAngle = 0.65;
            thrustX = -4;
          } else if (swingPhase < 0.62) {
            const t = (swingPhase - 0.22) / 0.4;
            armAngle = -1.55 - t * 0.35;
            weaponAngle = -1.55;
            thrustX = 11 * Math.sin(t * Math.PI);
            thrustY = -3 * t;
          } else {
            armAngle = -1.2;
            weaponAngle = -1.2;
          }
        } else if (wVisual === 'gun') {
          // Leveled aim + sharp upward recoil kick!
          if (swingPhase < 0.25) {
            armAngle = -1.55;
            weaponAngle = -1.55;
          } else if (swingPhase < 0.6) {
            const t = (swingPhase - 0.25) / 0.35;
            const kick = Math.sin(t * Math.PI);
            armAngle = -1.55 - kick * 0.52;
            weaponAngle = -1.55 - kick * 0.65;
            thrustX = -4 * kick;
          } else {
            armAngle = -1.45;
            weaponAngle = -1.45;
          }
        } else {
          // Classic Sword / Spear 3-phase wind-up -> slash -> follow-through
          if (swingPhase < 0.25) {
            armAngle = -1.6;
            weaponAngle = -1.1;
          } else if (swingPhase < 0.65) {
            const t = (swingPhase - 0.25) / 0.4;
            armAngle = -1.6 + t * 2.75;
            weaponAngle = -1.1 + t * 2.55;
          } else {
            armAngle = 1.15;
            weaponAngle = 1.45;
          }
        }
      }

      // Metallic curved weapon swing blur arc for melee slashes!
      if (
        isAttack &&
        (wVisual === 'sword' || wVisual === 'spear' || wVisual === 'dagger') &&
        swingPhase >= 0.22 &&
        swingPhase <= 0.68
      ) {
        const arcAlpha = Math.sin(((swingPhase - 0.22) / 0.46) * Math.PI) * 0.72;
        ctx.save();
        ctx.globalAlpha = arcAlpha;
        ctx.strokeStyle = weaponItem?.color ?? '#fef08a';
        ctx.lineWidth = wVisual === 'dagger' ? 5 : 9;
        ctx.beginPath();
        ctx.arc(4, -22 + bodyY, wVisual === 'spear' ? 38 : wVisual === 'dagger' ? 22 : 30, -1.65, 0.75);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(4, -22 + bodyY, wVisual === 'spear' ? 40 : wVisual === 'dagger' ? 24 : 32, -1.5, 0.6);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(-3 + thrustX, -24 + bodyY + thrustY);
      ctx.rotate(armAngle);

      // Sleeve + Hand
      ctx.fillStyle = tunicColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-3.5, -1, 7, 7, 3);
      ctx.fill();
      ctx.stroke();

      // Front Hand + Equipped Glove Model (Work Gloves / Stormcaster Gloves!)
      ctx.fillStyle = gloveItem ? gloveItem.color : '#fed7aa';
      ctx.beginPath();
      ctx.arc(0, 8, gloveItem ? 4.4 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (player.equipment.gloves === 'stormcaster_gloves') {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 8, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Weapon in hand
      if (weaponItem) {
        ctx.save();
        ctx.translate(1, 8);
        ctx.rotate(weaponAngle - armAngle + 0.15);
        drawEquippedWeapon(ctx, weaponItem.id, weaponItem.color, wVisual);

        // Weapon-specific cast sparks (Staff orb / Gun muzzle flash / Knuckle shock!)
        if (isAttack) {
          if (wVisual === 'staff' && swingPhase > 0.15 && swingPhase < 0.85) {
            const pulse = 7 + Math.sin(time * 28) * 3;
            const orb = ctx.createRadialGradient(0, -26, 2, 0, -26, pulse + 8);
            orb.addColorStop(0, '#ffffff');
            orb.addColorStop(0.5, player.activeAttack?.skill.vfxColor ?? '#38bdf8');
            orb.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = orb;
            ctx.beginPath();
            ctx.arc(0, -26, pulse + 8, 0, Math.PI * 2);
            ctx.fill();
          } else if (wVisual === 'gun' && swingPhase >= 0.24 && swingPhase <= 0.48) {
            ctx.fillStyle = '#fef08a';
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, -18, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (wVisual === 'knuckle' && swingPhase >= 0.26 && swingPhase <= 0.58) {
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(0, -8, 10 + (swingPhase - 0.26) * 24, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  ctx.restore(); // undo facing scale

  // Classic MapleStory Player Nameplate
  drawNameplate(ctx, player.name, '#ffffff', 0, 8);

  ctx.restore();
}

function drawChibiHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  isBackView: boolean,
  isBlinking: boolean,
  isHit: boolean,
  hatId: string | null,
  hatColor: string | null,
  hairColor: string,
  time: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Back hair silhouette
  ctx.fillStyle = hairColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -1, 15.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!isBackView) {
    // Soft chibi face oval
    ctx.fillStyle = '#ffe1c4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(1.5, 1.5, 13.5, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy Maple cheeks
    ctx.fillStyle = 'rgba(244, 114, 182, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-3.5, 5.5, 2.8, 1.6, 0, 0, Math.PI * 2);
    ctx.ellipse(9.5, 5.5, 2.8, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive Anime Eyes
    if (isHit) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-1, 2);
      ctx.lineTo(-4, 4);
      ctx.moveTo(10, 0);
      ctx.lineTo(7, 2);
      ctx.lineTo(10, 4);
      ctx.stroke();
    } else if (isBlinking) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4.5, 2);
      ctx.lineTo(-0.5, 2);
      ctx.moveTo(6.5, 2);
      ctx.lineTo(10.5, 2);
      ctx.stroke();
    } else {
      for (const ex of [-2.2, 8.2]) {
        // Dark iris
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(ex, 1.5, 2.7, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Lower blue tint
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(ex, 3.1, 1.3, 0, Math.PI * 2);
        ctx.fill();
        // Crisp white anime highlight dot
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 0.9, -0.2, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cute small smile
    ctx.strokeStyle = '#9a5b42';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(3, 6.2, 2.2, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Spiky Maple front bangs
    ctx.fillStyle = hairColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-13, -3);
    ctx.quadraticCurveTo(-11, -15, 0, -16);
    ctx.quadraticCurveTo(13, -15, 14.5, -3);
    ctx.lineTo(10, -6.5);
    ctx.lineTo(6.5, -1.5);
    ctx.lineTo(2.5, -7);
    ctx.lineTo(-2, -2);
    ctx.lineTo(-6.5, -7.5);
    ctx.lineTo(-10, -2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hair specular sheen
    ctx.strokeStyle = 'rgba(255, 232, 200, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -8, 8.5, Math.PI * 1.15, Math.PI * 1.78);
    ctx.stroke();
  } else {
    // Back-view spiky hair
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Headgear
  if (hatId && hatColor) {
    if (hatId === 'wizard_hat') {
      // Pointed Ellinia Wizard Hat!
      ctx.fillStyle = hatColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -11, 20, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-13, -12);
      ctx.lineTo(-4, -34);
      ctx.lineTo(13, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-11, -15, 22, 3.5);
    } else if (hatId === 'ranger_hood') {
      // Classic Archer Green Feather Cap
      ctx.fillStyle = hatColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -10, 15.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Feather plume
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(-11, -21, 3.5, 9, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (hatId === 'mushroom_cap') {
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -11, 18.5, 11.5, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(-7, -16, 3.2, 0, Math.PI * 2);
      ctx.arc(6, -17, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (hatId === 'zakum_helmet') {
      // LEGENDARY ZAKUM HELMET (Golden Aztec Stone Helm + Horns + Glowing Gem!)
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -8, 16.5, Math.PI, 0);
      ctx.lineTo(17, -4);
      ctx.lineTo(-17, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Aztec Winged Side Horns
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-15, -10);
      ctx.lineTo(-24, -22);
      ctx.lineTo(-12, -16);
      ctx.closePath();
      ctx.moveTo(15, -10);
      ctx.lineTo(24, -22);
      ctx.lineTo(12, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center Blazing Emerald/Gold Gem
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(5, -15);
      ctx.lineTo(0, -10);
      ctx.lineTo(-5, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hatId === 'faust_crown') {
      // Faust's Dark Purple Crown with Ruby
      ctx.fillStyle = '#7e22ce';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-13, -12);
      ctx.lineTo(-11, -26);
      ctx.lineTo(-4, -18);
      ctx.lineTo(0, -28);
      ctx.lineTo(4, -18);
      ctx.lineTo(11, -26);
      ctx.lineTo(13, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -16, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (hatId === 'bronze_helm') {
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -7, 15.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Viking horns
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.quadraticCurveTo(-22, -20, -14, -24);
      ctx.lineTo(-10, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14, -10);
      ctx.quadraticCurveTo(22, -20, 14, -24);
      ctx.lineTo(10, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Warrior Headband + fluttering tail ribbons!
      const tailWave = Math.sin(time * 9) * 3;
      ctx.fillStyle = hatColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.quadraticCurveTo(-22, -7 + tailWave, -25, -3 + tailWave);
      ctx.lineTo(-22, -1 + tailWave);
      ctx.lineTo(-13, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.roundRect(-14.5, -11, 29, 5.5, 2.5);
      ctx.fill();
      ctx.stroke();
      // Metal forehead plate
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-3.5, -10.2, 7, 4);
    }
  }

  ctx.restore();
}

function drawEquippedWeapon(
  ctx: CanvasRenderingContext2D,
  weaponId: string,
  color: string,
  visual: 'sword' | 'spear' | 'bow' | 'crossbow' | 'staff' | 'dagger' | 'claw' | 'knuckle' | 'gun'
): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;

  if (visual === 'knuckle') {
    // Brawler Pirate Knuckle Gauntlet
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-6, -11, 13, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-4, -10, 9, 3);
    ctx.restore();
    return;
  }

  if (visual === 'gun') {
    // Gunslinger Pirate Pistol / Revolver
    ctx.rotate(1.35);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-2.5, 0, 5, 9);
    ctx.strokeRect(-2.5, 0, 5, 9);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-3.5, -18, 7, 19, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (visual === 'spear') {
    // Long polearm / spear
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-2, -32, 4, 46);
    ctx.strokeRect(-2, -32, 4, 46);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(7, -32);
    ctx.lineTo(0, -28);
    ctx.lineTo(-7, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (visual === 'bow') {
    // Curved Archer Bow + string
    ctx.rotate(0.4);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(2, -20);
    ctx.lineTo(2, 16);
    ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(2, -2, 18, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (visual === 'crossbow') {
    // Heavy Crossbow
    ctx.rotate(1.1);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-3, -18, 6, 22);
    ctx.strokeRect(-3, -18, 6, 22);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.quadraticCurveTo(0, -20, 14, -12);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (visual === 'staff') {
    // Magic Staff / Wand with glowing elemental orb!
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-2, -28, 4, 38);
    ctx.strokeRect(-2, -28, 4, 38);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -32, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(-2, -34, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (visual === 'dagger') {
    // Sleek Bandit Dagger
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(4.5, -12);
    ctx.lineTo(3.5, -2);
    ctx.lineTo(-3.5, -2);
    ctx.lineTo(-4.5, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-5, -3, 10, 3);
    ctx.fillRect(-2, 0, 4, 6);
    ctx.restore();
    return;
  }

  if (visual === 'claw') {
    // Assassin Wrist Claw
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-5, -8, 10, 10, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3, -8);
    ctx.lineTo(-5, -16);
    ctx.moveTo(0, -8);
    ctx.lineTo(0, -18);
    ctx.moveTo(3, -8);
    ctx.lineTo(5, -16);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Stumpy's Giant Timber Axe!
  if (weaponId === 'stumpy_axe') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-2.2, -32, 4.4, 40);
    ctx.strokeRect(-2.2, -32, 4.4, 40);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(2, -30);
    ctx.quadraticCurveTo(16, -34, 15, -16);
    ctx.quadraticCurveTo(8, -14, 2, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Default: Sword (with special Dragon Claymore & Crimson Balrog Blade styling!)
  const isMaple = weaponId === 'maple_sword';
  const isDragon = weaponId.startsWith('dragon_') || weaponId === 'balrog_crimson_blade';
  const isGreat = weaponId === 'steel_claymore' || isMaple || isDragon;
  const bladeLen = isDragon ? 40 : isGreat ? 34 : 27;
  const bladeW = isDragon ? 10 : isGreat ? 8 : 6;

  // Blade gradient
  const grad = ctx.createLinearGradient(-bladeW / 2, -bladeLen, bladeW / 2, 0);
  if (weaponId === 'balrog_crimson_blade') {
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.4, '#ef4444');
    grad.addColorStop(1, '#7f1d1d');
  } else if (isDragon) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#facc15');
    grad.addColorStop(1, '#b45309');
  } else if (isMaple) {
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.5, '#facc15');
    grad.addColorStop(1, '#d97706');
  } else if (weaponId === 'wooden_sword') {
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(1, '#92400e');
  } else {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, '#475569');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -bladeLen - 4);
  ctx.lineTo(bladeW / 2, -bladeLen + 4);
  ctx.lineTo(bladeW / 2, -3);
  ctx.lineTo(-bladeW / 2, -3);
  ctx.lineTo(-bladeW / 2, -bladeLen + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center ridge shine
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -bladeLen + 2);
  ctx.lineTo(0, -6);
  ctx.stroke();

  // Crossguard
  ctx.fillStyle = isMaple ? '#ef4444' : '#d97706';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.roundRect(-7, -4, 14, 4.2, 2);
  ctx.fill();
  ctx.stroke();

  // Hilt & pommel
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-2, 0, 4, 7);
  ctx.strokeRect(-2, 0, 4, 7);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 8, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawMapleMob(ctx: CanvasRenderingContext2D, mob: Mob, time: number): void {
  const x = mob.body.x;
  const y = mob.body.y;
  const w = mob.data.width;
  const h = mob.data.height;
  const isDying = !mob.isAlive;
  const deathRatio = isDying ? Math.max(0, mob.deathAnimTimer / 0.45) : 1;
  const isHurt = mob.isFlashing || mob.state === 'HIT' || mob.flinchTimer > 0 || isDying;
  const flinchJitterX = mob.flinchTimer > 0 && mob.state !== 'HIT' ? Math.sin(time * 65) * 3 : 0;

  // Squash & Stretch
  const hopBounce = mob.body.grounded ? Math.abs(Math.sin(mob.animTime * 6.5)) : 0;
  let scaleX = mob.body.grounded ? 1 + (0.5 - hopBounce) * 0.08 : 0.92;
  let scaleY = mob.body.grounded ? 1 - (0.5 - hopBounce) * 0.08 : 1.09;

  if (mob.state === 'SLAM' && mob.slamTelegraph > 0) {
    // Deep boss pre-jump squat!
    scaleX = 1.22;
    scaleY = 0.78;
  }
  if (isDying) {
    scaleX = 1 + (1 - deathRatio) * 0.25;
    scaleY = deathRatio;
  }

  ctx.save();
  ctx.translate(x + flinchJitterX, y);
  ctx.globalAlpha = isDying ? deathRatio : 1;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Boss slam crimson warning ring on ground
  if (mob.isAlive && mob.state === 'SLAM' && mob.slamTelegraph > 0 && mob.data.slamRadius) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 28);
    ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + pulse * 0.24})`;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, mob.data.slamRadius, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(20, 24, 38, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 1, w * 0.46, mob.data.isBoss ? 10 : 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(scaleX * mob.body.facing, scaleY);
  ctx.strokeStyle = INK;
  ctx.lineWidth = mob.data.isBoss ? 3 : 2.1;

  const customSprite = assets.getMobSprite(mob.data.id);
  if (customSprite) {
    const aspect = customSprite.width / Math.max(1, customSprite.height);
    const drawH = h * (mob.data.isBoss ? 1.24 : 1.28);
    const drawW = drawH * aspect;
    if (mob.isFlashing) {
      ctx.filter = 'brightness(2.2) contrast(1.1)';
    }
    ctx.drawImage(customSprite.canvas, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.filter = 'none';
  } else if (
    mob.data.id === 'green_slime' ||
    mob.data.id === 'king_slime' ||
    mob.data.id === 'bubbling'
  ) {
    const isKing = mob.data.id === 'king_slime';
    const isBubble = mob.data.id === 'bubbling';
    // Classic Translucent Bouncy Slime / Bubbling / King Slime Boss!
    const grad = ctx.createRadialGradient(-4, -h * 0.72, 3, 0, -h * 0.45, w * 0.6);
    if (mob.isFlashing) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#dcfce7');
    } else if (isBubble) {
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(0.45, '#38bdf8');
      grad.addColorStop(1, '#0369a1');
    } else {
      grad.addColorStop(0, '#bbf7d0');
      grad.addColorStop(0.45, '#4ade80');
      grad.addColorStop(1, '#15803d');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, -2);
    ctx.bezierCurveTo(-w * 0.54, -h * 0.95, w * 0.54, -h * 0.95, w * 0.5, -2);
    ctx.quadraticCurveTo(0, 3, -w * 0.5, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isKing) {
      // Golden King Slime Crown!
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-22, -h * 0.85);
      ctx.lineTo(-16, -h * 1.12);
      ctx.lineTo(-4, -h * 0.96);
      ctx.lineTo(0, -h * 1.16);
      ctx.lineTo(4, -h * 0.96);
      ctx.lineTo(16, -h * 1.12);
      ctx.lineTo(22, -h * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const curlX = Math.sin(time * 8 + mob.animTime) * 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.84);
      ctx.quadraticCurveTo(curlX + 4, -h * 1.15, curlX, -h * 1.08);
      ctx.stroke();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(curlX, -h * 1.12, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-w * 0.2, -h * 0.62, isKing ? 10 : 4.5, isKing ? 6 : 2.5, -0.45, 0, Math.PI * 2);
    ctx.fill();

    drawMobEyes(ctx, isKing ? 10 : 5, -h * 0.42, isHurt, false, isKing);
  } else if (
    mob.data.id === 'evil_eye' ||
    mob.data.id === 'curse_eye' ||
    mob.data.id === 'cold_eye'
  ) {
    // Classic MapleStory Evil Eye / Curse Eye / Cold Eye
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.55, w * 0.46, h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Curly tail
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, -h * 0.45);
    ctx.quadraticCurveTo(-w * 0.68, -h * 0.85, -w * 0.46, -h * 0.92);
    ctx.stroke();
    // Giant central yellow-red eyeball
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(w * 0.14, -h * 0.56, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isHurt ? '#ef4444' : '#0f172a';
    ctx.beginPath();
    ctx.arc(w * 0.18, -h * 0.56, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (mob.data.id === 'jr_balrog' || mob.data.id === 'crimson_balrog') {
    const isCrimson = mob.data.id === 'crimson_balrog';
    // Iconic Winged Demon Boss: Jr. Balrog & Crimson Balrog!
    const wingFlap = Math.sin(time * 9) * 10;
    // Bat wings
    ctx.fillStyle = isCrimson ? '#450a0a' : '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(-16, -h * 0.55);
    ctx.lineTo(-w * 0.72, -h * 0.95 + wingFlap);
    ctx.lineTo(-w * 0.58, -h * 0.35);
    ctx.closePath();
    ctx.moveTo(16, -h * 0.55);
    ctx.lineTo(w * 0.72, -h * 0.95 + wingFlap);
    ctx.lineTo(w * 0.58, -h * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Muscular crimson torso
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(-w * 0.36, -h * 0.82, w * 0.72, h * 0.8, 16);
    ctx.fill();
    ctx.stroke();

    // Curved obsidian demon horns
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-22, -h * 0.78);
    ctx.quadraticCurveTo(-44, -h * 1.15, -18, -h * 1.1);
    ctx.lineTo(-10, -h * 0.8);
    ctx.closePath();
    ctx.moveTo(22, -h * 0.78);
    ctx.quadraticCurveTo(44, -h * 1.15, 18, -h * 1.1);
    ctx.lineTo(10, -h * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing yellow demon eyes
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-8, -h * 0.62, 5, 0, Math.PI * 2);
    ctx.arc(14, -h * 0.62, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-7, -h * 0.62, 2.2, 0, Math.PI * 2);
    ctx.arc(15, -h * 0.62, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (
    mob.data.id === 'snail' ||
    mob.data.id === 'blue_snail' ||
    mob.data.id === 'red_snail' ||
    mob.data.id === 'mano'
  ) {
    const isMano = mob.data.id === 'mano';
    // Soft yellow-cream snail body
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#fef08a';
    ctx.beginPath();
    ctx.roundRect(-w * 0.46, -h * 0.42, w * 0.96, h * 0.42, 7);
    ctx.fill();
    ctx.stroke();

    // Cute eyestalks
    ctx.beginPath();
    ctx.moveTo(w * 0.28, -h * 0.36);
    ctx.lineTo(w * 0.36, -h * 0.68);
    ctx.moveTo(w * 0.4, -h * 0.34);
    ctx.lineTo(w * 0.48, -h * 0.64);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(w * 0.36, -h * 0.7, isMano ? 3.2 : 2.1, 0, Math.PI * 2);
    ctx.arc(w * 0.48, -h * 0.66, isMano ? 3.2 : 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Glossy spiral shell (Blue / Red / Mano Rainbow Boss!)
    const shellGrad = ctx.createRadialGradient(-6, -h * 0.8, 2, -4, -h * 0.6, h * 0.55);
    shellGrad.addColorStop(0, mob.isFlashing ? '#ffffff' : isMano ? '#fde047' : mob.data.color);
    shellGrad.addColorStop(0.55, mob.isFlashing ? '#ffffff' : mob.data.color);
    shellGrad.addColorStop(1, mob.data.outlineColor);
    ctx.fillStyle = shellGrad;
    ctx.beginPath();
    ctx.arc(-4, -h * 0.62, h * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = mob.data.outlineColor;
    ctx.lineWidth = isMano ? 2.8 : 1.8;
    ctx.beginPath();
    ctx.arc(-4, -h * 0.62, h * 0.28, 0.3, Math.PI * 1.75);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(-8, -h * 0.82, isMano ? 5 : 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (mob.data.id === 'octopus') {
    // Classic Purple Kerning City Octopus!
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#a855f7';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.6, w * 0.46, h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Wiggling tentacles
    for (let i = -2; i <= 2; i++) {
      const tx = i * 7;
      const wave = Math.sin(time * 9 + i) * 3;
      ctx.beginPath();
      ctx.roundRect(tx - 3, -h * 0.28 + wave * 0.4, 6, h * 0.28, 3);
      ctx.fill();
      ctx.stroke();
    }
    drawMobEyes(ctx, 5, -h * 0.56, isHurt, false, false);
  } else if (mob.data.id === 'pig' || mob.data.id === 'ribbon_pig') {
    const hasRibbon = mob.data.id === 'ribbon_pig';
    // Cute Classic MapleStory Pig / Ribbon Pig!
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#f9a8d4';
    ctx.beginPath();
    ctx.roundRect(-w * 0.46, -h * 0.76, w * 0.92, h * 0.64, 14);
    ctx.fill();
    ctx.stroke();
    // Little pink legs
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(-w * 0.32, -h * 0.16, 7, h * 0.16);
    ctx.strokeRect(-w * 0.32, -h * 0.16, 7, h * 0.16);
    ctx.fillRect(w * 0.18, -h * 0.16, 7, h * 0.16);
    ctx.strokeRect(w * 0.18, -h * 0.16, 7, h * 0.16);
    // Snout
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.ellipse(w * 0.44, -h * 0.42, 7, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Red Ribbon for Ribbon Pig
    if (hasRibbon) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.78);
      ctx.lineTo(-10, -h * 1.02);
      ctx.lineTo(-2, -h * 0.96);
      ctx.lineTo(0, -h * 0.78);
      ctx.lineTo(10, -h * 1.02);
      ctx.lineTo(2, -h * 0.96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    drawMobEyes(ctx, w * 0.16, -h * 0.54, isHurt, false, false);
  } else if (
    mob.data.id === 'wild_boar' ||
    mob.data.id === 'fire_boar' ||
    mob.data.id === 'iron_hog'
  ) {
    const isFire = mob.data.id === 'fire_boar';
    const isIron = mob.data.id === 'iron_hog';
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.roundRect(-w * 0.48, -h * 0.78, w * 0.94, h * 0.65, 12);
    ctx.fill();
    ctx.stroke();
    if (isIron) {
      // Steel armor plates + back spikes
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.roundRect(-w * 0.42, -h * 0.84, w * 0.74, h * 0.34, 8);
      ctx.fill();
      ctx.stroke();
    } else if (isFire) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-16, -h * 0.78);
      ctx.lineTo(-8, -h * 1.06);
      ctx.lineTo(0, -h * 0.82);
      ctx.lineTo(8, -h * 1.08);
      ctx.lineTo(14, -h * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Tusks
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(w * 0.36, -h * 0.32);
    ctx.lineTo(w * 0.54, -h * 0.48);
    ctx.lineTo(w * 0.42, -h * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawMobEyes(ctx, w * 0.18, -h * 0.54, isHurt, true, false);
  } else if (
    mob.data.id === 'lorang' ||
    mob.data.id === 'clang' ||
    mob.data.id === 'king_clang'
  ) {
    const isBoss = mob.data.id === 'king_clang';
    // Classic Florina Beach Crab with giant claws!
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.42, w * 0.44, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Raised snapping pincers
    ctx.beginPath();
    ctx.arc(-w * 0.42, -h * 0.76, isBoss ? 15 : 8, 0.3, Math.PI * 1.85);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.42, -h * 0.76, isBoss ? 15 : 8, 0.3, Math.PI * 1.85);
    ctx.fill();
    ctx.stroke();
    drawMobEyes(ctx, 4, -h * 0.48, isHurt, isBoss, isBoss);
  } else if (mob.data.id === 'tortie') {
    // Classic Florina Beach Turtle!
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#0d9488';
    ctx.beginPath();
    ctx.ellipse(-2, -h * 0.46, w * 0.44, h * 0.38, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(w * 0.42, -h * 0.36, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawMobEyes(ctx, w * 0.42, -h * 0.38, isHurt, false, false);
  } else if (mob.data.id === 'ligator' || mob.data.id === 'croco' || mob.data.id === 'dyle') {
    const isBoss = mob.data.id === 'dyle';
    // Classic Swamp Alligator / Croco / Dyle Boss!
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.66, w, h * 0.58, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bef264';
    ctx.fillRect(-w * 0.38, -h * 0.24, w * 0.76, h * 0.16);
    if (isBoss) {
      // Dyle's Golden Swamp Crown & Jagged Spines
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-18, -h * 0.68);
      ctx.lineTo(-10, -h * 0.96);
      ctx.lineTo(0, -h * 0.78);
      ctx.lineTo(10, -h * 0.96);
      ctx.lineTo(18, -h * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    drawMobEyes(ctx, w * 0.22, -h * 0.54, isHurt, true, isBoss);
  } else if (mob.data.id === 'lupin' || mob.data.id === 'zombie_lupin' || mob.data.id === 'faust') {
    const isBoss = mob.data.id === 'faust';
    const isZombie = mob.data.id === 'zombie_lupin';
    // Classic Ellinia Monkey / Zombie Lupin / Faust Boss!
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.44, w * 0.38, h * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Monkey head & face
    ctx.beginPath();
    ctx.arc(0, -h * 0.78, w * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isZombie ? '#d9f99d' : '#fde68a';
    ctx.beginPath();
    ctx.ellipse(4, -h * 0.74, w * 0.22, h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Curled monkey tail
    ctx.strokeStyle = mob.data.outlineColor;
    ctx.lineWidth = isBoss ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, -h * 0.26);
    ctx.quadraticCurveTo(-w * 0.66, -h * 0.68, -w * 0.44, -h * 0.8);
    ctx.stroke();
    ctx.strokeStyle = INK;
    if (isBoss) {
      // Faust's Dark Crown
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.moveTo(-20, -h * 1.02);
      ctx.lineTo(-12, -h * 1.24);
      ctx.lineTo(0, -h * 1.08);
      ctx.lineTo(12, -h * 1.24);
      ctx.lineTo(20, -h * 1.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    drawMobEyes(ctx, 5, -h * 0.78, isHurt, isBoss || isZombie, isBoss);
  } else if (mob.data.id === 'jr_wraith' || mob.data.id === 'malady') {
    const isWitch = mob.data.id === 'malady';
    const hover = Math.sin(time * 7 + mob.animTime) * 4;
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.56 + hover, w * 0.42, h * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (isWitch) {
      // Pointed Witch Hat
      ctx.fillStyle = '#3b0764';
      ctx.beginPath();
      ctx.moveTo(-w * 0.48, -h * 0.82 + hover);
      ctx.lineTo(0, -h * 1.28 + hover);
      ctx.lineTo(w * 0.48, -h * 0.82 + hover);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    drawMobEyes(ctx, 4, -h * 0.6 + hover, isHurt, true, false);
  } else if (mob.data.id === 'zakum') {
    // ICONIC 8-ARMED RAID BOSS: ZAKUM!
    const armWave = Math.sin(time * 4.5);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const ay = -h * (0.28 + i * 0.18);
        const reach = w * (0.58 + (i % 2) * 0.14);
        const swing = Math.sin(time * 5 + i * 1.4 + side) * 10;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(side * w * 0.25, ay);
        ctx.quadraticCurveTo(side * reach * 0.7, ay - 14 + swing, side * reach, ay - 6 + swing * 1.3);
        ctx.stroke();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(side * reach, ay - 6 + swing * 1.3, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    const zg = ctx.createLinearGradient(-w * 0.36, -h, w * 0.36, 0);
    zg.addColorStop(0, mob.isFlashing ? '#ffffff' : '#f59e0b');
    zg.addColorStop(0.5, mob.isFlashing ? '#ffffff' : '#b45309');
    zg.addColorStop(1, '#451a03');
    ctx.fillStyle = zg;
    ctx.beginPath();
    ctx.roundRect(-w * 0.36, -h * 0.94, w * 0.72, h * 0.92, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-18, -h * 0.62 + armWave * 1.5, 9, 0, Math.PI * 2);
    ctx.arc(18, -h * 0.62 + armWave * 1.5, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-18, -h * 0.62, 4, 0, Math.PI * 2);
    ctx.arc(18, -h * 0.62, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.roundRect(-24, -h * 0.36, 48, 16, 6);
    ctx.fill();
    ctx.stroke();
  } else if (mob.data.id === 'zakum_arm') {
    const sw = Math.sin(time * 6) * 6;
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#b45309';
    ctx.beginPath();
    ctx.roundRect(-w * 0.34, -h * 0.92 + sw, w * 0.68, h * 0.86, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -h * 0.52 + sw, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mob.data.id === 'star_pixie' || mob.data.id === 'lunar_pixie') {
    const hover = Math.sin(time * 6 + mob.animTime) * 5;
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.arc(0, -h * 0.56 + hover, w * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(0, -h * 1.04 + hover, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawMobEyes(ctx, 4, -h * 0.56 + hover, isHurt, false, false);
  } else if (mob.data.id === 'jr_yeti' || mob.data.id === 'yeti') {
    const isBig = mob.data.id === 'yeti';
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.roundRect(-w * 0.46, -h * 0.92, w * 0.92, h * 0.88, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, -h * 0.88);
    ctx.lineTo(-w * 0.38, -h * 1.14);
    ctx.lineTo(-w * 0.12, -h * 0.9);
    ctx.closePath();
    ctx.moveTo(w * 0.28, -h * 0.88);
    ctx.lineTo(w * 0.38, -h * 1.14);
    ctx.lineTo(w * 0.12, -h * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawMobEyes(ctx, 6, -h * 0.64, isHurt, isBig, isBig);
  } else if (mob.data.id === 'white_fang' || mob.data.id === 'cerebes') {
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.roundRect(-w * 0.48, -h * 0.72, w * 0.94, h * 0.56, 10);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.32, -h * 0.76, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawMobEyes(ctx, w * 0.36, -h * 0.78, isHurt, true, false);
  } else if (mob.data.id === 'coolie_zombie') {
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#84cc16';
    ctx.beginPath();
    ctx.roundRect(-w * 0.34, -h * 0.72, w * 0.68, h * 0.68, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -h * 0.7);
    ctx.lineTo(0, -h * 1.12);
    ctx.lineTo(w * 0.52, -h * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawMobEyes(ctx, 5, -h * 0.52, isHurt, true, false);
  } else if (mob.data.id === 'skeleton_soldier') {
    // Classic Perion Skeleton Soldier!
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(-w * 0.24, -h * 0.64, w * 0.48, h * 0.58, 6);
    ctx.fill();
    ctx.stroke();
    // Skull
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, w * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Iron helmet
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(0, -h * 0.86, w * 0.32, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawMobEyes(ctx, 4, -h * 0.8, isHurt, true, false);
  } else if (mob.data.id === 'drake' || mob.data.id === 'wild_kargo') {
    const isKargo = mob.data.id === 'wild_kargo';
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.roundRect(-w * 0.48, -h * 0.72, w * 0.94, h * 0.58, 12);
    ctx.fill();
    ctx.stroke();
    // Head + horns
    ctx.beginPath();
    ctx.arc(w * 0.3, -h * 0.78, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isKargo ? '#ef4444' : '#facc15';
    ctx.beginPath();
    ctx.moveTo(w * 0.18, -h * 0.94);
    ctx.lineTo(w * 0.1, -h * 1.18);
    ctx.lineTo(w * 0.3, -h * 0.98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawMobEyes(ctx, w * 0.34, -h * 0.78, isHurt, true, false);
  } else if (mob.data.id === 'tauromacis' || mob.data.id === 'taurospear') {
    const hasSpear = mob.data.id === 'taurospear';
    // Muscular Sleepywood Sanctuary Minotaur!
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.beginPath();
    ctx.roundRect(-w * 0.42, -h * 0.82, w * 0.84, h * 0.78, 14);
    ctx.fill();
    ctx.stroke();
    // Curved bull horns
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, -h * 0.78);
    ctx.quadraticCurveTo(-w * 0.58, -h * 1.1, -w * 0.24, -h * 1.08);
    ctx.lineTo(-w * 0.14, -h * 0.8);
    ctx.closePath();
    ctx.moveTo(w * 0.28, -h * 0.78);
    ctx.quadraticCurveTo(w * 0.58, -h * 1.1, w * 0.24, -h * 1.08);
    ctx.lineTo(w * 0.14, -h * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (hasSpear) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.32, -10);
      ctx.lineTo(w * 0.58, -h * 1.1);
      ctx.stroke();
      ctx.strokeStyle = INK;
    }
    drawMobEyes(ctx, 8, -h * 0.62, isHurt, true, false);
  } else if (
    mob.data.id === 'orange_mushroom' ||
    mob.data.id === 'green_mushroom' ||
    mob.data.id === 'horny_mushroom' ||
    mob.data.id === 'zombie_mushroom' ||
    mob.data.id === 'mushmom' ||
    mob.data.id === 'zombie_mushmom'
  ) {
    const isBoss = Boolean(mob.data.isBoss);
    const isHorny = mob.data.id === 'horny_mushroom';
    const isGreen = mob.data.id === 'green_mushroom';
    const isZombie = mob.data.id === 'zombie_mushroom' || mob.data.id === 'zombie_mushmom';

    // Chubby cream stem
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : isZombie ? '#d9f99d' : '#fef3c7';
    ctx.beginPath();
    ctx.roundRect(-w * 0.34, -h * 0.5, w * 0.68, h * 0.5, [6, 6, 12, 12]);
    ctx.fill();
    ctx.stroke();

    // Soft underside shadow beneath cap
    ctx.fillStyle = 'rgba(180, 83, 9, 0.16)';
    ctx.fillRect(-w * 0.31, -h * 0.5, w * 0.62, h * 0.11);

    // Umbrella Mushroom Cap with Cel-Shading
    const capGrad = ctx.createRadialGradient(-w * 0.12, -h * 0.84, 4, 0, -h * 0.62, w * 0.6);
    if (mob.isFlashing) {
      capGrad.addColorStop(0, '#ffffff');
      capGrad.addColorStop(1, '#fed7aa');
    } else if (isHorny) {
      capGrad.addColorStop(0, '#a8a29e');
      capGrad.addColorStop(0.55, '#57534e');
      capGrad.addColorStop(1, '#292524');
    } else if (isGreen) {
      capGrad.addColorStop(0, '#86efac');
      capGrad.addColorStop(0.5, '#22c55e');
      capGrad.addColorStop(1, '#15803d');
    } else if (isZombie) {
      capGrad.addColorStop(0, '#bef264');
      capGrad.addColorStop(0.5, '#65a30d');
      capGrad.addColorStop(1, '#365314');
    } else {
      capGrad.addColorStop(0, '#fdba74');
      capGrad.addColorStop(0.5, '#f97316');
      capGrad.addColorStop(1, '#c2410c');
    }
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.5, w * 0.54, h * 0.48, 0, Math.PI, 0);
    ctx.quadraticCurveTo(0, -h * 0.43, -w * 0.54, -h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Iconic Mushroom Cap Spots / Horns
    if (isHorny) {
      ctx.fillStyle = '#44403c';
      for (const hx of [-w * 0.22, 0, w * 0.22]) {
        ctx.beginPath();
        ctx.moveTo(hx - 4, -h * 0.82);
        ctx.lineTo(hx, -h * 1.05);
        ctx.lineTo(hx + 4, -h * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#ffedd5';
      ctx.beginPath();
      ctx.ellipse(-w * 0.22, -h * 0.72, w * 0.1, h * 0.08, -0.3, 0, Math.PI * 2);
      ctx.ellipse(w * 0.19, -h * 0.74, w * 0.11, h * 0.08, 0.25, 0, Math.PI * 2);
      ctx.ellipse(0, -h * 0.88, w * 0.08, h * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mushmom's Golden Boss Crown
    if (isBoss) {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-20, -h * 0.94);
      ctx.lineTo(-14, -h * 1.15);
      ctx.lineTo(-4, -h * 1.02);
      ctx.lineTo(0, -h * 1.19);
      ctx.lineTo(4, -h * 1.02);
      ctx.lineTo(14, -h * 1.15);
      ctx.lineTo(20, -h * 0.94);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crown ruby
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -h * 1.01, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rosy cheeks + Eyes on stem
    ctx.fillStyle = 'rgba(244, 114, 182, 0.4)';
    ctx.beginPath();
    ctx.ellipse(-w * 0.12, -h * 0.22, isBoss ? 6 : 3, isBoss ? 3.5 : 1.8, 0, 0, Math.PI * 2);
    ctx.ellipse(w * 0.22, -h * 0.22, isBoss ? 6 : 3, isBoss ? 3.5 : 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMobEyes(ctx, w * 0.06, -h * 0.3, isHurt, isHorny, isBoss);
  } else {
    // Classic Tree Stump / Dark Stump / Axe Stump / Stumpy Boss!
    const isStumpy = mob.data.id === 'stumpy';
    const hasAxe = mob.data.id === 'axe_stump' || isStumpy;
    const grad = ctx.createLinearGradient(-w * 0.45, 0, w * 0.45, 0);
    grad.addColorStop(0, mob.isFlashing ? '#ffffff' : mob.data.color);
    grad.addColorStop(0.6, mob.isFlashing ? '#ffffff' : mob.data.color);
    grad.addColorStop(1, mob.data.outlineColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, 0);
    ctx.lineTo(-w * 0.38, -h * 0.88);
    ctx.lineTo(w * 0.38, -h * 0.88);
    ctx.lineTo(w * 0.48, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Top wood cut ring
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.88, w * 0.38, isStumpy ? 10 : 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (hasAxe) {
      // Embedded Steel Axe on top!
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-16, -h * 1.14, 5, h * 0.28);
      ctx.strokeRect(-16, -h * 1.14, 5, h * 0.28);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-11, -h * 1.06);
      ctx.lineTo(6, -h * 1.16);
      ctx.lineTo(8, -h * 0.92);
      ctx.lineTo(-11, -h * 0.96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (isStumpy) {
      // Stumpy Boss Crown
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-18, -h * 0.94);
      ctx.lineTo(-10, -h * 1.2);
      ctx.lineTo(0, -h * 1.04);
      ctx.lineTo(10, -h * 1.2);
      ctx.lineTo(18, -h * 0.94);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Bouncing leafy twig on top
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(12, -h * 1.0, isStumpy ? 14 : 10, isStumpy ? 7 : 5.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawMobEyes(ctx, 4, -h * 0.48, isHurt, true, isStumpy);
  }

  ctx.restore(); // undo squash/facing

  // Status Effect Overlays (Freeze / Stun / Poison)
  if (mob.isAlive) {
    if (mob.isFrozen) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.48)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-w * 0.56, -h * 1.06, w * 1.12, h * 1.06, 8);
      ctx.fill();
      ctx.stroke();
    }
    if (mob.isStunned) {
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const a = time * 6 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 16;
        const sy = -h - 10 + Math.sin(a) * 4;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    if (mob.isPoisoned) {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.72)';
      for (let i = 0; i < 3; i++) {
        const py = -h * 0.3 - ((time * 28 + i * 14) % 34);
        const px = Math.sin(time * 4 + i * 2) * 12;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Mob HP bar (only when alive and damaged/aggro, non-boss)
  if (mob.isAlive && !mob.data.isBoss && (mob.hp < mob.data.maxHp || mob.state === 'AGGRO')) {
    const barW = 46;
    const barH = 6;
    const ratio = mob.hp / mob.data.maxHp;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-barW / 2 - 1.5, -h - 20, barW + 3, barH + 3, 3);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-barW / 2, -h - 18.5, barW * ratio, barH);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-barW / 2, -h - 18.5, barW * ratio, 2);
  }

  // Nameplate
  if (mob.isAlive) {
    const tag = mob.data.isBoss
      ? `★ BOSS Lv.${mob.data.level} ${mob.data.name}`
      : `Lv.${mob.data.level} ${mob.data.name}`;
    drawNameplate(ctx, tag, mob.data.isBoss ? '#fde047' : '#f8fafc', 0, 8);
  }

  ctx.restore();
}

function drawMobEyes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  isHurt: boolean,
  isFierce: boolean,
  isBoss: boolean
): void {
  const spread = isBoss ? 12 : 5.5;
  const r = isBoss ? 4.5 : 2.5;
  if (isHurt) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = isBoss ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(cx - spread - 3, cy - 3);
    ctx.lineTo(cx - spread + 2, cy);
    ctx.lineTo(cx - spread - 3, cy + 3);
    ctx.moveTo(cx + spread + 3, cy - 3);
    ctx.lineTo(cx + spread - 2, cy);
    ctx.lineTo(cx + spread + 3, cy + 3);
    ctx.stroke();
    return;
  }

  for (const ex of [cx - spread, cx + spread]) {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(ex, cy, r, r * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - r * 0.35, cy - r * 0.4, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isFierce) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - spread - 4, cy - 5);
    ctx.lineTo(cx - spread + 3, cy - 2);
    ctx.moveTo(cx + spread + 4, cy - 5);
    ctx.lineTo(cx + spread - 3, cy - 2);
    ctx.stroke();
  }
}

export function drawMapleNpc(
  ctx: CanvasRenderingContext2D,
  npc: NpcData,
  player: Player,
  quests: QuestSystem,
  time: number
): void {
  const bob = Math.sin(time * 2.8 + npc.x * 0.01) * 1.3;
  const isNear = Math.hypot(player.body.x - npc.x, player.body.y - npc.y) <= 78;
  const isBlinking = Math.sin(time * 0.8 + npc.x) > 0.975;

  ctx.save();
  ctx.translate(npc.x, npc.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Shadow
  ctx.fillStyle = 'rgba(20, 24, 38, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boots
  ctx.fillStyle = '#5c3a21';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.roundRect(-10, -6, 8, 6, 3);
  ctx.roundRect(2, -6, 8, 6, 3);
  ctx.fill();
  ctx.stroke();

  // Tunic / Robe
  ctx.fillStyle = npc.color;
  ctx.beginPath();
  ctx.roundRect(-13, -32 + bob, 26, 27, 7);
  ctx.fill();
  ctx.stroke();

  // Apron for Shopkeeper or Gold Sash for Elder
  if (npc.role === 'shop') {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-8, -26 + bob, 16, 18);
    ctx.strokeRect(-8, -26 + bob, 16, 18);
  } else {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-12, -16 + bob, 24, 4);
  }

  // Head
  ctx.fillStyle = '#ffe1c4';
  ctx.beginPath();
  ctx.ellipse(0, -45 + bob, 13.5, 12.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Elder white mustache/beard for Chief Stan
  if (npc.role === 'quest') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(0, -35 + bob, 9, 5, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  }

  // Eyes
  if (isBlinking) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6, -45 + bob);
    ctx.lineTo(-2, -45 + bob);
    ctx.moveTo(2, -45 + bob);
    ctx.lineTo(6, -45 + bob);
    ctx.stroke();
  } else {
    for (const ex of [-4.5, 4.5]) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(ex, -45 + bob, 2.3, 3.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 0.8, -46.2 + bob, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hat
  ctx.fillStyle = npc.hatColor;
  ctx.beginPath();
  ctx.ellipse(0, -54 + bob, 16, 9, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Overhead Quest Lightbulb / Book / Shop Sign
  const marker = npc.role === 'quest' ? quests.getNpcQuestMarker(npc.id, player) : null;
  const bounce = Math.sin(time * 5.5) * 3;
  if (marker === 'ready' || marker === 'available') {
    ctx.fillStyle = marker === 'ready' ? '#22c55e' : '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -79 + bounce, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.font = '900 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(marker === 'ready' ? '?' : '!', 0, -73 + bounce);
  } else if (npc.role === 'shop') {
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-24, -88 + bounce * 0.5, 48, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOP', 0, -76 + bounce * 0.5);
  }

  // Interact prompt
  if (isNear) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(-44, -112, 88, 19, 9);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('[E / ↑] Talk', 0, -99.5);
  }

  // Classic yellow Maple NPC Nameplate + Title
  drawNameplate(ctx, npc.name, '#fde047', 0, 8);
  drawNameplate(ctx, `<${npc.title}>`, '#bae6fd', 0, 24);

  ctx.restore();
}

export function drawNameplate(
  ctx: CanvasRenderingContext2D,
  text: string,
  color: string,
  x: number,
  y: number
): void {
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x - tw / 2 - 5, y, tw + 10, 15, 3);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 11.2);
}

export function drawMaplePet(ctx: CanvasRenderingContext2D, pet: Pet, time: number): void {
  if (!pet.enabled) return;

  const info = PET_CATALOG[pet.petType];
  const hop = Math.abs(Math.sin(pet.animTime * 7.5)) * 4;
  const isBlinking = Math.sin(time * 1.1 + 2.3) > 0.975;

  ctx.save();
  ctx.translate(pet.x, pet.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft shadow
  ctx.fillStyle = 'rgba(20, 24, 38, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, -hop);
  ctx.scale(pet.facing, 1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;

  if (pet.petType === 'kitty') {
    // Wagging cat tail
    const tailWave = Math.sin(time * 9) * 3;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-9, -8);
    ctx.quadraticCurveTo(-17, -14 + tailWave, -15, -21 + tailWave);
    ctx.stroke();
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Plump cat body + ears
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.ellipse(0, -11, 11.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pointy cat ears
    ctx.beginPath();
    ctx.moveTo(-8, -18);
    ctx.lineTo(-10, -26);
    ctx.lineTo(-2, -21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -21);
    ctx.lineTo(10, -26);
    ctx.lineTo(8, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cream belly & red collar bell
    ctx.fillStyle = info.accent;
    ctx.beginPath();
    ctx.ellipse(2, -7, 6.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(4, -10, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (pet.petType === 'yeti') {
    // Fluffy Junior Yeti
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.roundRect(-12, -24, 24, 22, 10);
    ctx.fill();
    ctx.stroke();

    // Cute blue horns
    ctx.fillStyle = info.accent;
    ctx.beginPath();
    ctx.moveTo(-8, -22);
    ctx.lineTo(-11, -29);
    ctx.lineTo(-4, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -22);
    ctx.lineTo(11, -29);
    ctx.lineTo(4, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pet.petType === 'husky') {
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.roundRect(-12, -22, 24, 20, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = info.accent;
    ctx.beginPath();
    ctx.ellipse(3, -10, 7, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.moveTo(-8, -20);
    ctx.lineTo(-10, -29);
    ctx.lineTo(-2, -22);
    ctx.closePath();
    ctx.moveTo(8, -20);
    ctx.lineTo(10, -29);
    ctx.lineTo(2, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pet.petType === 'balrog') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-20, -24);
    ctx.lineTo(-12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.roundRect(-11, -22, 22, 20, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-7, -21);
    ctx.lineTo(-11, -29);
    ctx.lineTo(-3, -22);
    ctx.closePath();
    ctx.moveTo(7, -21);
    ctx.lineTo(11, -29);
    ctx.lineTo(3, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pet.petType === 'pinkbean') {
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.ellipse(0, -12, 13, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = info.accent;
    ctx.beginPath();
    ctx.ellipse(2, -7, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(-6, -22, 3, 0, Math.PI * 2);
    ctx.arc(6, -22, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Ribbon Slime
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.ellipse(0, -10, 12, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute red ribbon on top
    ctx.fillStyle = info.accent;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(-7, -24);
    ctx.lineTo(-6, -17);
    ctx.closePath();
    ctx.moveTo(0, -19);
    ctx.lineTo(7, -24);
    ctx.lineTo(6, -17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Cute pet eyes
  if (isBlinking) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(3, -14);
    ctx.moveTo(5.5, -14);
    ctx.lineTo(8.5, -14);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(1.5, -14, 1.8, 0, Math.PI * 2);
    ctx.arc(7, -14, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1, -14.7, 0.7, 0, Math.PI * 2);
    ctx.arc(6.5, -14.7, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Speech bubble when pet auto-loots or feeds a potion!
  if (pet.speechTimer > 0 && pet.speechText) {
    ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
    const bw = ctx.measureText(pet.speechText).width + 12;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -46 - hop, bw, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(pet.speechText, 0, -35 - hop);
  }

  // Classic Maple green pet nameplate
  drawNameplate(ctx, info.name, '#86efac', 0, 5);
  ctx.restore();
}

export function drawMapleChest(
  ctx: CanvasRenderingContext2D,
  chest: TreasureChest,
  player: Player,
  time: number
): void {
  if (chest.removed) return;

  const isClosed = chest.isClosed;
  const isNear = isClosed && Math.hypot(player.body.x - chest.x, player.body.y - chest.y) <= 72;

  const palette =
    chest.tier === 'golden'
      ? { body: '#f59e0b', lid: '#fde047', trim: '#fef9c3', gem: '#ef4444', glow: 'rgba(250, 204, 21, 0.42)' }
      : chest.tier === 'silver'
        ? { body: '#64748b', lid: '#cbd5e1', trim: '#38bdf8', gem: '#38bdf8', glow: 'rgba(56, 189, 248, 0.35)' }
        : { body: '#92400e', lid: '#b45309', trim: '#cbd5e1', gem: '#facc15', glow: 'rgba(251, 191, 36, 0.22)' };

  ctx.save();
  ctx.translate(chest.x, chest.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Radiant aura behind unopened Silver/Golden chest
  if (isClosed && chest.tier !== 'wooden') {
    const pulse = 0.85 + Math.sin(time * 5 + chest.animTime) * 0.15;
    const rad = ctx.createRadialGradient(0, -16, 4, 0, -16, 34 * pulse);
    rad.addColorStop(0, palette.glow);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(0, -16, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Open burst flash
  if (chest.openFlashTimer > 0) {
    const a = chest.openFlashTimer / 0.7;
    ctx.fillStyle = `rgba(254, 249, 195, ${0.7 * a})`;
    ctx.beginPath();
    ctx.arc(0, -20, 38 * (1.2 - a * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;

  // Base box
  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.roundRect(-19, -20, 38, 20, [3, 3, 5, 5]);
  ctx.fill();
  ctx.stroke();

  // Vertical trim bands
  ctx.fillStyle = palette.trim;
  ctx.fillRect(-13, -20, 4, 20);
  ctx.fillRect(9, -20, 4, 20);

  if (isClosed) {
    // Closed curved lid
    ctx.fillStyle = palette.lid;
    ctx.beginPath();
    ctx.roundRect(-20, -32, 40, 14, [8, 8, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Trim on lid
    ctx.fillStyle = palette.trim;
    ctx.fillRect(-13, -32, 4, 14);
    ctx.fillRect(9, -32, 4, 14);

    // Center clasp & gem
    ctx.fillStyle = palette.gem;
    ctx.beginPath();
    ctx.roundRect(-4.5, -24, 9, 9, 3);
    ctx.fill();
    ctx.stroke();

    // Floating sparkle motes
    const spY = -36 - ((time * 18 + chest.animTime * 8) % 14);
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(Math.sin(time * 4) * 14, spY, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Opened lid tilted back + dark interior
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-17, -23, 34, 5);
    ctx.fillStyle = palette.lid;
    ctx.beginPath();
    ctx.roundRect(-19, -35, 38, 11, [7, 7, 2, 2]);
    ctx.fill();
    ctx.stroke();
  }

  // Nearby interact prompt
  if (isNear) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(-44, -58, 88, 18, 9);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('[E / Hit] Open', 0, -45.5);
  }

  ctx.restore();
}
