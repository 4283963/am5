var Grid = (function () {
  var SIZE = 16;
  var CELL_EMPTY = 0;
  var CELL_TRACK = 1;
  var CELL_MINE = 2;
  var CELL_BASE = 3;

  var DIRECTIONS = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 }
  ];

  function create(minePositions, basePosition) {
    var cells = [];
    for (var y = 0; y < SIZE; y++) {
      cells[y] = [];
      for (var x = 0; x < SIZE; x++) {
        cells[y][x] = CELL_EMPTY;
      }
    }

    var mines = minePositions || [
      { x: 2, y: 2 },
      { x: 13, y: 2 },
      { x: 2, y: 13 }
    ];
    var base = basePosition || { x: 13, y: 13 };

    for (var i = 0; i < mines.length; i++) {
      cells[mines[i].y][mines[i].x] = CELL_MINE;
    }
    cells[base.y][base.x] = CELL_BASE;

    return {
      size: SIZE,
      cells: cells,
      mines: mines,
      base: base
    };
  }

  function inBounds(g, x, y) {
    return x >= 0 && x < g.size && y >= 0 && y < g.size;
  }

  function getCell(g, x, y) {
    if (!inBounds(g, x, y)) return -1;
    return g.cells[y][x];
  }

  function canPlaceTrack(g, x, y) {
    if (!inBounds(g, x, y)) return false;
    var c = g.cells[y][x];
    return c === CELL_EMPTY || c === CELL_TRACK;
  }

  function placeTrack(g, x, y) {
    if (!canPlaceTrack(g, x, y)) return false;
    g.cells[y][x] = CELL_TRACK;
    return true;
  }

  function removeTrack(g, x, y) {
    if (!inBounds(g, x, y)) return false;
    if (g.cells[y][x] !== CELL_TRACK) return false;
    g.cells[y][x] = CELL_EMPTY;
    return true;
  }

  function getNeighbors(g, x, y) {
    var result = [];
    for (var i = 0; i < DIRECTIONS.length; i++) {
      var nx = x + DIRECTIONS[i].dx;
      var ny = y + DIRECTIONS[i].dy;
      if (inBounds(g, nx, ny)) {
        var cell = g.cells[ny][nx];
        if (cell === CELL_TRACK || cell === CELL_MINE || cell === CELL_BASE) {
          result.push({ x: nx, y: ny });
        }
      }
    }
    return result;
  }

  function findPath(g, sx, sy, ex, ey) {
    if (sx === ex && sy === ey) return [{ x: sx, y: sy }];

    var visited = {};
    var queue = [{ x: sx, y: sy, path: [{ x: sx, y: sy }] }];
    visited[sx + ',' + sy] = true;

    while (queue.length > 0) {
      var current = queue.shift();
      var neighbors = getNeighbors(g, current.x, current.y);

      for (var i = 0; i < neighbors.length; i++) {
        var n = neighbors[i];
        var key = n.x + ',' + n.y;
        if (visited[key]) continue;
        visited[key] = true;

        var newPath = current.path.slice();
        newPath.push({ x: n.x, y: n.y });

        if (n.x === ex && n.y === ey) {
          return newPath;
        }

        queue.push({ x: n.x, y: n.y, path: newPath });
      }
    }

    return null;
  }

  function findPathToBase(g, sx, sy) {
    return findPath(g, sx, sy, g.base.x, g.base.y);
  }

  function findPathToNearestMine(g, sx, sy) {
    var bestPath = null;
    for (var i = 0; i < g.mines.length; i++) {
      var path = findPath(g, sx, sy, g.mines[i].x, g.mines[i].y);
      if (path && (!bestPath || path.length < bestPath.length)) {
        bestPath = path;
      }
    }
    return bestPath;
  }

  function isWalkable(g, x, y) {
    if (!inBounds(g, x, y)) return false;
    var c = g.cells[y][x];
    return c === CELL_TRACK || c === CELL_MINE || c === CELL_BASE;
  }

  return {
    SIZE: SIZE,
    CELL_EMPTY: CELL_EMPTY,
    CELL_TRACK: CELL_TRACK,
    CELL_MINE: CELL_MINE,
    CELL_BASE: CELL_BASE,
    DIRECTIONS: DIRECTIONS,
    create: create,
    inBounds: inBounds,
    getCell: getCell,
    canPlaceTrack: canPlaceTrack,
    placeTrack: placeTrack,
    removeTrack: removeTrack,
    getNeighbors: getNeighbors,
    findPath: findPath,
    findPathToBase: findPathToBase,
    findPathToNearestMine: findPathToNearestMine,
    isWalkable: isWalkable
  };
})();
