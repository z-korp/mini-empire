const { instance } = await WebAssembly.instantiateStreaming(fetch('mini.wasm'))
const sim = instance.exports
const ptr = sim.blood_alloc(sim.mini_size(), 16) >>> 0
sim.mini_new(ptr)
const state = () => new Int32Array(sim.memory.buffer, ptr, sim.mini_size() / 4)
const ctx = document.getElementById('map').getContext('2d')
const disc = (x, y, r, color) => {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x / 16, y / 16, r, 0, 7)
  ctx.fill()
}
setInterval(() => {
  sim.mini_step(ptr)
  const s = state()
  ctx.fillStyle = '#7fae5a'
  ctx.fillRect(0, 0, 960, 600)
  disc(1600, 1600, 30, '#3b6fd4')
  disc(9600, 4800, 20, '#2f5d2a')
  disc(s[2], s[3], 7, '#fff')
  document.getElementById('wood').value = s[1]
}, 50)
