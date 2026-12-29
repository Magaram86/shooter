const CELL = 0.75;
const CLEARANCE = 0.74;
const EPSILON = 0.00001;

function checkAxis(start, end, halfExtent, interval) {
  const change = end - start;
  if (Math.abs(change) < EPSILON) return Math.abs(start) <= halfExtent;
  const near = (-halfExtent - start) / change;
  const far = (halfExtent - start) / change;
  interval[0] = Math.max(interval[0], Math.min(near, far));
  interval[1] = Math.min(interval[1], Math.max(near, far));
  return interval[0] <= interval[1];
}

export function createNavigation(solids, { width, length }) {
  const columns = Math.floor(width / CELL);
  const rows = Math.floor(length / CELL);
  const left = -columns * CELL / 2;
  const front = -rows * CELL / 2;
  const open = new Uint8Array(columns * rows);
  const distance = new Int32Array(open.length).fill(-1);
  const next = new Int32Array(open.length).fill(-1);
  const queue = new Int32Array(open.length);
  const spawnCells = [];
  let goal = -1;

  function cellAt(x, z) {
    const column = Math.floor((x - left) / CELL);
    const row = Math.floor((z - front) / CELL);
    if (column < 0 || column >= columns || row < 0 || row >= rows) return -1;
    return row * columns + column;
  }

  function cellCenter(index, position) {
    position.x = left + (index % columns + 0.5) * CELL;
    position.z = front + (Math.floor(index / columns) + 0.5) * CELL;
  }

  for (let index = 0; index < open.length; index += 1) {
    const point = {};
    cellCenter(index, point);
    const blocked = solids.some(solid => {
      if (solid.bottom >= 1.65) return false;
      const x = point.x - solid.x;
      const z = point.z - solid.z;
      return Math.abs(x * solid.cos - z * solid.sin) < solid.halfWidth + CLEARANCE
        && Math.abs(x * solid.sin + z * solid.cos) < solid.halfDepth + CLEARANCE;
    });
    if (!blocked) {
      open[index] = 1;
      if (index % columns % 4 === 1 && Math.floor(index / columns) % 4 === 1) {
        spawnCells.push(point);
      }
    }
  }

  function nearestCell(x, z) {
    const current = cellAt(x, z);
    if (open[current]) return current;
    const point = {};
    let closest = -1;
    let minimum = Infinity;
    for (let index = 0; index < open.length; index += 1) {
      if (!open[index]) continue;
      cellCenter(index, point);
      const squared = (point.x - x) ** 2 + (point.z - z) ** 2;
      if (squared < minimum) {
        minimum = squared;
        closest = index;
      }
    }
    return closest;
  }

  function updateGoal(x, z) {
    const newGoal = nearestCell(x, z);
    if (newGoal < 0 || newGoal === goal) return;
    goal = newGoal;
    distance.fill(-1);
    next.fill(-1);
    let read = 0;
    let write = 1;
    queue[0] = goal;
    distance[goal] = 0;

    function visit(from, to) {
      if (!open[to] || distance[to] >= 0) return;
      distance[to] = distance[from] + 1;
      next[to] = from;
      queue[write] = to;
      write += 1;
    }

    while (read < write) {
      const current = queue[read];
      read += 1;
      const column = current % columns;
      if (column > 0) visit(current, current - 1);
      if (column < columns - 1) visit(current, current + 1);
      visit(current, current - columns);
      visit(current, current + columns);
    }
  }

  function hasClearShot(from, to) {
    const interval = [0, 1];
    for (const solid of solids) {
      if (Math.max(from.y, to.y) < solid.bottom || Math.min(from.y, to.y) > solid.top) continue;
      const sx = from.x - solid.x;
      const sz = from.z - solid.z;
      const tx = to.x - solid.x;
      const tz = to.z - solid.z;
      interval[0] = 0;
      interval[1] = 1;
      if (checkAxis(sx * solid.cos - sz * solid.sin, tx * solid.cos - tz * solid.sin, solid.halfWidth, interval)
        && checkAxis(sz * solid.cos + sx * solid.sin, tz * solid.cos + tx * solid.sin, solid.halfDepth, interval)
        && checkAxis(from.y - (solid.bottom + solid.top) / 2,
          to.y - (solid.bottom + solid.top) / 2, (solid.top - solid.bottom) / 2, interval)) return false;
    }
    return true;
  }

  return {
    spawnCells,
    updateGoal,
    hasClearShot,
    canWalk(x, z) {
      return open[cellAt(x, z)] === 1;
    },
    canReach(x, z) {
      return distance[cellAt(x, z)] >= 0;
    },
    directionFrom(x, z, position) {
      const cell = cellAt(x, z);
      if (cell < 0 || distance[cell] < 0) return false;
      cellCenter(next[cell] >= 0 ? next[cell] : cell, position);
      return true;
    },
  };
}
