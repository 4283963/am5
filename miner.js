var Miner = (function () {
  var STATE_DRIVING = 'driving';
  var STATE_LOADING = 'loading';
  var STATE_UNLOADING = 'unloading';
  var STATE_WAITING = 'waiting';

  var MAX_SPEED = 2.0;
  var MIN_SPEED = 0.8;
  var LOAD_TIME = 60;
  var UNLOAD_TIME = 40;
  var COLLISION_DAMAGE = 10;

  var idCounter = 0;

  function create(gridX, gridY) {
    idCounter++;
    return {
      id: idCounter,
      state: STATE_WAITING,
      gridX: gridX,
      gridY: gridY,
      pixelX: gridX * 40 + 20,
      pixelY: gridY * 40 + 20,
      targetX: gridX,
      targetY: gridY,
      path: [],
      pathIndex: 0,
      cargo: 0.0,
      timer: 0,
      direction: 0,
      color: _randomColor(),
      collisionCooldown: 0,
      stuckCounter: 0,
      lastGridX: gridX,
      lastGridY: gridY
    };
  }

  function _randomColor() {
    var colors = ['#44ccff', '#ff8844', '#44ff88', '#ff44aa', '#aabb44', '#aa44ff'];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  function getCurrentSpeed(miner) {
    var speedRange = MAX_SPEED - MIN_SPEED;
    return MAX_SPEED - (speedRange * miner.cargo);
  }

  function getCargoPercent(miner) {
    return miner.cargo;
  }

  function assignPath(miner, path, grid) {
    if (!path || path.length < 2 || !grid) {
      miner.state = STATE_WAITING;
      miner.path = [];
      miner.pathIndex = 0;
      return;
    }

    var isValid = _validatePath(path, grid);
    if (!isValid) {
      miner.state = STATE_WAITING;
      miner.path = [];
      miner.pathIndex = 0;
      return;
    }

    miner.path = path;
    miner.pathIndex = 1;
    miner.state = STATE_DRIVING;
    miner.targetX = path[1].x;
    miner.targetY = path[1].y;
    miner.stuckCounter = 0;
  }

  function _validatePath(path, grid) {
    for (var i = 0; i < path.length - 1; i++) {
      var from = path[i];
      var to = path[i + 1];
      if (!_canMoveTo(from.x, from.y, to.x, to.y, grid)) {
        return false;
      }
    }
    return true;
  }

  function update(miner, grid) {
    if (miner.collisionCooldown > 0) miner.collisionCooldown--;

    switch (miner.state) {
      case STATE_DRIVING:
        _updateDriving(miner, grid);
        break;
      case STATE_LOADING:
        _updateLoading(miner, grid);
        break;
      case STATE_UNLOADING:
        return _updateUnloading(miner, grid);
      case STATE_WAITING:
        _updateWaiting(miner, grid);
        break;
    }
    return false;
  }

  function _updateDriving(miner, grid) {
    var targetPX = miner.targetX * 40 + 20;
    var targetPY = miner.targetY * 40 + 20;
    var currentSpeed = getCurrentSpeed(miner);

    var dx = targetPX - miner.pixelX;
    var dy = targetPY - miner.pixelY;
    var dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < currentSpeed) {
      miner.pixelX = targetPX;
      miner.pixelY = targetPY;
      miner.gridX = miner.targetX;
      miner.gridY = miner.targetY;

      if (miner.gridX === miner.lastGridX && miner.gridY === miner.lastGridY) {
        miner.stuckCounter++;
        if (miner.stuckCounter > 10) {
          _repath(miner, grid);
          return;
        }
      } else {
        miner.stuckCounter = 0;
        miner.lastGridX = miner.gridX;
        miner.lastGridY = miner.gridY;
      }

      var cellType = Grid.getCell(grid, miner.gridX, miner.gridY);

      if (cellType === Grid.CELL_MINE && miner.cargo < 1.0) {
        miner.state = STATE_LOADING;
        miner.timer = LOAD_TIME;
        return;
      }

      if (cellType === Grid.CELL_BASE && miner.cargo > 0.0) {
        miner.state = STATE_UNLOADING;
        miner.timer = UNLOAD_TIME;
        return;
      }

      miner.pathIndex++;
      if (miner.pathIndex < miner.path.length && miner.path.length > 0) {
        var nextStep = miner.path[miner.pathIndex];
        if (nextStep === undefined) {
          _repath(miner, grid);
          return;
        }

        var canMove = _canMoveTo(miner.gridX, miner.gridY, nextStep.x, nextStep.y, grid);
        if (!canMove) {
          _repath(miner, grid);
          return;
        }

        miner.targetX = nextStep.x;
        miner.targetY = nextStep.y;
        _updateDirection(miner, miner.gridX, miner.gridY, miner.targetX, miner.targetY);
      } else {
        _repath(miner, grid);
      }
    } else {
      miner.pixelX += (dx / dist) * currentSpeed;
      miner.pixelY += (dy / dist) * currentSpeed;
      _updateDirection(miner, miner.gridX, miner.gridY, miner.targetX, miner.targetY);
    }
  }

  function _canMoveTo(fromX, fromY, toX, toY, grid) {
    if (!Grid.inBounds(grid, toX, toY)) return false;
    if (!Grid.isWalkable(grid, toX, toY)) return false;

    var neighbors = Grid.getNeighbors(grid, fromX, fromY);
    for (var i = 0; i < neighbors.length; i++) {
      if (neighbors[i].x === toX && neighbors[i].y === toY) {
        return true;
      }
    }
    return false;
  }

  function _updateDirection(miner, fromX, fromY, toX, toY) {
    if (toX > fromX) {
      miner.direction = 1;
    } else if (toX < fromX) {
      miner.direction = 3;
    } else if (toY > fromY) {
      miner.direction = 2;
    } else if (toY < fromY) {
      miner.direction = 0;
    }
  }

  function _updateLoading(miner, grid) {
    miner.timer--;
    var progress = 1.0 - (miner.timer / LOAD_TIME);
    miner.cargo = Math.min(1.0, progress);
    if (miner.timer <= 0) {
      miner.cargo = 1.0;
      var path = Grid.findPathToBase(grid, miner.gridX, miner.gridY);
      if (path) {
        assignPath(miner, path, grid);
      } else {
        miner.state = STATE_WAITING;
      }
    }
  }

  function _updateUnloading(miner, grid) {
    miner.timer--;
    var progress = miner.timer / UNLOAD_TIME;
    miner.cargo = Math.max(0.0, progress);
    if (miner.timer <= 0) {
      miner.cargo = 0.0;
      var delivered = true;
      var path = Grid.findPathToNearestMine(grid, miner.gridX, miner.gridY);
      if (path) {
        assignPath(miner, path, grid);
      } else {
        miner.state = STATE_WAITING;
      }
      return delivered;
    }
    return false;
  }

  function _updateWaiting(miner, grid) {
    if (miner.cargo > 0.0) {
      var path = Grid.findPathToBase(grid, miner.gridX, miner.gridY);
      if (path) assignPath(miner, path, grid);
    } else {
      var path = Grid.findPathToNearestMine(grid, miner.gridX, miner.gridY);
      if (path) assignPath(miner, path, grid);
    }
  }

  function _repath(miner, grid) {
    if (miner.cargo > 0.0) {
      var path = Grid.findPathToBase(grid, miner.gridX, miner.gridY);
      if (path) {
        assignPath(miner, path, grid);
      } else {
        miner.state = STATE_WAITING;
      }
    } else {
      var path = Grid.findPathToNearestMine(grid, miner.gridX, miner.gridY);
      if (path) {
        assignPath(miner, path, grid);
      } else {
        miner.state = STATE_WAITING;
      }
    }
  }

  function checkCollision(a, b) {
    if (a.id === b.id) return false;
    if (a.collisionCooldown > 0 || b.collisionCooldown > 0) return false;
    if (a.state === STATE_LOADING || a.state === STATE_UNLOADING) return false;
    if (b.state === STATE_LOADING || b.state === STATE_UNLOADING) return false;

    var dx = a.pixelX - b.pixelX;
    var dy = a.pixelY - b.pixelY;
    var dist = Math.sqrt(dx * dx + dy * dy);

    return dist < 18;
  }

  function handleCollision(a, b) {
    a.collisionCooldown = 30;
    b.collisionCooldown = 30;

    a.state = STATE_WAITING;
    a.path = [];
    a.pathIndex = 0;
    b.state = STATE_WAITING;
    b.path = [];
    b.pathIndex = 0;

    return COLLISION_DAMAGE;
  }

  return {
    STATE_DRIVING: STATE_DRIVING,
    STATE_LOADING: STATE_LOADING,
    STATE_UNLOADING: STATE_UNLOADING,
    STATE_WAITING: STATE_WAITING,
    COLLISION_DAMAGE: COLLISION_DAMAGE,
    create: create,
    assignPath: assignPath,
    update: update,
    checkCollision: checkCollision,
    handleCollision: handleCollision,
    getCargoPercent: getCargoPercent,
    getCurrentSpeed: getCurrentSpeed
  };
})();
