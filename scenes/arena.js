import { Enemy } from "../classes/enemy.js";
import { Bullet } from "../classes/turrets/bullet.js";
import { TurretA, TurretB, TurretC } from "../classes/turrets/turret.js";
import { TrapA, TrapB, TrapC } from "../classes/traps/trap.js";
import { ARENA_PIPE } from "../classes/game-data.js";
import { HUD } from "../classes/hud.js";

// Keep the original arena and player movement structure. The scene renders a
// particular pipe's battle; GameData owns its clock, guards and defenses.
const defenseTypes = [TrapA, TrapB, TrapC, TurretA, TurretB, TurretC];
const defenseNames = ["trapA", "trapB", "trapC", "turretA", "turretB", "turretC"];

export function make() {
  scene("arena", ({playerData, gameData}) => {
    setBackground(rgb(198, 178, 128));
    camPos(width() / 2, height() / 2);
    const tile = gameData.defenseTarget;
    const returnScene = gameData.arenaReturn || "desert";
    playerData.spawnPos = vec2(width() / 2, height() - 200);
    const player = makePlayer(playerData, gameData);
    gameData.startScene();
    const hud = new HUD(playerData, gameData);
    hud.add();

    let selected = 0;
    let notice = "Choose a crafted defense and place it where you stand.";
    let lastResult = gameData.lastDefense;
    let leaving = false;
    let eventId = tile && tile.defense ? tile.defense.eventId : 0;
    const deviceViews = Object.create(null);
    const enemyViews = Object.create(null);
    const hazardViews = Object.create(null);

    // A finite wave enters from the northern edge and aims for this pipe.
    add([
      rect(160, 64, {radius: 12}),
      pos(ARENA_PIPE.x, ARENA_PIPE.y),
      anchor("center"), color(rgb(78, 107, 122)), z(2)
    ]);
    add([
      text("WATER PIPE", {size: 24}),
      pos(ARENA_PIPE.x, ARENA_PIPE.y + 45),
      anchor("center"), color(BLACK), z(3)
    ]);
    const sceneName = add([
      text("Pipe Defense", {size: 38}), pos(20, 20), color(WHITE), fixed(), z(1001)
    ]);
    const status = add([
      text("", {size: 24}), pos(20, 75), color(WHITE), fixed(), z(1001)
    ]);
    const pipeBar = add([
      rect(340, 20), pos(20, 112), color(rgb(38, 42, 47)), fixed(), z(1000)
    ]);
    const integrity = add([
      rect(340, 20), pos(20, 112), color(rgb(57, 158, 103)), fixed(), z(1001)
    ]);
    add([
      rect(width(), 140), pos(0, height() - 140),
      color(rgb(25, 28, 34)), opacity(0.9), fixed(), z(1000)
    ]);
    const help = add([
      text("", {size: 22}), pos(18, height() - 125), color(WHITE), fixed(), z(1001)
    ]);
    const exit = add([
      rect(180, 40, {radius: 6}), pos(width() / 2, height() - 150),
      anchor("center"), color(rgb(82, 73, 63)), area(), z(5), "exit"
    ]);
    exit.add([text("EXIT", {size: 22}), pos(0, 0), anchor("center"), color(WHITE)]);

    function select(delta) {
      selected = (selected + delta + defenseNames.length) % defenseNames.length;
    }

    function placeDefense() {
      if(leaving || get("inventory").length) return;
      notice = gameData.prepareDefense(tile, playerData, defenseNames[selected], player.pos.x, player.pos.y);
    }

    function leave() {
      if(leaving) return;
      leaving = true;
      playerData.hideInventory();
      gameData.defenseTarget = null;
      gameData.arenaReturn = "desert";
      if(returnScene === "town" && gameData.activeLocation) {
        // Spawn inside the town rather than on its exit or in a wall.
        playerData.spawnPos = vec2(width() / 2, height() - 220);
        go("town", {playerData, gameData});
      } else {
        go("desert", {playerData, gameData});
      }
    }

    onButtonPress("previousDefense", () => select(-1));
    onButtonPress("nextDefense", () => select(1));
    for(let i = 0; i < defenseNames.length; i++) {
      onKeyPress(String(i + 1), () => { selected = i; });
    }
    onButtonPress("placeTurret", placeDefense);
    onButtonPress("confirm", placeDefense);
    onButtonPress("back", leave);
    exit.onClick(leave);
    onButtonPress("attack", () => {
      if(leaving || get("inventory").length) return;
      const hits = gameData.attackDefense(tile, player.pos.x, player.pos.y);
      if(hits) notice = "Hit " + hits + " guard(s).";
      // Visual indication only: damage was already applied to the raid data.
      const slash = add([
        circle(100), pos(player.pos.x, player.pos.y), anchor("center"),
        color(rgb(255, 224, 130)), opacity(0.35), z(11)
      ]);
      wait(0.15, () => { if(slash.exists()) destroy(slash); });
    });

    onUpdate(() => {
      if(leaving) return;
      hud.update();
      const raid = gameData.raids.find(R => R.target === tile);
      const combat = raid && raid.phase === "combat";
      const devices = tile && tile.defense ? tile.defense.devices : [];
      const enemies = combat ? raid.enemies.filter(E => E.hp > 0) : [];
      updateDevices(devices, deviceViews);
      updateEnemies(enemies, enemyViews);
      updateHazards(tile && tile.defense ? tile.defense.hazards : [], hazardViews);
      // Effects are generated by the simulation, not by duplicate collision handlers.
      if(tile && tile.defense) {
        for(const event of tile.defense.events) {
          if(event.id <= eventId) continue;
          if(gameData.elapsed - event.time < 0.5) showEffect(event);
          eventId = event.id;
        }
      }
      if(lastResult !== gameData.lastDefense) {
        lastResult = gameData.lastDefense;
        if(lastResult && lastResult.target === tile) {
          notice = lastResult.success ? "Patrol repelled! Pipe safe." : "Defense failed. Repair the pipe in the desert.";
        }
      }
      const installed = tile && tile.pipeNetwork;
      const hp = installed ? (combat ? raid.pipeHP : 100) : 0;
      integrity.width = Math.max(0.01, 340 * hp / 100);
      integrity.opacity = hp ? 1 : 0;
      sceneName.text = tile ? "Pipe Defense (" + tile.x + ", " + tile.y + ")" : "Pipe Defense";
      status.text = !installed ? "No active pipe — return to the desert" : raid ?
        gameData.raidStatus(raid) + (combat ? " | Guards left: " + enemies.length : "") :
        "No active patrol. Prepare defenses or return to the desert.";
      help.text = "Move | Z/X or LB/RB: select | F/RT or Enter/South: place | Space/West: attack | Esc/East: leave\n" +
        "Selected: " + defenseNames[selected] + " (owned " + playerData.inv[defenseNames[selected]] + ") | " +
        "Traps " + defenseNames.slice(0, 3).map(n => playerData.inv[n]).join("/") +
        " | Turrets " + defenseNames.slice(3).map(n => playerData.inv[n]).join("/") +
        " | Pipe " + Math.ceil(hp) + "%\n" + notice;
    });
  });
}

function makePlayer(playerData, gameData) {
  const player = playerData.makePlayer(vec2(0.17));
  const SPEED = 300;
  const canMove = () => !get("inventory").length;

  onButtonDown("moveUp", () => { if(canMove()) player.move(0, -SPEED); });
  onButtonDown("moveDown", () => { if(canMove()) player.move(0, SPEED); });
  onButtonDown("moveLeft", () => {
    if(!canMove()) return;
    player.move(-SPEED, 0);
    player.flipX = true;
  });
  onButtonDown("moveRight", () => {
    if(!canMove()) return;
    player.move(SPEED, 0);
    player.flipX = false;
  });
  onButtonPress("inventory", () => playerData.showInventory());
  onGamepadStick("left", value => {
    if(canMove() && value.len() > 0.15) {
      player.move(value.scale(SPEED));
      if(Math.abs(value.x) > 0.15) player.flipX = value.x < 0;
    }
  });
  let wasMoving = false, oldX = player.pos.x, oldY = player.pos.y;
  onUpdate(() => {
    player.pos.x = Math.max(45, Math.min(width() - 45, player.pos.x));
    player.pos.y = Math.max(150, Math.min(height() - 150, player.pos.y));
    const moving = player.pos.x !== oldX || player.pos.y !== oldY;
    if(moving && !wasMoving) player.play("run");
    if(!moving && wasMoving) { player.stop(); player.frame = 0; }
    oldX = player.pos.x;
    oldY = player.pos.y;
    wasMoving = moving;
  });
  return player;
}

// Render only persistent devices; the original classes are used in view mode.
function updateDevices(devices, views) {
  const active = new Set();
  for(const D of devices) {
    active.add(String(D.id));
    if(!views[D.id]) {
      const index = defenseNames.indexOf(D.kind);
      const device = new defenseTypes[index]();
      const object = index < 3 ? device.add(D.x, D.y, true) : device.place(D.x, D.y, true);
      const label = object.add([text(D.kind.slice(-1), {size: 22}), pos(0, -30), anchor("center"), color(WHITE), z(2)]);
      views[D.id] = {object, label};
    }
    views[D.id].label.text = D.kind.slice(-1) + (D.kind.startsWith("turret") ? " " + D.durability : "");
  }
  for(const id in views) {
    if(!active.has(id)) { destroy(views[id].object); delete views[id]; }
  }
}

function updateEnemies(enemies, views) {
  const active = new Set();
  for(const E of enemies) {
    active.add(String(E.id));
    if(!views[E.id]) {
      const guard = new Enemy();
      const object = guard.add(E.x, E.y, true);
      const label = object.add([text("", {size: 60}), pos(0, -120), anchor("center"), color(WHITE), z(1)]);
      views[E.id] = {object, label};
    }
    const view = views[E.id];
    view.object.flipX = E.x > ARENA_PIPE.x;
    view.object.pos = vec2(E.x, E.y);
    view.label.text = Math.ceil(E.hp) + " HP";
  }
  for(const id in views) {
    if(!active.has(id)) { destroy(views[id].object); delete views[id]; }
  }
}

// Persistent Trap B area effects survive a return to the arena mid-wave.
function updateHazards(hazards, views) {
  const active = new Set();
  for(const H of hazards) {
    active.add(String(H.id));
    if(!views[H.id]) views[H.id] = add([circle(H.radius), pos(H.x, H.y),
      anchor("center"), color(rgb(130, 37, 23)), opacity(0.25), z(4)]);
  }
  for(const id in views) {
    if(!active.has(id)) { destroy(views[id]); delete views[id]; }
  }
}

// Visual feedback for traps and turret hits, without applying damage again.
function showEffect(event) {
  if(event.kind === "shot") Bullet.trace(event.fromX, event.fromY, event.x, event.y);
  const effect = add([
    circle(event.kind === "trap" ? event.radius : 18), pos(event.x, event.y),
    anchor("center"), color(rgb(255, 170, 65)), opacity(0.45), z(15)
  ]);
  wait(0.2, () => { if(effect.exists()) destroy(effect); });
}

// Retain the original wave entry point for callers; raids are finite and
// scheduled by GameData rather than a separate endless arena timer.
function spawnWave(gameData, raid) {
  if(raid && raid.phase === "warning" && gameData.elapsed >= raid.end) gameData.startDefense(raid);
}
