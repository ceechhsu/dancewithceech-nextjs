// The passing rounds stay in the original tab. Avoid launching a second game.
if (location.hash === '#from-game' && history.length === 1) {
  for (const link of document.querySelectorAll('.back')) {
    link.addEventListener('click', event => {
      event.preventDefault()
      window.close()
      const note = document.getElementById('returnNote')
      note.hidden = false
      note.scrollIntoView({block:'center'})
    })
  }
}
