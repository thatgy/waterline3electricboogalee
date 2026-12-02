import { HUD } from "../classes/hud.js";
import { TurretA, TurretB, TurretC } from "../classes/turrets/turret.js";
import { TrapA, TrapB, TrapC } from "../classes/traps/trap.js"

export function make() {
  scene("camp", ({playerData, gameData}) => {
    
    setBackground(rgb(198, 178, 128));
    
    const player = makePlayer(playerData, gameData);
    const world = gameData;
    if(world){
      world.startScene();
      const hud = new HUD(playerData,world);
      hud.add();
      const status = add([text("",{size:20}),pos(20,height()-70),fixed(),color(WHITE),z(1001)]);
      onButtonPress("rest", () => world.advance(world.timeLeft));
      onUpdate(()=>{hud.update();status.text="N: Rest until next phase | "+world.getRaidText();});
    }
  
    
    const sceneName = add([
      pos(0, 0),
      color(BLACK),
      text("Camp", {}),
      
    ]);
    
    const campfire = add([
      pos(width() / 2 + 50, height() / 2 + 200),
      sprite("campfire"),
      anchor("center"),
      scale(0.1)
    ]);
    
    const tent = add([
      sprite("tent"),
      pos(1100, 450),
      anchor("center"),
      scale(0.60)
    ]);
    
    const exit = add([
      rect(200, 100),
      pos(width() / 2 - 100, 0),

      color(BLACK),
      opacity(0.1),
      
      area(),
      "exit"
    ]);
    
    const craftingTable = add([
      rect(400, 500, { radius: 16 }),
      color(rgb(69, 49, 25)),
      area(),
      pos(100, 600)
    ]);
    
    craftingTable.onCollide("player", () => {
      playerData.showInventory(false);
      showCraftingMenu(playerData);
    });
    craftingTable.onCollideEnd("player", () => {
      playerData.hideInventory();
      hideCraftingMenu();
    });
    
    // Keyboard/controller selection mirrors the six clickable crafting rows.
    onButtonPress("inventory", () => playerData.showInventory());
    onButtonPress("previousDefense", () => selectCraft(-1));
    onButtonPress("nextDefense", () => selectCraft(1));
    onButtonPress("confirm", () => craftSelected(playerData));
    onButtonPress("craftTrap", () => craftSelected(playerData));
    onButtonPress("back", () => { playerData.hideInventory(); hideCraftingMenu(); });
    for(let i = 0; i < 6; i++) onKeyPress(String(i + 1), () => {
      const menu = get("crafting")[0];
      if(menu) { menu.selected = i; craftSelected(playerData); }
    });
    
    // playerData.showInventory();
    
  }) // END SCENE
}

// Existing device classes own their recipes. These labels describe in-game costs.
const craftTypes = [TrapA, TrapB, TrapC, TurretA, TurretB, TurretC];
const craftLabels = ["1. Trap A", "2. Trap B", "3. Trap C", "4. Turret A", "5. Turret B", "6. Turret C"];
const craftCosts = ["3 scrap / 3 gunpowder / 1 wires", "2 scrap / 4 gunpowder / 1 wires / 1 battery",
  "2 scrap / 2 rope / 1 nails", "3 scrap / 1 battery / 1 wires",
  "6 scrap / 2 battery / 3 wires", "3 scrap / 1 battery / 1 wires / 5 nails"];

function refreshCraftingMenu(menu) {
  for(let i = 0; i < menu.rows.length; i++) {
    menu.rows[i].color = i === menu.selected ? rgb(90, 125, 105) : rgb(120, 120, 120);
  }
}

function selectCraft(delta) {
  const menu = get("crafting")[0];
  if(!menu) return;
  menu.selected = (menu.selected + delta + craftTypes.length) % craftTypes.length;
  refreshCraftingMenu(menu);
}

function craftSelected(playerData) {
  const menu = get("crafting")[0];
  if(!menu) return;
  const success = craftTypes[menu.selected].craft(playerData);
  menu.result.text = success ? "Crafted " + craftLabels[menu.selected].slice(3) : "Not enough materials";
  playerData.hideInventory();
  playerData.showInventory(false);
  refreshCraftingMenu(menu);
}

function showCraftingMenu(playerData) {
  if(get("crafting").length) return;
  const craftingMenu = add([
    rect(width() / 2 - 150, height() - 400, { radius: 50 }),
    pos(width() / 2 + 50, 200),

    color(rgb(120, 120, 120)),
    outline(4, { color: BLACK }),
    opacity(0.9),
    z(1000000),
    fixed(),

    "crafting"
  ]);
  
  craftingMenu.add([
    text("Craft"),
    pos(40, 25)
  ]);
  
  craftingMenu.selected = 0;
  craftingMenu.rows = [];
  craftingMenu.result = craftingMenu.add([text("Choose a device", {size: 22}), pos(30, 740)]);
  for(let i = 0; i < craftTypes.length; i++) {
    const row = craftingMenu.add(makeCraftContainer(vec2(30, 90 + 105 * i)));
    row.add([text(craftLabels[i], {size: 23}), pos(12, 12), color(WHITE)]);
    row.add([text(craftCosts[i], {size: 17}), pos(12, 50), color(WHITE)]);
    row.onClick(() => { craftingMenu.selected = i; craftSelected(playerData); });
    craftingMenu.rows.push(row);
  }
  refreshCraftingMenu(craftingMenu);

}

function makeCraftContainer(newPos) {
  const newContainer = [
    rect(450, 100, { radius: 16 }),
    color(rgb(120, 120, 120)),
    outline(4, { color: BLACK }),
    pos(newPos),
    area(),
  ];
  // Thumbnail
  // Recipe
  
  return newContainer;
}



function hideCraftingMenu() {
  const craftingMenu = get("crafting")[0];
  
  if(craftingMenu && craftingMenu.exists()) {
    destroy(craftingMenu);
  }
  
}


function makePlayer(playerData, gameData) {
  const player = playerData.makePlayer(vec2(0.17));
  
  const SPEED = 500;
  playerData.gameObj.speed = 600;
  onButtonDown("moveUp", () => {
    player.move(0, -SPEED);
  });

  onButtonDown("moveDown", () => {
    player.move(0, SPEED);
  });
  onButtonDown("moveLeft", () => {
    player.move(-SPEED, 0);
    player.flipX = true;
  });
  onButtonDown("moveRight", () => {
    player.move(SPEED, 0);
    player.flipX = false;
  });
  
  onGamepadStick("left", value => {
    if(value.len() > 0.15) {
      player.move(value.scale(SPEED));
      if(Math.abs(value.x) > 0.15) player.flipX = value.x < 0;
    }
  });
  let oldX = player.pos.x, oldY = player.pos.y;
  let wasMoving = false;

  onUpdate(() => {
    const moving = player.pos.x !== oldX || player.pos.y !== oldY;
    oldX = player.pos.x;
    oldY = player.pos.y;

    if (moving && !wasMoving) {
      player.play("run");
    }

    if (!moving && wasMoving) {
      player.stop();
      player.frame = 0;
    }

    wasMoving = moving;
  });
  
  
  player.onCollide("exit", () => {
    playerData.hideInventory();
    playerData.spawnPos = vec2(1150, 150);
    go("desert", ({playerData, gameData}))
  });
  
  
}
