import { CONFIG } from './config.js'
import { WEAPONS, unlockedWeapons } from './weapons.js'

/**
 * Keeps the HTML overlay (HUD, menus, banners) in sync with game state.
 * The 3D canvas draws the world; the DOM draws text and buttons, which gives us
 * crisp text, CSS styling and real, accessible buttons for free.
 *
 * updateHud runs every frame, so it only touches the DOM when a value actually changes.
 */
export class UI {
  constructor(root) {
    const $ = (selector) => root.querySelector(selector)
    this.el = {
      root,
      hud: $('[data-hud]'),
      healthFill: $('[data-health-fill]'),
      healthText: $('[data-health-text]'),
      healthBar: $('[data-health-bar]'),
      score: $('[data-score]'),
      wave: $('[data-wave]'),
      remaining: $('[data-remaining]'),
      best: $('[data-best]'),
      weapons: $('[data-weapons]'),
      banner: $('[data-banner]'),
      bannerTitle: $('[data-banner-title]'),
      bannerSub: $('[data-banner-sub]'),
      damage: $('[data-damage]'),
      crosshair: $('[data-crosshair]'),
      loadingFill: $('[data-loading-fill]'),
      loadingText: $('[data-loading-text]'),
      characters: $('[data-characters]'),
      screens: Object.fromEntries([...root.querySelectorAll('[data-screen]')].map((s) => [s.dataset.screen, s])),
      finalScore: $('[data-final-score]'),
      finalWave: $('[data-final-wave]'),
      finalKills: $('[data-final-kills]'),
      newBest: $('[data-new-best]'),
      menuBest: $('[data-menu-best]'),
    }
    this.cache = {}
    this.bannerTimer = null
    this.buildWeaponBar()

    // Custom crosshair follows the mouse.
    root.addEventListener('pointermove', (e) => {
      const rect = root.getBoundingClientRect()
      this.el.crosshair.style.transform = `translate(${e.clientX - rect.left}px, ${e.clientY - rect.top}px)`
      this.el.crosshair.classList.add('is-ready')
    })
  }

  /** Writes to the DOM only if the value changed since last frame. */
  #set(key, value, apply) {
    if (this.cache[key] === value) return
    this.cache[key] = value
    apply(value)
  }

  setLoading(progress) {
    const pct = Math.round(progress * 100)
    this.el.loadingFill.style.width = `${pct}%`
    this.el.loadingText.textContent = `Loading 3D models… ${pct}%`
  }

  showLoadError(message) {
    this.el.loadingText.textContent = message
    this.el.loadingText.classList.add('is-error')
  }

  buildCharacterPicker(selected, onPick) {
    this.el.characters.innerHTML = ''
    for (const { id, name } of CONFIG.characters) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'character'
      button.textContent = name
      button.setAttribute('aria-pressed', String(id === selected))
      button.addEventListener('click', () => {
        for (const b of this.el.characters.children) b.setAttribute('aria-pressed', 'false')
        button.setAttribute('aria-pressed', 'true')
        onPick(id)
      })
      this.el.characters.append(button)
    }
  }

  buildWeaponBar() {
    this.el.weapons.innerHTML = WEAPONS.map(
      (w) => `<li data-weapon="${w.id}"><kbd>${w.key}</kbd><span>${w.name}</span><small>Wave ${w.unlockWave}</small></li>`,
    ).join('')
  }

  updateHud(game) {
    const { player } = game
    const health = Math.ceil(player.health)
    const pct = (health / CONFIG.player.maxHealth) * 100
    this.#set('health', health, () => {
      this.el.healthFill.style.width = `${pct}%`
      this.el.healthFill.dataset.level = pct <= 25 ? 'critical' : pct <= 50 ? 'low' : 'ok'
      this.el.healthText.textContent = health
      this.el.healthBar.setAttribute('aria-valuenow', String(health))
      // Red vignette grows as health drops – a second, non-text health signal.
      this.el.root.style.setProperty('--hurt', String(1 - pct / 100))
    })
    this.#set('score', game.score, (v) => (this.el.score.textContent = v.toLocaleString()))
    this.#set('wave', game.wave, (v) => (this.el.wave.textContent = v || '–'))
    this.#set('remaining', game.toSpawn + game.zombies.length, (v) => (this.el.remaining.textContent = v))
    this.#set('best', game.highScore, (v) => (this.el.best.textContent = v.toLocaleString()))

    const unlockedIds = unlockedWeapons(game.wave).map((w) => w.id).join()
    this.#set('weapons', `${unlockedIds}|${player.weapon.id}`, () => {
      for (const li of this.el.weapons.children) {
        const id = li.dataset.weapon
        li.classList.toggle('is-active', id === player.weapon.id)
        li.classList.toggle('is-locked', !unlockedIds.includes(id))
      }
    })
  }

  showScreen(state, game) {
    for (const [name, screen] of Object.entries(this.el.screens)) {
      screen.hidden = name !== state
    }
    this.el.hud.hidden = state === 'menu' || state === 'loading'
    this.el.root.dataset.state = state

    if (state === 'menu') this.el.menuBest.textContent = game.highScore.toLocaleString()
    if (state === 'gameover') {
      this.el.finalScore.textContent = game.score.toLocaleString()
      this.el.finalWave.textContent = game.wave
      this.el.finalKills.textContent = game.kills
      this.el.newBest.hidden = !game.newHighScore
      this.hideBanner()
    }
    // Move keyboard focus to the screen's main button so Enter/Space work immediately.
    this.el.screens[state]?.querySelector('[data-action]')?.focus({ preventScroll: true })
  }

  announce(title, subtitle = '') {
    this.el.bannerTitle.textContent = title
    this.el.bannerSub.textContent = subtitle
    this.el.banner.hidden = false
    this.el.banner.classList.remove('is-visible')
    void this.el.banner.offsetWidth // restart the CSS animation
    this.el.banner.classList.add('is-visible')
    clearTimeout(this.bannerTimer)
    this.bannerTimer = setTimeout(() => this.hideBanner(), 2400)
  }

  hideBanner() {
    this.el.banner.hidden = true
  }

  flashDamage() {
    this.el.damage.classList.remove('is-active')
    void this.el.damage.offsetWidth
    this.el.damage.classList.add('is-active')
  }
}
