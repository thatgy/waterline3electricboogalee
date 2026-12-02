import { HUD } from "../classes/hud.js";

// Map constructors supplied by main.js from classes/tilenode.js.
var TileNode, TownTile, CampTile;

export function make(types) {
  TileNode = types.TileNode;
  TownTile = types.TownTile;
  CampTile = types.CampTile;
  initializeSpawnGrid();

  scene("desert", ({ playerData, gameData }) => {
    setBackground(rgb(198, 178, 128));
    // Town and camp still use their original exit code. Override its hardcoded
    // spawn position here when returning from a location in the world map.
    var returnPos = gameData.desertReturn;
    var returningTile = gameData.activeLocation;
    if (returnPos)
      playerData.spawnPos = vec2(returnPos.x, returnPos.y);
    const world = gameData;
    var leaving = false;
    const player = makePlayer(playerData, () => !leaving);
    const grid = new DesertGrid();
    const camera = returnPos ? vec2(player.pos.x, player.pos.y) : vec2(width() / 2, height() / 2);
    camPos(camera);
    grid.update(camera);
    const startTile = worldToTile(player.pos.x, player.pos.y);
    gameData.currentTile = TileNode.getTile(startTile.x, startTile.y);
    gameData.desertReturn = null;
    gameData.activeLocation = null;
    world.followPlayer(player.pos);

    add([pos(10, 10), color(BLACK), text("Desert", {}), fixed(), z(10000), "sceneName"]);
    const newHUD = new HUD(playerData, world);
    newHUD.add();
    world.startScene();
    const help = add([text("", { size: 20 }), pos(15, height() - 140), color(WHITE), fixed(), z(1001)]);
    add([
      rect(width(), 150),
      pos(0, height() - 150),
      color(rgb(25, 28, 34)),
      opacity(0.88),
      fixed(),
      z(1000)
    ]);
    const raidSprites = Object.create(null);
    var notice = "", noticeUntil = 0;
    function tell(message) {
      notice = message;
      noticeUntil = world.elapsed + 5;
    }
    function currentTile() {
      var C = worldToTile(player.pos.x, player.pos.y);
      return TileNode.getTile(C.x, C.y);
    }
    function nearCamp() {
      for (var key in grid.visible) {
        var T = grid.visible[key].tile;
        if (T.tileType !== "camp")
          continue;
        var C = T.entrancePos || tileToWorld(T.x, T.y);
        if (Math.hypot(player.pos.x - C.x, player.pos.y - C.y) <= 260)
          return T;
      }
      return null;
    }
    onButtonPress("rest", () => {
      if (leaving)
        return;
      if (!nearCamp()) {
        tell("Rest at a camp to advance time.");
        return;
      }
      world.advance(world.timeLeft);
      tell("Rested until " + world.getTimeText() + ".");
    });
    onButtonPress("dig", () => {
      if (leaving)
        return;
      var item = currentTile().dig(playerData);
      tell(!item ? "Already excavated." : item === "well" ? "Discovered a well!" : "Recovered 1 " + item + ".");
    });
    onButtonPress("pipe", () => {
      if (leaving)
        return;
      var T = currentTile();
      if (T.pipeNetwork) {
        tell("Pipe already installed.");
        return;
      }
      if (playerData.inv.scrap < 1) {
        tell("A pipe needs 1 scrap. Dig or visit the market.");
        return;
      }
      playerData.inv.scrap--;
      T.placepipe();
      tell("Pipe installed at (" + T.x + ", " + T.y + ").");
    });
    onButtonPress("water", () => {
      if (leaving)
        return;
      var T = currentTile();
      if (T.buildList.indexOf("well") === -1) {
        tell("Stand on a well to collect water.");
        return;
      }
      var liters = T.collectWater(playerData);
      tell(liters ? "Collected " + liters + " L. Well reserve: " + T.wellStock + " L." : "Well is empty; wait for it to refill.");
    });
    onButtonPress("grid", () => {
      grid.showGrid = !grid.showGrid;
    });

    onButtonPress("defend", () => {
      if (leaving)
        return;
      var T = currentTile();
      var threatened = world.raids.some(function(R) {
        return R.target === T;
      });
      // Allow entry from just outside a building or the threatened tile.
      if (!threatened) {
        var closest = 180;
        for (var i = 0; i < world.raids.length; i++) {
          var R = world.raids[i];
          var C = tileToWorld(R.target.x, R.target.y);
          var distance = Math.hypot(player.pos.x - C.x, player.pos.y - C.y - 38);
          if (R.target.pipeNetwork && distance <= closest) {
            T = R.target;
            closest = distance;
            threatened = true;
          }
        }
      }
      if (!T.pipeNetwork) {
        tell("Stand on an installed pipe or near a threatened pipe to defend.");
        return;
      }
      if (world.suspicion < world.raidThreshold && !threatened) {
        tell("Defense opens at suspicion " + world.raidThreshold + ".");
        return;
      }
      world.followPlayer(player.pos);
      world.defenseTarget = T;
      world.arenaReturn = "desert";
      world.desertReturn = { x: player.pos.x, y: player.pos.y };
      // Prevent an immediate building collision on return from defense.
      world.activeLocation = T.tileType !== "default" ? T : null;
      playerData.hideInventory();
      leaving = true;
      camPos(width() / 2, height() / 2);
      go("arena", { playerData, gameData });
    });
    // One scene-scoped handler for all generated towns, camps and guard towers.
    onCollide("player", "worldEntrance", (P, building) => {
      const T = building.tileNode;
      if (!T || leaving || T === returningTile)
        return;
      playerData.hideInventory();
      const center = T.entrancePos || tileToWorld(T.x, T.y);
      const dx = player.pos.x - center.x, dy = player.pos.y - center.y;
      const horizontal = Math.abs(dx) > Math.abs(dy), offset = 180;
      gameData.desertReturn = {
        x: center.x + (horizontal ? (dx < 0 ? -offset : offset) : 0),
        y: center.y + (horizontal ? 0 : (dy < 0 ? -offset : offset))
      };
      gameData.activeLocation = T;
      world.followPlayer(player.pos);
      leaving = true;
      playerData.spawnPos = T.tileType === "town" ? vec2(width() / 2, height() - 200) : vec2(width() / 2, 300);
      camPos(width() / 2, height() / 2);
      go(T.tileType, { playerData, gameData });
    });

    onUpdate(() => {
      if (leaving)
        return;
      world.followPlayer(player.pos);
      // Keep the camera still in the middle 60% of the viewport.
      const deadX = width() * 0.30, deadY = height() * 0.30;
      const dx = player.pos.x - camera.x, dy = player.pos.y - camera.y;
      camera.x += dx > deadX ? dx - deadX : dx < -deadX ? dx + deadX : 0;
      camera.y += dy > deadY ? dy - deadY : dy < -deadY ? dy + deadY : 0;
      camPos(camera);
      grid.update(camera);
      const C = worldToTile(player.pos.x, player.pos.y);
      gameData.currentTile = TileNode.getTile(C.x, C.y);
      if (returningTile && returnPos && Math.hypot(player.pos.x - returnPos.x, player.pos.y - returnPos.y) > 70)
        returningTile = null;
      player.z = worldDepth(player.pos.y + (player.height || 0) * player.scale.y / 2, camera);
      newHUD.update();
      updateRaidSprites(world, raidSprites, camera);
      var T = gameData.currentTile;
      help.text = "Q Dig | P Pipe | V Water | F/RT Defend pipe | N Rest | G Grid | Enter location\n" +
        "Tile (" + T.x + ", " + T.y +
        ")  |  Scrap: " +
        playerData.inv.scrap +
        "  |  Water: " +
        playerData.inv.water + " L  |  " +
        (T.pipeNetwork ? "Pipe installed" : T.pipeDamaged ? "Pipe damaged" : "No pipe") +
        (T.tileType === "town" ? " | Town: " + T.waterStock + " L, " + T.wellCount + " wells" + (T.waterCrisis ? " SHORTAGE" : "") : "") +
        (typeof T.wellStock === "number" ? " | Well: " + T.wellStock + " L" : "") + "\n" +
        world.getRaidText() + "\n" +
        (noticeUntil > world.elapsed ? notice : world.message);
    });
  });
  makeGuardTower();
}

function worldDepth(y, camera) {
  // Preserve relative Y ordering, keeping world sprites below the fixed HUD.
  return 450 + Math.atan((y - camera.y) / height()) * 280;
}

function makePlayer(playerData, canMove) {
  const player = playerData.makePlayer(vec2(0.13));
  const SPEED = 300;
  onButtonDown("moveUp", () => {
    if (canMove())
      player.move(0, -SPEED);
  });
  onButtonDown("moveDown", () => {
    if (canMove())
      player.move(0, SPEED);
  });
  onButtonDown("moveLeft", () => {
    if (!canMove())
      return;
    player.move(-SPEED, 0);
    player.flipX = true;
  });
  onButtonDown("moveRight", () => {
    if (!canMove())
      return;
    player.move(SPEED, 0);
    player.flipX = false;
  });
  onButtonPress("inventory", () => {
    if (!canMove())
      return;
    playerData.showInventory();
    // Inventory is already screen-fixed by PlayerData.
  });
  onGamepadStick("left", value => {
    if (canMove() && value.len() > 0.15) {
      player.move(value.scale(SPEED));
      if (Math.abs(value.x) > 0.15)
        player.flipX = value.x < 0;
    }
  });
  let wasMoving = false, oldX = player.pos.x, oldY = player.pos.y;
  onUpdate(() => {
    const moving = player.pos.x !== oldX || player.pos.y !== oldY;
    if (moving && !wasMoving)
      player.play("run");
    if (!moving && wasMoving) {
      player.stop();
      player.frame = 0;
    }
    oldX = player.pos.x;
    oldY = player.pos.y;
    wasMoving = moving;
  });
  return player;
}

// Grid generation and rendering are kept in this scene, not in a new module.
var TILE_SIZE = 300;
var SPAWN_COLS = 5;
var SPAWN_ROWS = 4;
var SPAWN_TILE = { x: 2, y: 2 };

// Authored starting map (1500 x 1200 world pixels). Coordinates are tile indices.
var spawnLocations = function() {
  return [
    { x: 0, y: 1, ctor: TownTile, name: "Town 1", worldX: 160, worldY: 300 },
    { x: 4, y: 0, ctor: TownTile, name: "Town 2" },
    { x: 4, y: 3, ctor: TownTile, name: "Town 3" },
    { x: 3, y: 1, ctor: CampTile, name: "Camp", worldX: 1160, worldY: 350 }
  ];
};
var spawnReady = false;

function initializeSpawnGrid() {
  if (spawnReady)
    return SPAWN_TILE;
  var locations = spawnLocations();
  for (var i = 0; i < locations.length; i++) {
    var L = locations[i];
    var T = TileNode.tileArr[L.x + "," + L.y];
    if (T && !(T instanceof L.ctor))
      throw new Error("Initialize the spawn grid before generating terrain: " + L.name);
    if (!T)
      T = new L.ctor(L.x, L.y);
    T.locationName = L.name;
    if (L.worldX !== undefined)
      T.entrancePos = { x: L.worldX, y: L.worldY };
  }
  for (var x = 0; x < SPAWN_COLS; x++) {
    for (var y = 0; y < SPAWN_ROWS; y++) {
      if (!TileNode.tileArr[x + "," + y])
        new TileNode(x, y);
    }
  }
  spawnReady = true;
  return SPAWN_TILE;
}

function worldToTile(x, y) {
  return { x: Math.floor(x / TILE_SIZE), y: Math.floor(y / TILE_SIZE) };
}

function tileToWorld(x, y) {
  return { x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE };
}

// Retain the original cactus arrangement inside the authored spawn area.
var cactusPositions = [
  [1316, 959],
  [1267, 901],
  [1315, 871],
  [1305, 836],
  [1248, 837],
  [1202, 947],
  [1302, 457],
  [1255, 496],
  [1192, 515],
  [1179, 472],
  [1176, 441],
  [1243, 468],
  [1262, 444],
  [1346, 522],
  [1319, 546],
  [1272, 598],
  [837, 870],
  [908, 805],
  [863, 791],
  [913, 903],
  [986, 870],
  [933, 869],
  [1054, 777],
  [1127, 714],
  [1122, 670],
  [853, 645],
  [972, 566],
  [261, 517],
  [202, 598],
  [274, 621],
  [242, 708],
  [56, 443],
  [143, 413],
  [104, 540],
  [194, 525],
  [1059, 349],
  [1120, 273],
  [1215, 256],
  [1171, 240],
  [745, 241],
  [671, 264],
  [764, 335],
  [588, 326],
  [625, 266],
  [691, 369],
  [519, 276],
  [495, 343],
  [553, 422],
  [661, 358],
  [701, 350],
  [488, 929],
  [534, 862],
  [616, 932]
];
var cactusByTile = Object.create(null);
for (var i = 0; i < cactusPositions.length; i++) {
  var P = cactusPositions[i], C = worldToTile(P[0], P[1]);
  var key = C.x + "," + C.y;
  (cactusByTile[key] || (cactusByTile[key] = [])).push(P);
}

function tileHash(x, y) {
  var h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function cactusFor(T) {
  if (T.x >= 0 && T.x < SPAWN_COLS && T.y >= 0 && T.y < SPAWN_ROWS)
    return cactusByTile[T.x + "," + T.y] || [];
  var h = tileHash(T.x, T.y);
  if (T.tileType !== "default" || h % 3 === 0)
    return [];
  return [[T.x * TILE_SIZE + 35 + h % 220, T.y * TILE_SIZE + 35 + (h >>> 9) % 220]];
}

// Only the visible grid and a small margin have KAPLAY objects. TileNode data persists.
var DesertGrid = function() {
  this.visible = Object.create(null);
  this.bounds = null;
  this.margin = 1;
  this.showGrid = false;
};

// Main bridge between the data model and KAPLAY; does not create duplicate sprites.
export function generateAndDisplayTile(x, y, grid) {
  var T = TileNode.getTile(x, y);
  var key = x + "," + y;
  if (grid.visible[key])
    return T;
  var center = T.entrancePos || tileToWorld(x, y), objects = [], depthObjects = [];
  var ground = add([
    rect(TILE_SIZE, TILE_SIZE),
    pos(x * TILE_SIZE, y * TILE_SIZE),
    color(rgb(198, 178, 128)),
    z(-10000),
    "worldTile"
  ]);
  objects.push(ground);
  var building = null, scaleVal = 1, label = T.locationName;
  switch (T.tileType) {
    case "town":
      scaleVal = 0.9;
      label = label || "Town (" + x + ", " + y + ")";
      building = add([
        sprite("town"),
        scale(scaleVal),
        pos(center.x, center.y),
        anchor("center"),
        area(),
        color(rgb(120, 120, 120)),
        z(0),
        "building",
        "worldEntrance"
      ]);
      break;
    case "camp":
      scaleVal = 0.4;
      label = label || "Camp";
      building = add([
        sprite("camp"),
        scale(scaleVal),
        pos(center.x, center.y),
        anchor("center"),
        area(),
        color(rgb(120, 120, 120)),
        z(0),
        "building",
        "worldEntrance"
      ]);
      break;
    case "guardpost":
      scaleVal = 0.22;
      label = label || "Guardpost";
      building = add([
        sprite("guard"),
        scale(scaleVal),
        pos(center.x, center.y),
        anchor("center"),
        area(),
        z(0),
        "building",
        "guardpost",
        "worldEntrance"
      ]);
      break;
  }
  if (building) {
    building.tileNode = T;
    building.locationLabel = building.add([pos(0, 0), text(label, { size: 28 / scaleVal, align: "center" }), anchor("center"), z(1)]);
    objects.push(building);
    depthObjects.push({ obj: building, y: center.y + (building.height || 0) * scaleVal / 2 });
  }
  var plants = cactusFor(T);
  for (var i = 0; i < plants.length; i++) {
    var P = plants[i];
    var cactus = add([sprite("cactus"), pos(P[0], P[1]), scale(0.15), z(0), "cactus"]);
    cactus.flipX = ((P[0] + P[1]) % 2) !== 0;
    objects.push(cactus);
    depthObjects.push({ obj: cactus, y: P[1] + (cactus.height || 0) * 0.15 });
  }
  grid.visible[key] = {
    tile: T,
    objects: objects,
    depthObjects: depthObjects,
    ground: ground,
    building: building,
    label: label,
    dug: null,
    piped: null,
    well: null,
    damaged: null,
    markers: [],
    gridLines: [],
    showGrid: false
  };
  return T;
}

DesertGrid.prototype.generateAndDisplayTile = function(x, y) {
  return generateAndDisplayTile(x, y, this);
};

// Reflect changes to persistent tile data without regenerating the tile or its buildings.
DesertGrid.prototype.refreshTile = function(record) {
  var T = record.tile;
  if (record.showGrid !== this.showGrid) {
    for (var i = 0; i < record.gridLines.length; i++)
      destroy(record.gridLines[i]);
    record.gridLines = [];
    record.showGrid = this.showGrid;
    if (this.showGrid) {
      var x = T.x * TILE_SIZE, y = T.y * TILE_SIZE;
      record.gridLines.push(add([rect(TILE_SIZE, 2), pos(x, y), color(rgb(155, 135, 96)), z(-9999)]));
      record.gridLines.push(add([rect(2, TILE_SIZE), pos(x, y), color(rgb(155, 135, 96)), z(-9999)]));
    }
  }
  if (T.tileType === "town" && record.building)
    record.building.locationLabel.text = record.label + (T.waterCrisis ? " [WATER NEEDED]" : "");
  var piped = !!T.pipeNetwork, well = T.buildList.indexOf("well") !== -1;
  if (record.dug === T.dug && record.piped === piped && record.well === well && record.damaged === !!T.pipeDamaged)
    return;
  record.dug = T.dug;
  record.piped = piped;
  record.well = well;
  record.damaged = !!T.pipeDamaged;
  record.ground.color = T.dug ? rgb(175, 144, 100) : rgb(198, 178, 128);
  for (var i = 0; i < record.markers.length; i++)
    destroy(record.markers[i]);
  record.markers = [];
  var C = tileToWorld(T.x, T.y);
  if (piped)
    record.markers.push(add([
      rect(54, 14, { radius: 4 }),
      pos(C.x, C.y + 38),
      anchor("center"),
      color(rgb(90, 112, 120)),
      z(-100),
      "pipeMarker"
    ]));
  if (!piped && record.damaged)
    record.markers.push(add([
      text("BROKEN PIPE", { size: 16 }),
      pos(C.x, C.y + 38),
      anchor("center"),
      color(rgb(175, 45, 30)),
      z(-98)
    ]));
  if (well)
    record.markers.push(add([
      circle(20),
      pos(C.x, C.y + 60),
      anchor("center"),
      color(rgb(48, 111, 143)),
      z(-99),
      "wellMarker"
    ]));
};

DesertGrid.prototype.removeTile = function(key) {
  var record = this.visible[key];
  for (var i = 0; i < record.objects.length; i++)
    destroy(record.objects[i]);
  for (var j = 0; j < record.markers.length; j++)
    destroy(record.markers[j]);
  for (var k = 0; k < record.gridLines.length; k++)
    destroy(record.gridLines[k]);
  delete this.visible[key];
};

DesertGrid.prototype.update = function(camera) {
  var m = this.margin;
  var left = Math.floor((camera.x - width() / 2) / TILE_SIZE) - m;
  var right = Math.floor((camera.x + width() / 2) / TILE_SIZE) + m;
  var top = Math.floor((camera.y - height() / 2) / TILE_SIZE) - m;
  var bottom = Math.floor((camera.y + height() / 2) / TILE_SIZE) + m;
  var bounds = [left, right, top, bottom].join(",");
  if (bounds !== this.bounds) {
    this.bounds = bounds;
    for (var key in this.visible) {
      var T = this.visible[key].tile;
      if (T.x < left || T.x > right || T.y < top || T.y > bottom)
        this.removeTile(key);
    }
    for (var x = left; x <= right; x++) {
      for (var y = top; y <= bottom; y++)
        this.generateAndDisplayTile(x, y);
    }
  }
  // Depth values relative to the camera keep screen-fixed HUD above the world.
  for (var key in this.visible) {
    var R = this.visible[key];
    this.refreshTile(R);
    for (var i = 0; i < R.depthObjects.length; i++) {
      var D = R.depthObjects[i];
      D.obj.z = worldDepth(D.y, camera);
    }
  }
};

DesertGrid.prototype.destroy = function() {
  for (var key in this.visible)
    this.removeTile(key);
  this.bounds = null;
};

// Raid progress is simulated globally; these sprites are only the visible representation.
function updateRaidSprites(world, sprites, camera) {
  var active = Object.create(null);
  for (var i = 0; i < world.raids.length; i++) {
    var R = world.raids[i];
    var target = tileToWorld(R.target.x, R.target.y);
    var markerKey = R.id + ":target";
    // Mark the threatened pipe even while the patrol is chasing elsewhere.
    if (Math.abs(target.x - camera.x) <= width() / 2 + 100 &&
      Math.abs(target.y - camera.y) <= height() / 2 + 100) {
      active[markerKey] = true;
      if (!sprites[markerKey])
        sprites[markerKey] = add([
          text("", { size: 20 }), pos(target.x, target.y + 80),
          anchor("center"), color(rgb(220, 55, 40)), z(800)
        ]);
      sprites[markerKey].text = R.phase === "combat" ? "UNDER ATTACK — F / RT" : R.phase === "warning"
        ? "F / RT: DEFEND! " + Math.max(0, Math.ceil(R.end - world.elapsed)) + "s"
        : "THREATENED PIPE — F / RT";
    }
    for (var j = 0; j < R.strength; j++) {
      if (R.phase === "combat" && R.enemies[j].hp <= 0) continue;
      var key = R.id + ":" + j;
      var offset = (j - (R.strength - 1) / 2) * 46;
      var x = R.x + offset;
      var y = R.y - 28 + (j % 2) * 22;
      if (R.phase === "warning")
        x += Math.sin(world.elapsed * 8 + j) * 5;
      if (Math.abs(x - camera.x) > width() / 2 + 100 || Math.abs(y - camera.y) > height() / 2 + 100)
        continue;
      active[key] = true;
      if (!sprites[key]) {
        sprites[key] = add([
          sprite("guard"), scale(0.19), pos(x, y), anchor("center"), z(600), "raidGuard"
        ]);
        if (j === 0)
          sprites[key].raidLabel = sprites[key].add([
            text("", { size: 90 }), pos(0, -200), anchor("center"), color(rgb(255, 70, 60))
          ]);
      }
      var G = sprites[key];
      if (G.raidLabel)
        G.raidLabel.text = R.phase === "chase" ? "PURSUIT" : R.phase === "travel" ? "RAID" : R.phase === "combat" ? "ATTACKING PIPE" : "PREPARING ATTACK";
      G.pos = vec2(x, y);
      G.z = worldDepth(y, camera) + 1;
      G.flipX = R.direction < 0;
    }
  }
  for (var key in sprites) {
    if (!active[key]) {
      destroy(sprites[key]);
      delete sprites[key];
    }
  }
}

// Guard towers are separate from town markets. No new sprite assets required.
function makeGuardTower() {
  scene("guardpost", ({ playerData, gameData }) => {
    const G = gameData.activeLocation;
    setBackground(rgb(115, 105, 92));
    camPos(width() / 2, height() / 2);
    // The player stays in the scene tree; hide behind the interaction panel.
    playerData.makePlayer(vec2(0.13)).pos = vec2(width() / 2, height() - 200);
    gameData.startScene();
    const hud = new HUD(playerData, gameData);
    hud.add();
    add([sprite("guard"), pos(width() / 2, 330), scale(0.35), anchor("center"), z(4)]);
    add([
      rect(900, 380, { radius: 12 }),
      pos(width() / 2, height() / 2 + 100),
      anchor("center"),
      color(rgb(35, 39, 46)),
      fixed(),
      z(1000)
    ]);
    const title = add([
      text("GUARD TOWER", { size: 42 }),
      pos(width() / 2, height() / 2 - 35),
      anchor("center"),
      fixed(),
      color(WHITE),
      z(1001)
    ]);
    add([
      text("B / South: Pay informant ($25, -30 suspicion)\nQ / West: Steal supplies (+12 night / +20 day)\nEsc / East: Return to desert\nEach action is available once per day per tower.", { size: 26 }),
      pos(width() / 2, height() / 2 + 35),
      anchor("top"),
      fixed(),
      color(WHITE),
      z(1001)
    ]);
    const status = add([
      text("", { size: 24 }),
      pos(width() / 2, height() / 2 + 220),
      anchor("center"),
      fixed(),
      color(WHITE),
      z(1001)
    ]);
    var notice = "Choose an action.";
    onButtonPress("informant", () => {
      notice = gameData.bribe(playerData) ? gameData.message : "Need $25, suspicion, and an unused informant today.";
    });
    onButtonPress("steal", () => {
      notice = gameData.stealSupplies(playerData) ? gameData.message : "Supplies already taken today.";
    });
    onButtonPress("back", () => {
      playerData.hideInventory();
      go("desert", { playerData, gameData });
    });
    onUpdate(() => {
      hud.update();
      status.text = notice;
      title.text = G ? "GUARD TOWER (" + G.x + ", " + G.y + ")" : "GUARD TOWER";
    });
  });
}
