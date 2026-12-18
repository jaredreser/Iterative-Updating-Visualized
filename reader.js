const icons = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m15.5 15.5 5 5"/>',
  close: '<path d="m5.5 5.5 13 13m0-13-13 13"/>',
  next: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  prev: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  pin: '<path d="M19 10c0 4.8-7 11-7 11S5 14.8 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.35"/>',
}
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`
const numberLabel = n => String(n).padStart(2, '0')
const levels = [1, 1.5, 2, 3, 4]

export function createReader(figures, onTravel, onVisibility) {
  const dialog = document.createElement('dialog')
  dialog.className = 'reader'
  dialog.innerHTML = `
    <div class="reader-shell">
      <header class="reader-head">
        <div class="reader-library">
          <h2>${icon('grid')} Figure index</h2>
          <label class="reader-search">${icon('search')}
            <input type="search" aria-label="Search by word or figure number" placeholder="Search by word or number" autocomplete="off">
          </label>
        </div>
        <div class="reader-tools" hidden>
          <button class="reader-index" type="button" aria-label="Figure index">${icon('grid')}<span>Index</span></button>
          <div class="reader-count"></div>
          <div class="reader-zoom" role="group" aria-label="Image zoom">
            <button type="button" aria-label="Zoom out" title="Zoom out (−)">${icon('minus')}</button>
            <button type="button" aria-label="Fit image to window" title="Fit to window (0)">100%</button>
            <button type="button" aria-label="Zoom in" title="Zoom in (+)">${icon('plus')}</button>
          </div>
        </div>
        <button class="reader-close" type="button" aria-label="Close" title="Close (Esc)" autofocus>${icon('close')}</button>
      </header>
      <section class="reader-catalog">
        <div class="reader-scroll">
          <div class="reader-grid"></div>
          <div class="reader-empty" hidden>No matching figures. Try another word or number.</div>
        </div>
        <footer class="reader-credits">
          <div class="reader-results" role="status"></div>
          <div>Jared Edward Reser &nbsp;·&nbsp; <a href="https://aithought.com/" target="_blank" rel="noopener noreferrer">AI Thought</a> &nbsp;·&nbsp; <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-NC-SA 4.0</a></div>
        </footer>
      </section>
      <section class="reader-detail" hidden>
        <div class="reader-stage" role="region" aria-label="Diagram" tabindex="0">
          <img draggable="false" alt="">
        </div>
        <div class="reader-info" aria-live="polite" aria-atomic="true" tabindex="0">
          <h2></h2>
          <p></p>
        </div>
        <nav aria-label="Figure navigation">
          <button class="reader-prev" type="button" aria-label="Previous figure" title="Previous figure (←)">${icon('prev')}<span>Previous</span></button>
          <button class="reader-travel" type="button">${icon('pin')} View on wall</button>
          <button class="reader-next" type="button" aria-label="Next figure" title="Next figure (→)"><span>Next</span>${icon('next')}</button>
        </nav>
      </section>
    </div>`
  document.body.append(dialog)
  const find = selector => dialog.querySelector(selector)
  const catalog = find('.reader-catalog')
  const library = find('.reader-library')
  const detail = find('.reader-detail')
  const tools = find('.reader-tools')
  const grid = find('.reader-grid')
  const search = find('input')
  const stage = find('.reader-stage')
  const image = stage.querySelector('img')
  const [minus, fit, plus] = dialog.querySelectorAll('.reader-zoom button')
  let current = 0
  let level = 0
  let openedFrom = null
  let scrollTop = 0
  let drag = null

  const cards = figures.map((figure, index) => {
    const button = document.createElement('button')
    button.className = 'reader-card'
    button.type = 'button'
    button.innerHTML = `<span class="reader-thumbnail"><img loading="lazy" decoding="async" alt=""></span>
      <span class="reader-label"><b>${numberLabel(figure.number)}</b><span></span></span>`
    button.querySelector('img').src = 'art/' + figure.file
    button.querySelector('.reader-label span').textContent = figure.title
    button.onclick = () => show(index)
    grid.append(button)
    return button
  })

  function filter() {
    const term = search.value.trim().toLowerCase().replace(/^(?:fig(?:ure)?\.?\s*|#)\s*(?=\d+$)/, '')
    const numeric = /^\d+$/.test(term)
    let count = 0
    figures.forEach(({ number, title, caption }, i) => {
      const match = numeric ? Number(term) === number : (title + ' ' + caption).toLowerCase().includes(term)
      cards[i].hidden = !match
      if (match) count++
    })
    find('.reader-results').textContent = count + (count === 1 ? ' figure' : ' figures')
    find('.reader-empty').hidden = count > 0
    find('.reader-scroll').scrollTop = 0
  }
  search.oninput = filter

  function display(indexMode) {
    const opening = !dialog.open
    library.hidden = catalog.hidden = !indexMode
    tools.hidden = detail.hidden = indexMode
    dialog.setAttribute('aria-label', indexMode ? 'Figure index' : 'Figure reader')
    if (opening) {
      openedFrom = document.activeElement
      scrollTop = 0
      search.value = ''
      filter()
      onVisibility(true)
      dialog.showModal()
    }
    return opening
  }

  function openIndex() {
    const opening = display(true)
    find('.reader-scroll').scrollTop = scrollTop
    if (!opening && !cards[current].hidden) {
      cards[current].focus({ preventScroll: true })
      cards[current].scrollIntoView({ block: 'nearest' })
    } else if (matchMedia('(pointer: fine)').matches) {
      search.focus()
    } else {
      find('.reader-close').focus()
    }
  }

  function close(travel = false) {
    if (!dialog.open) return
    dialog.close()
    drag = null
    onVisibility(false)
    openedFrom?.focus?.({ preventScroll: true })
    if (travel) onTravel(figures[current].number)
  }

  // Use the original aspect ratio at every scale, with native scrolling for touch.
  function sizeImage(x = 0.5, y = 0.5) {
    if (detail.hidden || !dialog.open) return
    const { width, height } = figures[current]
    const w = stage.clientWidth, h = stage.clientHeight
    const scale = Math.min(w / width, h / height) * levels[level]
    image.style.width = Math.floor(width * scale) + 'px'
    image.style.height = Math.floor(height * scale) + 'px'
    stage.scrollLeft = stage.scrollWidth * x - w / 2
    stage.scrollTop = stage.scrollHeight * y - h / 2
    stage.classList.toggle('magnified', level > 0)
    fit.textContent = levels[level] * 100 + '%'
    minus.disabled = level === 0
    plus.disabled = level === levels.length - 1
  }
  function zoom(next) {
    level = Math.min(levels.length - 1, Math.max(0, next))
    sizeImage((stage.scrollLeft + stage.clientWidth / 2) / stage.scrollWidth,
      (stage.scrollTop + stage.clientHeight / 2) / stage.scrollHeight)
  }
  new ResizeObserver(() => sizeImage()).observe(stage)

  function show(index) {
    if (dialog.open && !catalog.hidden) scrollTop = find('.reader-scroll').scrollTop
    const entering = !dialog.open || detail.hidden
    current = (index + figures.length) % figures.length
    const figure = figures[current]
    level = 0
    drag = null
    image.src = 'art/' + figure.file
    image.alt = 'Figure ' + figure.number + '. ' + figure.title
    find('.reader-count').textContent = numberLabel(figure.number) + ' / ' + figures.length
    find('.reader-info h2').textContent = figure.title
    find('.reader-info p').textContent = figure.caption
    display(false)
    find('.reader-info').scrollTop = 0
    sizeImage()
    if (entering) find('.reader-index').focus({ preventScroll: true })
  }

  find('.reader-index').onclick = openIndex
  find('.reader-close').onclick = () => close()
  find('.reader-travel').onclick = () => close(true)
  find('.reader-next').onclick = () => show(current + 1)
  find('.reader-prev').onclick = () => show(current - 1)
  minus.onclick = () => zoom(level - 1)
  fit.onclick = () => zoom(0)
  plus.onclick = () => zoom(level + 1)
  dialog.oncancel = event => { event.preventDefault(); close() }
  dialog.onclick = event => { if (event.target === dialog) close() }
  dialog.onkeydown = event => {
    event.stopPropagation()
    if (!detail.hidden) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target === stage && level && event.key.startsWith('Arrow')) return
      switch (event.key) {
        case 'ArrowRight': show(current + 1); break
        case 'ArrowLeft': show(current - 1); break
        case '+': case '=': zoom(level + 1); break
        case '-': zoom(level - 1); break
        case '0': zoom(0); break
        default: return
      }
      event.preventDefault()
    } else if (event.target === search && event.key === 'Enter') {
      const match = cards.findIndex(card => !card.hidden)
      if (match >= 0) show(match)
      event.preventDefault()
    }
  }

  stage.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    drag = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop }
    stage.setPointerCapture(event.pointerId)
  }
  stage.onpointermove = event => {
    if (!drag || !event.isPrimary || !level || event.pointerType === 'touch') return
    stage.scrollLeft = drag.left + drag.x - event.clientX
    stage.scrollTop = drag.top + drag.y - event.clientY
  }
  stage.onpointercancel = () => { drag = null }
  stage.onpointerup = event => {
    if (!drag || !event.isPrimary) return
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    drag = null
    if (!level && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      show(current + (dx < 0 ? 1 : -1))
    }
  }

  return {
    openIndex,
    openFigure(number) {
      const i = figures.findIndex(figure => figure.number === Number(number))
      if (i >= 0) show(i)
    },
    get isOpen() { return dialog.open },
  }
}
