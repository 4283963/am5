var Game = (function () {
  var CELL_SIZE = 40;
  var CANVAS_SIZE = 640;

  var canvas, ctx;
  var grid;
  var miners = [];
  var baseHP = 100;
  var oreDelivered = 0;
  var currentTool = 'track';
  var isMouseDown = false;
  var gameOver = false;
  var toastTimer = 0;
  var starField = [];
  var frameCount = 0;

  function init() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');

    grid = Grid.create();

    _generateStars();
    _bindEvents();
    _updatePanel();
    _loop();
  }

  function _generateStars() {
    starField = [];
    for (var i = 0; i < 120; i++) {
      starField.push({
        x: Math.random() * CANVAS_SIZE,
        y: Math.random() * CANVAS_SIZE,
        r: Math.random() * 1.5 + 0.3,
        brightness: Math.random() * 0.5 + 0.3,
        twinkleSpeed: Math.random() * 0.02 + 0.005
      });
    }
  }

  function _bindEvents() {
    canvas.addEventListener('mousedown', function (e) {
      if (gameOver) return;
      isMouseDown = true;
      _handleCanvasInput(e);
    });
    canvas.addEventListener('mousemove', function (e) {
      if (!isMouseDown || gameOver) return;
      if (currentTool === 'miner') return;
      _handleCanvasInput(e);
    });
    canvas.addEventListener('mouseup', function () { isMouseDown = false; });
    canvas.addEventListener('mouseleave', function () { isMouseDown = false; });

    document.addEventListener('keydown', function (e) {
      if (e.key === '1') _setTool('track');
      else if (e.key === '2') _setTool('erase');
      else if (e.key === '3') _setTool('miner');
    });

    var toolBtns = document.querySelectorAll('.tool-btn');
    toolBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        _setTool(btn.getAttribute('data-tool'));
      });
    });

    document.getElementById('restart-btn').addEventListener('click', function () {
      _restart();
    });
  }

  function _setTool(tool) {
    currentTool = tool;
    var toolBtns = document.querySelectorAll('.tool-btn');
    toolBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-tool') === tool);
    });
  }

  function _handleCanvasInput(e) {
    var rect = canvas.getBoundingClientRect();
    var mx = e.clientX - rect.left;
    var my = e.clientY - rect.top;
    var gx = Math.floor(mx / CELL_SIZE);
    var gy = Math.floor(my / CELL_SIZE);

    if (!Grid.inBounds(grid, gx, gy)) return;

    switch (currentTool) {
      case 'track':
        if (Grid.canPlaceTrack(grid, gx, gy)) {
          Grid.placeTrack(grid, gx, gy);
          _repathAllMiners();
        }
        break;
      case 'erase':
        if (Grid.removeTrack(grid, gx, gy)) {
          _repathAllMiners();
        }
        break;
      case 'miner':
        _deployMiner(gx, gy);
        break;
    }
  }

  function _deployMiner(gx, gy) {
    var cell = Grid.getCell(grid, gx, gy);
    if (cell !== Grid.CELL_TRACK && cell !== Grid.CELL_MINE && cell !== Grid.CELL_BASE) {
      _showToast('矿车只能部署在轨道上');
      return;
    }

    for (var i = 0; i < miners.length; i++) {
      if (miners[i].gridX === gx && miners[i].gridY === gy) {
        _showToast('该位置已有矿车');
        return;
      }
    }

    var miner = Miner.create(gx, gy);
    miners.push(miner);
    _updatePanel();
  }

  function _repathAllMiners() {
    for (var i = 0; i < miners.length; i++) {
      var m = miners[i];
      if (m.state === Miner.STATE_DRIVING) {
        var currentPath = m.path;
        if (currentPath && m.pathIndex < currentPath.length) {
          var stillValid = true;
          for (var j = m.pathIndex; j < currentPath.length; j++) {
            if (!Grid.isWalkable(grid, currentPath[j].x, currentPath[j].y)) {
              stillValid = false;
              break;
            }
          }
          if (stillValid) continue;
        }
        m.state = Miner.STATE_WAITING;
        m.path = [];
        m.pathIndex = 0;
      }
    }
  }

  function _showToast(text) {
    toastText = text;
    toastTimer = 90;
    var el = document.getElementById('toast');
    el.textContent = text;
    el.classList.add('show');
  }

  function _hideToast() {
    var el = document.getElementById('toast');
    el.classList.remove('show');
  }

  function _updatePanel() {
    document.getElementById('hp-val').textContent = baseHP;
    document.getElementById('ore-val').textContent = oreDelivered;
    document.getElementById('miners-val').textContent = miners.length;
  }

  function _restart() {
    grid = Grid.create();
    miners = [];
    baseHP = 100;
    oreDelivered = 0;
    gameOver = false;
    frameCount = 0;
    document.getElementById('game-over-overlay').classList.remove('show');
    _updatePanel();
  }

  function _update() {
    if (gameOver) return;
    frameCount++;

    if (toastTimer > 0) {
      toastTimer--;
      if (toastTimer <= 0) _hideToast();
    }

    for (var i = 0; i < miners.length; i++) {
      var delivered = Miner.update(miners[i], grid);
      if (delivered === true) {
        oreDelivered++;
      }
    }

    for (var i = 0; i < miners.length; i++) {
      for (var j = i + 1; j < miners.length; j++) {
        if (Miner.checkCollision(miners[i], miners[j])) {
          var damage = Miner.handleCollision(miners[i], miners[j]);
          baseHP -= damage;
          _showToast('矿车碰撞! 基地 -' + damage + ' HP');
          _updatePanel();

          if (baseHP <= 0) {
            baseHP = 0;
            gameOver = true;
            document.getElementById('final-score').textContent = '运送矿石: ' + oreDelivered;
            document.getElementById('game-over-overlay').classList.add('show');
            _updatePanel();
          }
        }
      }
    }
  }

  function _render() {
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    _drawBackground();
    _drawGrid();
    _drawCells();
    _drawMiners();
  }

  function _drawBackground() {
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    for (var i = 0; i < starField.length; i++) {
      var s = starField[i];
      var twinkle = Math.sin(frameCount * s.twinkleSpeed) * 0.3 + s.brightness;
      ctx.fillStyle = 'rgba(200, 200, 255, ' + Math.max(0.1, twinkle) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function _drawGrid() {
    ctx.strokeStyle = 'rgba(40, 40, 80, 0.4)';
    ctx.lineWidth = 0.5;

    for (var i = 0; i <= Grid.SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, CANVAS_SIZE);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(CANVAS_SIZE, i * CELL_SIZE);
      ctx.stroke();
    }
  }

  function _drawCells() {
    for (var y = 0; y < Grid.SIZE; y++) {
      for (var x = 0; x < Grid.SIZE; x++) {
        var cell = grid.cells[y][x];
        var px = x * CELL_SIZE;
        var py = y * CELL_SIZE;

        switch (cell) {
          case Grid.CELL_TRACK:
            _drawTrack(x, y, px, py);
            break;
          case Grid.CELL_MINE:
            _drawMine(x, y, px, py);
            break;
          case Grid.CELL_BASE:
            _drawBase(x, y, px, py);
            break;
        }
      }
    }
  }

  function _drawTrack(gx, gy, px, py) {
    var neighbors = Grid.getNeighbors(grid, gx, gy);

    ctx.fillStyle = '#1a1a3a';
    ctx.fillRect(px + 4, py + 4, CELL_SIZE - 8, CELL_SIZE - 8);

    ctx.strokeStyle = '#4a4a8c';
    ctx.lineWidth = 3;

    var cx = px + CELL_SIZE / 2;
    var cy = py + CELL_SIZE / 2;

    for (var i = 0; i < neighbors.length; i++) {
      var nx = neighbors[i].x;
      var ny = neighbors[i].y;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nx * CELL_SIZE + CELL_SIZE / 2, ny * CELL_SIZE + CELL_SIZE / 2);
      ctx.stroke();
    }

    if (neighbors.length === 0) {
      ctx.fillStyle = '#4a4a8c';
      ctx.fillRect(px + 12, py + 12, CELL_SIZE - 24, CELL_SIZE - 24);
    }

    ctx.strokeStyle = '#2a2a5a';
    ctx.lineWidth = 1;
    var railOffset = 5;
    for (var i = 0; i < neighbors.length; i++) {
      var nx = neighbors[i].x;
      var ny = neighbors[i].y;
      var ncx = nx * CELL_SIZE + CELL_SIZE / 2;
      var ncy = ny * CELL_SIZE + CELL_SIZE / 2;

      if (nx !== gx) {
        var startX = nx > gx ? cx : cx;
        var endX = nx > gx ? ncx : ncx;
        ctx.beginPath();
        ctx.moveTo(startX, cy - railOffset);
        ctx.lineTo(endX, ncy - railOffset);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(startX, cy + railOffset);
        ctx.lineTo(endX, ncy + railOffset);
        ctx.stroke();
      } else {
        var startY = ny > gy ? cy : cy;
        var endY = ny > gy ? ncy : ncy;
        ctx.beginPath();
        ctx.moveTo(cx - railOffset, startY);
        ctx.lineTo(ncx - railOffset, endY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + railOffset, startY);
        ctx.lineTo(ncx + railOffset, endY);
        ctx.stroke();
      }
    }
  }

  function _drawMine(gx, gy, px, py) {
    var neighbors = Grid.getNeighbors(grid, gx, gy);
    if (neighbors.length > 0) {
      _drawTrack(gx, gy, px, py);
    }

    var pulse = Math.sin(frameCount * 0.05) * 0.3 + 0.7;

    ctx.fillStyle = 'rgba(255, 180, 50, ' + (pulse * 0.3) + ')';
    ctx.beginPath();
    ctx.arc(px + CELL_SIZE / 2, py + CELL_SIZE / 2, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffaa22';
    ctx.beginPath();
    ctx.arc(px + CELL_SIZE / 2, py + CELL_SIZE / 2, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0a0a1a';
    ctx.font = 'bold 12px Courier New';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', px + CELL_SIZE / 2, py + CELL_SIZE / 2 + 1);

    for (var i = 0; i < 4; i++) {
      var angle = (frameCount * 0.02) + (i * Math.PI / 2);
      var sx = px + CELL_SIZE / 2 + Math.cos(angle) * 16;
      var sy = py + CELL_SIZE / 2 + Math.sin(angle) * 16;
      ctx.fillStyle = 'rgba(255, 200, 50, ' + (pulse * 0.6) + ')';
      ctx.beginPath();
      ctx.arc(sx, sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function _drawBase(gx, gy, px, py) {
    var neighbors = Grid.getNeighbors(grid, gx, gy);
    if (neighbors.length > 0) {
      _drawTrack(gx, gy, px, py);
    }

    var shieldPulse = Math.sin(frameCount * 0.03) * 0.2 + 0.4;
    ctx.strokeStyle = 'rgba(100, 100, 255, ' + shieldPulse + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px + CELL_SIZE / 2, py + CELL_SIZE / 2, 18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#3333aa';
    ctx.fillRect(px + 8, py + 8, CELL_SIZE - 16, CELL_SIZE - 16);

    ctx.strokeStyle = '#5555cc';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 8, py + 8, CELL_SIZE - 16, CELL_SIZE - 16);

    ctx.fillStyle = '#aaaaff';
    ctx.font = 'bold 12px Courier New';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('B', px + CELL_SIZE / 2, py + CELL_SIZE / 2 + 1);

    var hpRatio = baseHP / 100;
    var barW = CELL_SIZE - 8;
    var barH = 4;
    var barX = px + 4;
    var barY = py + CELL_SIZE - 6;

    ctx.fillStyle = '#1a1a2a';
    ctx.fillRect(barX, barY, barW, barH);

    var hpColor = hpRatio > 0.5 ? '#44cc44' : hpRatio > 0.25 ? '#cccc44' : '#cc4444';
    ctx.fillStyle = hpColor;
    ctx.fillRect(barX, barY, barW * hpRatio, barH);
  }

  function _drawMiners() {
    for (var i = 0; i < miners.length; i++) {
      _drawMiner(miners[i]);
    }
  }

  function _drawMiner(m) {
    var x = m.pixelX;
    var y = m.pixelY;

    ctx.save();
    ctx.translate(x, y);

    var angle = 0;
    switch (m.direction) {
      case 0: angle = -Math.PI / 2; break;
      case 1: angle = 0; break;
      case 2: angle = Math.PI / 2; break;
      case 3: angle = Math.PI; break;
    }
    ctx.rotate(angle);

    ctx.fillStyle = m.collisionCooldown > 0 ? '#ff4444' : m.color;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();

    var cargoPercent = Miner.getCargoPercent(m);
    if (cargoPercent > 0) {
      var orePulse = Math.sin(frameCount * 0.1) * 0.3 + 0.7;
      ctx.fillStyle = 'rgba(255, 200, 50, ' + orePulse + ')';
      ctx.beginPath();
      ctx.arc(x, y - 10, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffcc00';
      ctx.beginPath();
      ctx.arc(x, y - 10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    var cargoBarW = 20;
    var cargoBarH = 4;
    var cargoBarX = x - cargoBarW / 2;
    var cargoBarY = y - 20;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(cargoBarX - 1, cargoBarY - 1, cargoBarW + 2, cargoBarH + 2);

    var cargoColor;
    if (cargoPercent >= 1.0) {
      cargoColor = '#ffcc00';
    } else if (cargoPercent > 0.5) {
      cargoColor = '#ffaa44';
    } else if (cargoPercent > 0) {
      cargoColor = '#88ccff';
    } else {
      cargoColor = '#444466';
    }
    ctx.fillStyle = cargoColor;
    ctx.fillRect(cargoBarX, cargoBarY, cargoBarW * cargoPercent, cargoBarH);

    if (m.state === Miner.STATE_LOADING || m.state === Miner.STATE_UNLOADING) {
      var maxTime = m.state === Miner.STATE_LOADING ? 60 : 40;
      var progress = 1 - (m.timer / maxTime);
      var barW = 20;
      var barH = 3;
      var barX = x - barW / 2;
      var barY = y + 12;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

      var barColor = m.state === Miner.STATE_LOADING ? '#ffaa22' : '#44aaff';
      ctx.fillStyle = barColor;
      ctx.fillRect(barX, barY, barW * progress, barH);
    }

    if (m.state === Miner.STATE_WAITING) {
      var qPulse = Math.sin(frameCount * 0.08) * 0.4 + 0.6;
      ctx.fillStyle = 'rgba(255, 100, 100, ' + qPulse + ')';
      ctx.font = 'bold 10px Courier New';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', x, y - 12);
    }
  }

  function _loop() {
    _update();
    _render();
    requestAnimationFrame(_loop);
  }

  return { init: init };
})();

window.addEventListener('load', function () {
  Game.init();
});
