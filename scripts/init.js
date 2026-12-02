export function init() {
  kaplay({
    // button setup

    buttons: {
      moveUp: {
        keyboard: ["up", "w"],
        gamepad: ["dpad-up"],
      },
      moveDown: {
        keyboard: ["down", "s"],
        gamepad: ["dpad-down"],
      },
      moveLeft: {
        keyboard: ["left", "a"],
        gamepad: ["dpad-left"],
      },
      moveRight: {
        keyboard: ["right", "d"],
        gamepad: ["dpad-right"],
      },
      placeTurret: { keyboard: ["f"], gamepad: ["rtrigger"] },
      inventory: { keyboard: ["e", "i"], gamepad: ["start"] },
      dig: { keyboard: ["q"], gamepad: ["west"] },
      pipe: { keyboard: ["p"], gamepad: ["east"] },
      water: { keyboard: ["v"], gamepad: ["south"] },
      rest: { keyboard: ["n"], gamepad: ["north"] },
      market: { keyboard: ["m"], gamepad: ["rshoulder"] },
      grid: { keyboard: ["g"], gamepad: ["select"] },
      defend: { keyboard: ["f"], gamepad: ["rtrigger"] },
      informant: { keyboard: ["b"], gamepad: ["south"] },
      steal: { keyboard: ["q"], gamepad: ["west"] },
      confirm: { keyboard: ["enter"], gamepad: ["south"] },
      back: { keyboard: ["escape"], gamepad: ["east"] },
      previousDefense: { keyboard: ["z"], gamepad: ["lshoulder"] },
      nextDefense: { keyboard: ["x"], gamepad: ["rshoulder"] },
      attack: { keyboard: ["space"], gamepad: ["west"] },
      craftTrap: { keyboard: ["t"], gamepad: ["ltrigger"] },
    },
    
    // Canvas
    focus: false,
    width: 1500, height: 1200,
    stretch: true,
    letterbox: true
    
  });
  
  loadSprites();
  
}

function loadSprites() {
  // Characters
  loadSprite("player", "assets/sprites/characters/player_running_sprite.png", {
    sliceX: 4,
    sliceY: 1,

    anims: {
      run: {
        from: 0,
        to: 3,
        loop: true
      }
    }
  });
  loadSprite("guard", "assets/sprites/characters/guard.png");
  
  // Items
  loadSprite("rope", "assets/sprites/items/rope.png");
  loadSprite("battery", "assets/sprites/items/battery.png");
  loadSprite("scrap", "assets/sprites/items/scrap.png");
  loadSprite("wires", "assets/sprites/items/wires.png"); // TODO: PLACEHOLDER
  loadSprite("nails", "assets/sprites/items/nails.png"); // TODO: PLACEHOLDER
  loadSprite("plastic", "assets/sprites/items/plastic.png"); // TODO: PLACEHOLDER
  loadSprite("plastic", "assets/sprites/items/plastic.png");
  loadSprite("gunpowder", "assets/sprites/items/gunpowder.png")
  
  // Environment
  loadSprite("cactus", "assets/sprites/environment/cactus.png");
  loadSprite("campfire", "assets/sprites/environment/campfire.png");
  loadSprite("tent", "assets/sprites/environment/tent.png");
  loadSprite("town", "assets/sprites/environment/town.png");
  loadSprite("camp", "assets/sprites/environment/camp.png");
  loadSprite("workbench", "assets/sprites/environment/workbench.png")
  
  loadSound("wind", "assets/sounds/wind_sfx.mp3");
  loadSound("walk", "assets/sounds/sand_walk_sfx.mp3");
}


