import * as desert from "../scenes/desert.js";
import * as town from "../scenes/town.js";
import * as camp from "../scenes/camp.js";
import * as arena from "../scenes/arena.js";
import * as testGrid from "../scenes/testgrid.js";
import { PlayerData } from "../classes/player-data.js";
import { GameData } from "../classes/game-data.js";
import { TileNode, TownTile, CampTile } from "../classes/tilenode.js";
import { init } from "./init.js";

window.addEventListener("load", function(){
    init();
    var playerData = new PlayerData();
    var gameData = new GameData();
    // Set the world before make() generates the authored spawn tiles.
    TileNode.world = gameData;

    desert.make({TileNode:TileNode, TownTile:TownTile, CampTile:CampTile});
    town.make();
    camp.make();
    arena.make();
    testGrid.make();

    playerData.spawnPos = vec2(width()/2,height()/2);
    go("desert", {playerData:playerData, gameData:gameData});
});
