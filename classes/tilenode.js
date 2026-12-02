// Tile constructors, sparse world map, and pipe connectivity.
var TileNode = function(x, y) {
    this.x = x;
    this.y = y;
    this.dug = false;
    this.buildList = [];
    this.pipeNetwork = null;
    this.pipeSource = null;
    this.searchId = 0;
    this.searchGroup = 0;
    this.tileType = "default";
    //gpt credit where it is due, objects can be accessed like dictionaries
    TileNode.tileArr[x + "," + y] = this;
};

TileNode.tileArr = {};
TileNode.baseTile = new TileNode(0, 0);

TileNode.prototype.nextX = function() { //generates on demand if tile does not exist, else O(1) array lookup
    return TileNode.getTile(this.x + 1, this.y);
};

TileNode.prototype.prevX = function() {
    return TileNode.getTile(this.x - 1, this.y);
};

TileNode.prototype.nextY = function() {
    return TileNode.getTile(this.x, this.y + 1);
};

TileNode.prototype.prevY = function() {
    return TileNode.getTile(this.x, this.y - 1);
};

TileNode.getTile = function(x, y) {
    //if null, generate
    return TileNode.tileArr[x + "," + y] ||
        TileNode.generateTile(x, y);
};

TileNode.generateTile = function(x, y) {
    var existing = TileNode.tileArr[[x, y]];
    if (existing)
        return existing; // Never replace a previously generated tile.
    var r = Math.random();

    return r < 0.70
        ? new TileNode(x, y)
        :
        r < 0.90 ? new GuardTile(x, y) :
            r < 0.95 ? new CampTile(x, y) :
                new TownTile(x, y);
};

//instance methods--attached to the prototype

//ok now, handling digging, when a tile is dug, it will be marked as dug, and it will randomly generate what reasoruces the player gets(and the player may or may not strike water as a buildobj so)
TileNode.prototype.dig = function(playerData) {
    if (this.dug)
        return null;
    this.dug = true;
    var resources = ["rope", "battery", "wires", "scrap", "nails", "plastic", "gunpowder", "well"];
    var resource = resources[Math.floor(Math.random() * resources.length)];
    if (resource === "well") {
        this.createWell();
    } else if (playerData) {
        playerData.inv[resource] = (playerData.inv[resource] || 0) + 1;
    }
    if (TileNode.world)
        TileNode.world.observeDig(this);
    return resource;
};

// A well is a structure on any tile, not a separate terrain type.
TileNode.prototype.createWell = function() {
    if (this.buildList.indexOf("well") === -1)
        this.buildList.push("well");
    this.initWell();
    this.updatePipeSource();
};

TileNode.prototype.initWell = function() {
    if (typeof this.wellStock === "number")
        return;
    this.wellCapacity = 30;
    this.wellYield = 1;
    this.wellPumpRate = 3;
    this.wellStock = 3;
};

TileNode.prototype.refillWell = function() {
    this.wellStock = Math.min(this.wellCapacity, this.wellStock + this.wellYield);
};

TileNode.prototype.availableWater = function() {
    return Math.min(this.wellStock, this.wellPumpRate);
};

TileNode.prototype.withdrawWater = function(amount) {
    var liters = Math.min(this.wellStock, Math.max(0, Math.floor(amount)));
    this.wellStock -= liters;
    return liters;
};

TileNode.prototype.collectWater = function(P) {
    if (this.buildList.indexOf("well") === -1)
        return 0;
    this.initWell();
    if (TileNode.world)
        TileNode.world.registerWell(this);
    var liters = this.withdrawWater(3);
    P.inv.water += liters;
    return liters;
};

TileNode.prototype.OnInteract = function() {
    //do nothing for now, but this will be a function that is called when the player interacts with the tile, and it will be overridden by the different tile types, like desert, town, camp, arena, etc.
}

TileNode.PipeNetwork = function() {
    this.parent = this;
    this.rank = 0;
    this.head = null;
    this.tail = null;
    this.wellCount = 0;
    this.sourceCache = null;
};

//holds the root of the pipe network
TileNode.PipeNetwork.prototype.root = function() {
    var N = this;
    while (N.parent !== N) {
        N.parent = N.parent.parent;
        N = N.parent;
    }
    return N;
};

// Only notable tiles are included in this doubly linked list.
TileNode.PipeNetwork.prototype.addSource = function(T) {
    var well = T.buildList.indexOf("well") !== -1;
    if (T.pipeSource) {
        if (well && !T.pipeSource.well) {
            T.pipeSource.well = true;
            this.wellCount++;
        }
        return;
    }
    if (T.tileType !== "town" && !well)
        return;
    var S = { tile: T, well: well, prev: this.tail, next: null };
    if (this.tail)
        this.tail.next = S;
    else
        this.head = S;
    this.tail = S;
    T.pipeSource = S;
    if (well)
        this.wellCount++;
    this.sourceCache = null;
};

TileNode.PipeNetwork.prototype.removeSource = function(T) {
    var S = T.pipeSource;
    if (!S)
        return;
    if (S.prev)
        S.prev.next = S.next;
    else
        this.head = S.next;
    if (S.next)
        S.next.prev = S.prev;
    else
        this.tail = S.prev;
    if (S.well)
        this.wellCount--;
    T.pipeSource = null;
    this.sourceCache = null;
};

// Merge disjoint notable-tile lists by splicing pointers, not copying arrays.
TileNode.PipeNetwork.prototype.merge = function(other) {
    var A = this.root(), B = other.root(), tmp;
    if (A === B)
        return A;
    if (A.rank < B.rank) {
        tmp = A;
        A = B;
        B = tmp;
    }
    if (A.rank === B.rank)
        A.rank++;
    B.parent = A;
    if (B.head) {
        if (A.tail) {
            A.tail.next = B.head;
            B.head.prev = A.tail;
        }
        else
            A.head = B.head;
        A.tail = B.tail;
        A.sourceCache = null;
    }
    A.wellCount += B.wellCount;
    B.head = B.tail = B.sourceCache = null;
    return A;
};

TileNode.PipeNetwork.prototype.getSources = function() {
    if (this.sourceCache !== null)
        return this.sourceCache;
    var arr = [];
    for (var S = this.head; S; S = S.next)
        arr.push(S.tile);
    this.sourceCache = arr;
    return arr;
};
//since sourcelinked is constantly updated, we need to not only attach it to the prototype, but in order to use it motmally we use getters and setters
//in this case get: function(){} is the function required that returns the updated value, by doing it this way you can access sourcelinked directly
Object.defineProperty(TileNode.prototype, "sourceLinked", {
    get: function() {
        return this.pipeNetwork ? this.pipeNetwork.root().getSources() : false;
    }
});

TileNode.prototype.placepipe = function() {
    if (this.pipeNetwork)
        return;
    this.pipeNetwork = new TileNode.PipeNetwork();
    this.pipeNetwork.addSource(this);
    // Generate all four adjacent tiles on placement.
    var neighbors = [this.nextX(), this.prevX(), this.nextY(), this.prevY()];
    for (var i = 0; i < 4; i++) {
        var N = neighbors[i];
        if (N && N.pipeNetwork)
            this.pipeNetwork = this.pipeNetwork.merge(N.pipeNetwork);
    }
    this.pipeDamaged = false;
    this.defense = null;
    if (TileNode.world)
        TileNode.world.registerPipe(this);
};

// Called if a well is discovered after the pipe has already been placed.
TileNode.prototype.updatePipeSource = function() {
    if (TileNode.world && this.buildList.indexOf("well") !== -1)
        TileNode.world.registerWell(this);
    if (this.pipeNetwork)
        this.pipeNetwork.root().addSource(this);
};

TileNode.searchId = 0;

//S;oghtly modified BFS
TileNode.prototype.breakPipe = function() {
    if (!this.pipeNetwork)
        return;
    this.pipeNetwork.root().removeSource(this);
    this.pipeNetwork = null;
    this.defense = null;
    if (TileNode.world)
        TileNode.world.unregisterPipe(this);
    // Every piped tile already has all four adjacent tiles generated.
    var neighbors = [this.nextX(), this.prevX(), this.nextY(), this.prevY()];
    var queue = [], parent = [];
    var id = ++TileNode.searchId;
    var i, j, N, T, A, B;
    // Start one search at each surviving neighbor.
    for (i = 0; i < 4; i++) {
        N = neighbors[i];
        if (!N || !N.pipeNetwork)
            continue;
        N.searchId = id;
        N.searchGroup = queue.length;
        parent.push(queue.length);
        queue.push(N);
    }
    var groups = queue.length;
    if (groups <= 1)
        return; // Removing an endpoint cannot split the network.
    var findGroup = function(g) {
        while (parent[g] !== g)
            g = parent[g];
        return g;
    }
    // Interleave the searches and merge groups whenever they meet.
    for (i = 0; i < queue.length; i++) {
        T = queue[i];
        neighbors = [T.nextX(), T.prevX(), T.nextY(), T.prevY()];
        for (j = 0; j < 4; j++) {
            N = neighbors[j];
            if (!N || !N.pipeNetwork)
                continue;
            if (N.searchId !== id) {
                N.searchId = id;
                N.searchGroup = T.searchGroup;
                queue.push(N);
            } else {
                A = findGroup(T.searchGroup);
                B = findGroup(N.searchGroup);
                if (A === B)
                    continue;
                parent[B] = A;
                if (--groups === 1)
                    return; // All neighbors still connected.
            }
        }
    }
    // A genuine split: each visited pipe belongs to exactly one new graph.
    var networks = [];
    for (i = 0; i < queue.length; i++) {
        T = queue[i];
        A = findGroup(T.searchGroup);
        if (!networks[A])
            networks[A] = new TileNode.PipeNetwork();
        T.pipeNetwork = networks[A];
        T.pipeSource = null;
        networks[A].addSource(T);
    }
};

//tilenode now has a static attached basetile value from which all other tiles are found
//have different tile types, like desert, town, camp, arena, etc. and have them be generated randomly around the player as they move around the map, the main difference will be an Oninteract prototype function which is blank except for if pipes need repairs or easy sleep in the base case, not with special tiles

///child classes

var TownTile = function(x, y) {
    TileNode.call(this, x, y);
    this.tileType = "town";
    this.waterCapacity = 50;
    this.waterStock = 50; // Five full days at 10 L/day.
    this.waterReceived = 0;
    this.waterConsumed = 0;
    this.waterUnmet = 0;
    this.waterLocalSupply = 0;
    this.waterCrisis = false;
    this.createdDay = TileNode.world ? TileNode.world.day : 1;
    if (TileNode.world)
        TileNode.world.registerTown(this);

    //also has a counter for number of wells connected, has to do with flow rate later, but for now, it is mainly a shortcut so we do not have to traverse
    // wellCount is derived from the connected pipe network below.

}
var CampTile = function(x, y) {
    TileNode.call(this, x, y);
    this.tileType = "camp";
    this.OnInteract = function() {
        //   //do camp stuff
    }
}
var GuardTile = function(x, y) {
    TileNode.call(this, x, y);
    this.tileType = "guardpost";
    this.lastTheftDay = 0;
    this.lastBribeDay = 0;
    this.OnInteract = function() {
        //bribery shit and saboge stuff
    }
}

TownTile.prototype = Object.create(TileNode.prototype);
CampTile.prototype = Object.create(TileNode.prototype);
GuardTile.prototype = Object.create(TileNode.prototype);

TownTile.prototype.waterNeed = function() {
    return Math.max(0, this.waterCapacity - this.waterStock);
};

TownTile.prototype.receiveWater = function(amount) {
    var liters = Math.min(this.waterNeed(), Math.max(0, Math.floor(amount)));
    this.waterStock += liters;
    this.waterReceived += liters;
    return liters;
};

TownTile.prototype.consumeWater = function(amount) {
    var liters = Math.min(this.waterStock, amount);
    this.waterStock -= liters;
    this.waterConsumed += liters;
    this.waterUnmet += amount - liters;
};
Object.defineProperty(TownTile.prototype, "wellCount", {
    get: function() {
        return this.pipeNetwork ? this.pipeNetwork.root().wellCount : 0;
    }
});

TownTile.prototype.OnInteract = function() {
    TileNode.prototype.OnInteract.call(this); //call the base class OnInteract function

    //do town stuff, like checking if the town has water or not, and if it does, then allow the player to interact with the town, and if it does not, then do not allow the player to interact with the town
    if (this.wellCount > 0) {
        //town has water, allow interaction
    }
    else {
        //town does not have water, do not allow interaction
    }
}

export { TileNode, TownTile, CampTile, GuardTile };
