import { CONFIG } from './config.js'
import { Game, State } from './Game.js'
import { Input } from './input.js'
import { UI } from './ui.js'
import { loadAssets } from './render/Assets.js'
import { Renderer } from './render/Renderer.js'

const root = document.querySelector('#app')
const stage = document.querySelector('.stage')
const ui = new UI(root)

const CHARACTER_KEY = 'zombie-survival:character'

async function boot() {
  let assets
  try {
    assets = await loadAssets((progress) => ui.setLoading(progress))
  } catch (error) {
    console.error(error)
    ui.showLoadError('Couldn’t load the 3D models. Serve the folder over HTTP (e.g. npx serve .) and reload.')
    return
  }

  const renderer = new Renderer(stage, assets)
  const input = new Input(stage)
  input.setPointerResolver(renderer.screenToWorld)

  const game = new Game({ input, ui, renderer })
  renderer.attach(game)

  // Character choice is remembered between visits.
  let character = readSetting(CHARACTER_KEY) ?? CONFIG.characters[0].id
  if (!assets.character[character]) character = CONFIG.characters[0].id
  renderer.setCharacter(character, game.player.weapon)
  ui.buildCharacterPicker(character, (id) => {
    renderer.setCharacter(id, game.player.weapon)
    writeSetting(CHARACTER_KEY, id)
  })

  // Buttons on the overlay screens.
  root.addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action
    if (action === 'start') game.start()
    if (action === 'resume') game.resume()
    if (action === 'pause') game.pause()
  })

  // Auto-pause when the player switches tabs or the window loses focus.
  document.addEventListener('visibilitychange', () => document.hidden && game.pause())
  window.addEventListener('blur', () => game.pause())

  // Add ?debug to the URL to inspect the game from the browser console (e.g. game.wave).
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { game, renderer })

  game.setState(State.MENU)
  game.run()
}

function readSetting(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeSetting(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* storage unavailable – not important */
  }
}

boot()
