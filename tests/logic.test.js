import { test } from 'node:test'
import assert from 'node:assert/strict'
import { circlesOverlap, clamp, normalize, randomEdgePoint } from '../src/math.js'
import { spawnInterval, speedMultiplier, zombieTable, zombiesInWave } from '../src/waves.js'
import { steer } from '../src/entities/Zombie.js'
import { CONFIG } from '../src/config.js'

test('circlesOverlap detects touching vs separated circles', () => {
  assert.equal(circlesOverlap({ x: 0, y: 0, radius: 10 }, { x: 15, y: 0, radius: 10 }), true)
  assert.equal(circlesOverlap({ x: 0, y: 0, radius: 10 }, { x: 25, y: 0, radius: 10 }), false)
})

test('normalize returns a unit vector and handles zero', () => {
  const v = normalize(3, 4)
  assert.ok(Math.abs(Math.hypot(v.x, v.y) - 1) < 1e-9)
  assert.deepEqual(normalize(0, 0), { x: 0, y: 0 })
})

test('clamp keeps values in range', () => {
  assert.equal(clamp(5, 0, 3), 3)
  assert.equal(clamp(-1, 0, 3), 0)
})

test('zombies spawn just outside the arena', () => {
  for (let i = 0; i < 200; i++) {
    const { x, y } = randomEdgePoint(960, 600)
    const outside = x < 0 || y < 0 || x > 960 || y > 600
    assert.ok(outside, `spawned inside at ${x},${y}`)
  }
})

test('difficulty increases every wave', () => {
  for (let wave = 1; wave < 15; wave++) {
    assert.ok(zombiesInWave(wave + 1) > zombiesInWave(wave))
    assert.ok(spawnInterval(wave + 1) <= spawnInterval(wave))
    assert.ok(speedMultiplier(wave + 1) >= speedMultiplier(wave))
  }
  assert.ok(spawnInterval(100) >= CONFIG.waves.minSpawnInterval)
  assert.ok(speedMultiplier(100) <= CONFIG.waves.maxSpeedMultiplier)
})

test('new zombie types unlock on the right wave', () => {
  assert.deepEqual([...new Set(zombieTable(1))], ['walker'])
  assert.ok(zombieTable(3).includes('runner'))
  assert.ok(!zombieTable(4).includes('brute'))
  assert.ok(zombieTable(5).includes('brute'))
})

test('zombie AI moves toward the player', () => {
  const zombie = { x: 0, y: 0, radius: 14, wanderPhase: 0 }
  const dir = steer(zombie, { x: 100, y: 0 }, [zombie])
  assert.ok(dir.x > 0.9)
})

test('zombie AI is pushed away from a zombie right next to it', () => {
  const zombie = { x: 0, y: 0, radius: 14, wanderPhase: 0 }
  const neighbour = { x: 0, y: -5, radius: 14, wanderPhase: 0 }
  // Player is far to the right; neighbour is just above, so we should drift downwards.
  const dir = steer(zombie, { x: 1000, y: 0 }, [zombie, neighbour])
  assert.ok(dir.y > 0.3)
})

import { shotAngles, unlockedWeapons, WEAPONS } from '../src/weapons.js'
import { Player } from '../src/entities/Player.js'

test('guns unlock as waves progress', () => {
  assert.deepEqual(unlockedWeapons(1).map((w) => w.id), ['pistol'])
  assert.deepEqual(unlockedWeapons(4).map((w) => w.id), ['pistol', 'smg', 'shotgun'])
  assert.equal(unlockedWeapons(99).length, WEAPONS.length)
})

test('shotgun fires several pellets inside its spread cone', () => {
  const shotgun = WEAPONS.find((w) => w.id === 'shotgun')
  const angles = shotAngles(shotgun, 1, () => 0.999)
  assert.equal(angles.length, shotgun.pellets)
  for (const a of angles) assert.ok(Math.abs(a - 1) <= shotgun.spread / 2)
})

test('player can only equip unlocked guns', () => {
  const player = new Player(0, 0)
  assert.equal(player.equip('rifle', 1), false)
  assert.equal(player.weapon.id, 'pistol')
  assert.equal(player.equip('smg', 2), true)
  assert.equal(player.weapon.id, 'smg')
  player.cycleWeapon(1, 2)
  assert.equal(player.weapon.id, 'pistol')
})
