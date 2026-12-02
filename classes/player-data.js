export class PlayerData {
  constructor() {
    this.spawnPos = vec2(width() / 2, height() / 2);
    this.gameObj = null;
    
    this.health = 100;
    this.money = 100;
    this.standingOnExit = false;
    
    this.inv = {
      // Crafting items
      "rope": 0,
      "battery": 0,
      "wires": 0,
      "scrap": 0,
      "plastic": 0,
      "nails": 0,
      "gunpowder": 0,
      
      // Turrets
      "turretA": 0, 
      "turretB": 0,
      "turretC": 0,
      
      // Traps
      "trapA": 0,
      "trapB": 0,
      "trapC": 0,
      
      // Water
      "water": 0, // liters
    };
    
    
  }
  
  // Check the entire recipe first so a failed craft never spends supplies.
  craft(itemName, recipe) {
    const materials = Object.entries(recipe);
    if(materials.some(([name, count]) => (this.inv[name] || 0) < count)) return false;
    for(const [name, count] of materials) this.inv[name] -= count;
    this.inv[itemName] = (this.inv[itemName] || 0) + 1;
    return true;
  }

  makePlayer(newScale = vec2(0.13)) {
    if(this.gameObj && this.gameObj.exists()) {
      this.gameObj.pos = this.spawnPos;
      this.gameObj.scale = newScale;
      return this.gameObj;
    }
    // KAPLAY clears scene objects and their input handlers on transition.
    this.gameObj = add([
      sprite("player"),
      pos(this.spawnPos),
      anchor("center"),
      scale(newScale),
      area(),
      body(),
      z(10),
      "player"
    ]);
    
    return this.gameObj;
  }
  
  
  showInventory(toggle = true) {
    const existingInventory = get("inventory")[0];
    
    if(existingInventory && existingInventory.exists()) {
      if(toggle) this.hideInventory();
      return;
    }
    
    const invScreen = add([
      rect(width() / 2 - 150, height() - 400, { radius: 50 }),
      pos(100, 200),
      
      color(rgb(120, 120, 120)),
      outline(4, { color: BLACK }),
      opacity(0.9),
      z(1000000),
      fixed(),
      
      "inventory"
    ]);
    
    invScreen.add([
      text("Inventory"),
      pos(40, 25)
    ])
    
    // ITEMS
    const itemsArr = ["rope", "battery", "scrap", "wires", "nails", "gunpowder"];
    const scalesArr = [0.2, 0.15, 0.15, 0.12, 0.08, 0.1];
    const itemsLabel = invScreen.add([
      text("Items", { size: 30 }),
      pos(50, 90)
    ]);
    // Items list row 1
    for(let i = 0; i < 3; i++) {
      const itemContainer = invScreen.add(
        this.makeItemContainer(vec2(100 + 125 * i, 175), itemsArr[i], scalesArr[i]));
    } // End items row 1
    // Items list row 2
    for(let i = 3; i < 6; i++) {
      const itemContainer = invScreen.add(
        this.makeItemContainer(vec2(100 + 125 * (i - 3), 300), itemsArr[i], scalesArr[i]));

    } // End row 2
    
    // Turrets
    const turretsLabel = invScreen.add([
      text("Turrets", { size: 30 }),
      pos(50, 390)
    ]);
    
    const turretsArr = ["turretA", "turretB", "turretC"];
   
    for(let i = 0; i < turretsArr.length; i++) {
      const turretContainer = invScreen.add(
      this.makeTurretContainer(vec2(100 + 125 * i, 475), turretsArr[i]));
    }
    
    
    // Traps
    const trapsLabel = invScreen.add([
      text("Traps", { size: 30 }),
      pos(50, 560)
    ]);
    
    const trapsArr = ["trapA", "trapB", "trapC"];
    for(let i = 0; i < trapsArr.length; i++) {
      const trapContainer = invScreen.add(
        this.makeTrapContainer(vec2(100 + 125 * i, 650), trapsArr[i]))
    }
    
    // Water tank and extra crafting material.
    invScreen.add([text("Water: " + this.inv.water + " L | Plastic: " + this.inv.plastic, { size: 24 }), pos(45, 740)]);
    
  }
  
  makeItemContainer(containerPos, itemName, scaleVal = 1) {
    
    const newContainer = this.makeContainer(containerPos);

    const itemSprite = newContainer.add([
      sprite(itemName),
      scale(scaleVal),
      pos(0, 0),
      anchor("center"),
      z(0),
    ]);
    
    this.addCount(newContainer, itemName);
    return newContainer;
  }
  
  makeTurretContainer(containerPos, turretName) {
    const newContainer = this.makeContainer(containerPos);
    
    const turretSprite = newContainer.add([
      rect(70, 70, { radius: 16 }),
      color(rgb(42, 112, 135)),
      anchor("center"),
    ]);
    turretSprite.color = {turretA: rgb(42, 112, 135), turretB: rgb(42, 135, 42), turretC: rgb(135, 42, 42)}[turretName];
    newContainer.add([text(turretName.slice(-1), {size: 24}), anchor("center"), color(WHITE)]);
    
    this.addCount(newContainer, turretName);
    
    return newContainer;
    
  }
  
  makeTrapContainer(containerPos, trapName) {
    const newContainer = this.makeContainer(containerPos);
    
    const trapColors = {trapA: rgb(100, 100, 100), trapB: rgb(130, 37, 23), trapC: rgb(72, 130, 118)};
    newContainer.add([circle(28), anchor("center"), color(trapColors[trapName])]);
    newContainer.add([text(trapName.slice(-1), {size: 24}), anchor("center"), color(WHITE)]);
    
    this.addCount(newContainer, trapName);
    
    return newContainer;
  }

  addCount(container, itemName) {
    const count = container.get("count")[0].add([
      text(String(this.inv[itemName]), { size: 25 }),
      anchor("center"),
      pos(0, 0)
    ]);
    count.onUpdate(() => {
      const quantity = String(this.inv[itemName]);
      if(count.text !== quantity) count.text = quantity;
    });
  }
  
  makeContainer(containerPos) {
    const newContainer = make([
      rect(100, 100, { radius: 5 }),
      pos(containerPos),
      anchor("center"),

      color(rgb(120, 120, 120)),
      outline(3, { color: BLACK }),

    ]);
    
    const itemCount = newContainer.add([
      circle(20),
      pos(45, 45),
      anchor("center"),
      z(1),

      color(rgb(120, 120, 120)),
      outline(2, { color: BLACK }),

      "count"
    ]);

      
    return newContainer;
  }
  
  hideInventory() {
    const invScreen = get("inventory")[0];
    
    if(invScreen && invScreen.exists()) {
      destroy(invScreen)
    }
    
  }
}
