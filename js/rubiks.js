AFRAME.registerComponent('rubiks-cube', {
  schema: {
    cubieSize: { type: 'number', default: 0.95 },
    gap: { type: 'number', default: 0.06 },
    turnDuration: { type: 'number', default: 240 }
  },

  init: function () {
    this.step = this.data.cubieSize + this.data.gap;
    this.cubies = [];
    this.queue = [];
    this.turning = false;
    this._resetAfterTurn = false;

    this.pivotEl = document.createElement('a-entity');
    this.el.appendChild(this.pivotEl);

    this._buildCube();
  },

  _buildCube: function () {
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const cubie = this._makeCubie(x, y, z);
          this.el.appendChild(cubie);
          this.cubies.push(cubie);
        }
      }
    }
  },

  _makeCubie: function (lx, ly, lz) {
    const cubie = document.createElement('a-entity');

    cubie.dataset.lx = String(lx);
    cubie.dataset.ly = String(ly);
    cubie.dataset.lz = String(lz);
    cubie.__home = { lx, ly, lz };

    const body = document.createElement('a-box');
    body.setAttribute('width', this.data.cubieSize);
    body.setAttribute('height', this.data.cubieSize);
    body.setAttribute('depth', this.data.cubieSize);
    body.setAttribute('color', '#111');
    cubie.appendChild(body);

    const stickerSize = this.data.cubieSize * 0.88;
    const o = this.data.cubieSize / 2 + 0.01;

    const COLORS = {
      U: '#ffffff',
      D: '#ffd500',
      F: '#00a650',
      B: '#0046ad',
      R: '#b71234',
      L: '#ff5800'
    };

    const addSticker = (pos, rot, color) => {
      const p = document.createElement('a-plane');
      p.setAttribute('width', stickerSize);
      p.setAttribute('height', stickerSize);
      p.setAttribute('position', pos);
      p.setAttribute('rotation', rot);
      p.setAttribute('material', `color: ${color}; roughness: 0.4; metalness: 0;`);
      cubie.appendChild(p);
    };

    if (lx === 1) addSticker(`${o} 0 0`, '0 90 0', COLORS.R);
    if (lx === -1) addSticker(`${-o} 0 0`, '0 -90 0', COLORS.L);
    if (ly === 1) addSticker(`0 ${o} 0`, '-90 0 0', COLORS.U);
    if (ly === -1) addSticker(`0 ${-o} 0`, '90 0 0', COLORS.D);
    if (lz === 1) addSticker(`0 0 ${o}`, '0 0 0', COLORS.F);
    if (lz === -1) addSticker(`0 0 ${-o}`, '0 180 0', COLORS.B);

    cubie.object3D.position.set(lx * this.step, ly * this.step, lz * this.step);

    return cubie;
  },

  enqueueMove: function (moveStr) {
    const t = this._parseMove(moveStr);
    if (!t) return;
    this.queue.push(t);
    this._runQueue();
  },

  _parseMove: function (m) {
    const prime = m.endsWith("'");
    const face = prime ? m.slice(0, -1) : m;

    const table = {
      U: { axis: 'y', layer: 1, dir: prime ? -1 : 1 },
      D: { axis: 'y', layer: -1, dir: prime ? 1 : -1 },
      R: { axis: 'x', layer: 1, dir: prime ? -1 : 1 },
      L: { axis: 'x', layer: -1, dir: prime ? 1 : -1 },
      F: { axis: 'z', layer: 1, dir: prime ? -1 : 1 },
      B: { axis: 'z', layer: -1, dir: prime ? 1 : -1 }
    };

    return table[face] || null;
  },

  _runQueue: function () {
    if (this.turning) return;
    const t = this.queue.shift();
    if (!t) return;

    this.turning = true;

    const key = t.axis === 'x' ? 'lx' : t.axis === 'y' ? 'ly' : 'lz';
    const picked = this.cubies.filter(c => Number(c.dataset[key]) === t.layer);

    this.pivotEl.removeAttribute('animation__turn');
    this.pivotEl.setAttribute('rotation', '0 0 0');
    this.pivotEl.object3D.rotation.set(0, 0, 0);
    this.pivotEl.object3D.quaternion.identity();

    this.el.object3D.updateMatrixWorld(true);
    this.pivotEl.object3D.updateMatrixWorld(true);

    picked.forEach(c => this.pivotEl.object3D.attach(c.object3D));

    const rx = t.axis === 'x' ? t.dir * 90 : 0;
    const ry = t.axis === 'y' ? t.dir * 90 : 0;
    const rz = t.axis === 'z' ? t.dir * 90 : 0;

    this.pivotEl.setAttribute('animation__turn', {
      property: 'rotation',
      to: `${rx} ${ry} ${rz}`,
      dur: this.data.turnDuration,
      easing: 'easeInOutQuad'
    });

    let done = false;

    const onDone = () => {
      if (done) return;
      done = true;

      this.pivotEl.removeEventListener('animationcomplete__turn', onDone);
      this.pivotEl.removeAttribute('animation__turn');

      this.pivotEl.object3D.updateMatrixWorld(true);
      this.el.object3D.updateMatrixWorld(true);

      picked.forEach(c => this.el.object3D.attach(c.object3D));

      picked.forEach(c => {
        let x = Number(c.dataset.lx);
        let y = Number(c.dataset.ly);
        let z = Number(c.dataset.lz);

        if (t.axis === 'x') {
          [y, z] = (t.dir === 1) ? [-z, y] : [z, -y];
        } else if (t.axis === 'y') {
          [x, z] = (t.dir === 1) ? [z, -x] : [-z, x];
        } else if (t.axis === 'z') {
          [x, y] = (t.dir === 1) ? [-y, x] : [y, -x];
        }

        c.dataset.lx = String(x);
        c.dataset.ly = String(y);
        c.dataset.lz = String(z);

        c.object3D.position.set(x * this.step, y * this.step, z * this.step);
      });

      this.pivotEl.setAttribute('rotation', '0 0 0');
      this.pivotEl.object3D.rotation.set(0, 0, 0);
      this.pivotEl.object3D.quaternion.identity();
      this.pivotEl.object3D.updateMatrixWorld(true);

      this.turning = false;

      if (this._resetAfterTurn) {
        this._resetAfterTurn = false;
        this.resetCube();
        return;
      }

      this._runQueue();
    };

    this.pivotEl.addEventListener('animationcomplete__turn', onDone);
    setTimeout(onDone, this.data.turnDuration + 140);
  },

  scramble: function (n) {
    const faces = ['U', 'D', 'L', 'R', 'F', 'B'];
    for (let i = 0; i < n; i++) {
      const f = faces[Math.floor(Math.random() * faces.length)];
      const prime = Math.random() < 0.5 ? "'" : "";
      this.enqueueMove(f + prime);
    }
  },

  resetCube: function () {
    if (this.turning) {
      this.queue = [];
      this._resetAfterTurn = true;
      return;
    }

    this.queue = [];

    this.pivotEl.removeAttribute('animation__turn');
    this.pivotEl.setAttribute('rotation', '0 0 0');
    this.pivotEl.object3D.rotation.set(0, 0, 0);
    this.pivotEl.object3D.quaternion.identity();

    this.cubies.forEach(c => {
      this.el.object3D.attach(c.object3D);
      const { lx, ly, lz } = c.__home;

      c.dataset.lx = String(lx);
      c.dataset.ly = String(ly);
      c.dataset.lz = String(lz);

      c.setAttribute('rotation', '0 0 0');
      c.object3D.position.set(lx * this.step, ly * this.step, lz * this.step);
    });
  }
});
