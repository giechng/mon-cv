import './style.css'
import 'aos/dist/aos.css'
import AOS from 'aos'

const dataElement = document.querySelector('#cv-data')
const app = document.querySelector('#app')

if (!dataElement || !app) {
  throw new Error('Les éléments requis pour afficher le CV sont introuvables.')
}

const cv = JSON.parse(dataElement.textContent)
const { labels } = cv

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character]
  })
}

function sectionHeading(title, description) {
  return `
    <div class="mb-8 max-w-2xl">
      <h2 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">${escapeHtml(title)}</h2>
      ${description ? `<p class="mt-2 text-sm leading-6 text-slate-600 sm:text-base">${escapeHtml(description)}</p>` : ''}
    </div>
  `
}

function renderList(items, renderItem) {
  return items.map(renderItem).join('')
}

function renderSkill(skill) {
  return `
    <li class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm print:break-inside-avoid print:shadow-none">
      <span class="font-semibold text-slate-800">${escapeHtml(skill.name)}</span>
      ${skill.level ? `<span class="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-950">${escapeHtml(labels.level)} : ${escapeHtml(skill.level)}</span>` : ''}
    </li>
  `
}

function groupSkills(skills) {
  const groups = new Map()
  const uncategorized = []

  for (const skill of skills) {
    const category = skill.category?.trim()
    if (!category) {
      uncategorized.push(skill)
      continue
    }

    const key = category.toLocaleLowerCase('fr-FR')
    const group = groups.get(key) || { category, skills: [] }
    group.skills.push(skill)
    groups.set(key, group)
  }

  return {
    groups: [...groups.values()].sort((left, right) => left.category.localeCompare(right.category, 'fr-FR')),
    uncategorized,
  }
}

function formatMonth(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(value || '')
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12) return ''
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
    .format(new Date(Number(match[1]), Number(match[2]) - 1, 1))
}

function dateRange(item) {
  return [formatMonth(item.startDate), formatMonth(item.endDate)].filter(Boolean).join(' – ')
}

function groupLanguages(languages, orderedLevels) {
  const groups = new Map()
  const unranked = []

  for (const language of languages) {
    const name = typeof language === 'string' ? language : language.name
    const rawLevel = typeof language === 'string' ? '' : language.level?.trim()
    if (!rawLevel) {
      unranked.push(name)
      continue
    }

    const level = canonicalLanguageLevel(rawLevel, orderedLevels)
    groups.set(level, [...(groups.get(level) || []), name])
  }

  const orderedGroups = orderedLevels
    .filter((level) => groups.has(level))
    .map((level) => ({ level, languages: groups.get(level) }))
  const customGroups = [...groups.keys()]
    .filter((level) => !orderedLevels.includes(level))
    .sort((left, right) => left.localeCompare(right, 'fr-FR'))
    .map((level) => ({ level, languages: groups.get(level) }))

  return { groups: [...orderedGroups, ...customGroups], unranked }
}

function canonicalLanguageLevel(value, orderedLevels) {
  const normalized = value.toLocaleLowerCase('fr-FR').trim()
  const known = orderedLevels.find((item) => item.toLocaleLowerCase('fr-FR') === normalized)
  if (known) return known

  const alias = ['bilingue', 'natif', 'natif / bilingue', 'bilingue/natif'].includes(normalized)
    ? 'bilingue / natif'
    : ''
  return orderedLevels.find((item) => item.toLocaleLowerCase('fr-FR') === alias) || value
}

function safeLink(value) {
  try {
    const url = new URL(value, window.location.href)
    if (['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol)) return url.href
  } catch {
    return ''
  }
  return ''
}

const navigationItems = [
  ['profile', labels.profile],
  ['experience', labels.experience],
  ['education', labels.education],
  ['skills', labels.skills],
  ['languages', labels.languages],
  ['certifications', labels.certifications],
  ['contact', labels.contact],
]

const initials = cv.header.name
  .split(/\s+/)
  .map((part) => part[0])
  .join('')
  .slice(0, 2)

const photo = cv.header.photo?.dataUrl?.match(/^data:image\/(?:jpeg|png|webp);base64,[a-z\d+/]+=*$/i)
  ? cv.header.photo
  : null
const languageLevels = Array.isArray(cv.languageLevels) ? cv.languageLevels : []
const groupedSkills = groupSkills(cv.skills)
const languageGroupStyles = [
  ['border-emerald-200 bg-emerald-50', 'bg-emerald-600', 'text-emerald-950'],
  ['border-sky-200 bg-sky-50', 'bg-sky-600', 'text-sky-950'],
  ['border-indigo-200 bg-indigo-50', 'bg-indigo-600', 'text-indigo-950'],
  ['border-amber-200 bg-amber-50', 'bg-amber-500', 'text-amber-950'],
  ['border-orange-200 bg-orange-50', 'bg-orange-500', 'text-orange-950'],
  ['border-slate-200 bg-slate-50', 'bg-slate-500', 'text-slate-950'],
]
const groupedLanguages = groupLanguages(cv.languages, languageLevels)

app.innerHTML = `
  <a class="sr-only fixed left-4 top-4 z-50 rounded-lg bg-white px-4 py-3 font-semibold text-slate-950 shadow-lg focus:not-sr-only" href="#main-content">${escapeHtml(labels.skipLink)}</a>
  <nav aria-label="${escapeHtml(labels.navigation)}" class="fixed inset-x-0 top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur print:hidden">
    <div class="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
      <div class="min-w-0 flex-1 overflow-x-auto">
        <ul class="flex w-max items-center gap-1">
          ${renderList(navigationItems, ([id, label]) => `
            <li><a class="inline-flex min-h-10 items-center rounded-full px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 sm:px-4 sm:text-sm" href="#${id}">${escapeHtml(label)}</a></li>
          `)}
        </ul>
      </div>
      <button class="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-indigo-950 px-4 text-xs font-semibold text-white transition hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 sm:text-sm" type="button" id="print-cv">${escapeHtml(labels.print)}</button>
    </div>
  </nav>

  <main id="main-content" class="mx-auto max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pt-32 lg:px-8">
    <header class="grid gap-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm print:shadow-none print:!opacity-100 print:!transform-none sm:grid-cols-[1fr_auto] sm:items-center sm:p-10 lg:p-14" data-aos="fade-up">
      <div class="max-w-3xl">
        <p class="mb-4 inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-indigo-900">${escapeHtml(labels.intro)}</p>
        <h1 class="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">${escapeHtml(cv.header.name)}</h1>
        <p class="mt-4 text-xl font-semibold leading-8 text-indigo-900 sm:text-2xl">${escapeHtml(cv.header.title)}</p>
        <p class="mt-3 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">${escapeHtml(cv.header.tagline)}</p>
        <p class="mt-5 max-w-2xl text-sm leading-7 text-slate-700 sm:text-base">${escapeHtml(cv.header.intro)}</p>
        <div class="mt-7 flex flex-wrap gap-3">
          <a class="inline-flex min-h-11 items-center justify-center rounded-full bg-indigo-950 px-5 text-sm font-semibold text-white transition hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 print:hidden" href="#contact">${escapeHtml(labels.contactLink)}</a>
          ${renderList(cv.header.links, (link) => {
            const href = safeLink(link.href)
            return href
              ? `<a class="inline-flex min-h-11 items-center justify-center rounded-full border border-slate-300 px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700" href="${escapeHtml(href)}">${escapeHtml(link.label)}</a>`
              : ''
          })}
        </div>
      </div>
      ${photo
        ? `<img class="h-24 w-24 rounded-3xl object-cover sm:h-32 sm:w-32" src="${photo.dataUrl}" alt="${escapeHtml(photo.alt || cv.header.name)}" />`
        : `<div aria-hidden="true" class="flex h-24 w-24 items-center justify-center rounded-3xl bg-indigo-950 text-3xl font-bold tracking-wide text-white sm:h-32 sm:w-32 sm:text-4xl">${escapeHtml(initials)}</div>`}
    </header>

    <section id="profile" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.profile, '')}
      <p class="max-w-4xl text-base leading-8 text-slate-700 sm:text-lg">${escapeHtml(cv.profile.text)}</p>
    </section>

    <section id="experience" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.experience, labels.experienceIntro)}
      <div class="grid gap-4">
        ${renderList(cv.experiences, (experience) => `
          <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:break-inside-avoid print:shadow-none sm:p-6">
            <h3 class="text-lg font-bold leading-7 text-slate-950">${escapeHtml(experience.title)}</h3>
            <p class="mt-1 text-sm font-semibold text-indigo-900">${escapeHtml(experience.organization)}</p>
            ${dateRange(experience) || experience.location ? `<p class="mt-2 text-sm text-slate-600">${escapeHtml([dateRange(experience), experience.location].filter(Boolean).join(' · '))}</p>` : ''}
            ${experience.description ? `<p class="mt-3 text-sm leading-6 text-slate-600">${escapeHtml(experience.description)}</p>` : ''}
          </article>
        `)}
      </div>
    </section>

    <section id="education" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.education, labels.educationIntro)}
      <ol class="grid gap-4 sm:grid-cols-2">
        ${renderList(cv.education, (item) => `
          <li class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:break-inside-avoid print:shadow-none sm:p-6">
            <h3 class="text-base font-bold leading-7 text-slate-950">${escapeHtml(item.degree)}</h3>
            ${item.institution ? `<p class="mt-2 text-sm font-medium text-slate-600">${escapeHtml(item.institution)}</p>` : ''}
            ${dateRange(item) || item.location ? `<p class="mt-2 text-sm text-slate-600">${escapeHtml([dateRange(item), item.location].filter(Boolean).join(' · '))}</p>` : ''}
            ${item.description ? `<p class="mt-3 text-sm leading-6 text-slate-600">${escapeHtml(item.description)}</p>` : ''}
          </li>
        `)}
      </ol>
    </section>

    <section id="skills" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.skills, labels.skillsIntro)}
      <div class="grid gap-5">
        ${renderList(groupedSkills.groups, ({ category, skills }) => `
          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4 print:break-inside-avoid sm:p-5">
            <h3 class="mb-3 text-sm font-bold uppercase tracking-wide text-indigo-950">${escapeHtml(category)}</h3>
            <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              ${renderList(skills, renderSkill)}
            </ul>
          </div>
        `)}
        ${groupedSkills.uncategorized.length
          ? `<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${renderList(groupedSkills.uncategorized, renderSkill)}</ul>`
          : ''}
      </div>
    </section>

    <section id="languages" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.languages, labels.languagesIntro)}
      <div class="grid gap-5">
        ${renderList(groupedLanguages.groups, ({ level, languages }) => {
          const rank = languageLevels.findIndex((item) => item.toLocaleLowerCase('fr-FR') === level.toLocaleLowerCase('fr-FR'))
          const width = rank >= 0 ? Math.round(((languageLevels.length - rank) / languageLevels.length) * 100) : 0
          const [panelStyle, barStyle, textStyle] = rank >= 0
            ? languageGroupStyles[rank] || ['border-slate-200 bg-slate-50', 'bg-slate-500', 'text-slate-950']
            : ['border-slate-200 bg-slate-50', 'bg-slate-500', 'text-slate-950']
          return `
            <div class="rounded-2xl border p-4 print:break-inside-avoid ${panelStyle}">
              <h3 class="text-sm font-bold uppercase tracking-wide ${textStyle}">${escapeHtml(level)}</h3>
              ${rank >= 0 ? `<div aria-hidden="true" class="mt-3 h-1.5 overflow-hidden rounded-full bg-white/80"><span class="block h-full rounded-full ${barStyle}" style="width: ${width}%"></span></div>` : ''}
              <ul class="mt-3 grid gap-2 sm:grid-cols-2">
                ${renderList(languages, (language) => `<li class="rounded-xl border border-white/80 bg-white px-4 py-3 text-sm font-semibold text-slate-800">${escapeHtml(language)}</li>`)}
              </ul>
            </div>
          `
        })}
        ${groupedLanguages.unranked.length
          ? `<ul class="grid gap-2 sm:grid-cols-2">${renderList(groupedLanguages.unranked, (language) => `<li class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800">${escapeHtml(language)}</li>`)}</ul>`
          : ''}
      </div>
    </section>

    <section id="certifications" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.certifications, '')}
      <div class="grid gap-4 sm:grid-cols-2">
        ${renderList(cv.certifications, (certification) => `
          <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:break-inside-avoid print:shadow-none sm:p-6">
            <h3 class="text-base font-bold leading-7 text-slate-950">${escapeHtml(certification.name)}</h3>
            ${certification.organization ? `<p class="mt-2 text-sm font-medium text-slate-600">${escapeHtml(certification.organization)}</p>` : ''}
            ${formatMonth(certification.obtainedAt) ? `<p class="mt-2 text-sm text-slate-600">${escapeHtml(labels.obtained)} ${escapeHtml(formatMonth(certification.obtainedAt))}</p>` : ''}
          </article>
        `)}
      </div>
    </section>

    <section id="contact" class="scroll-mt-28 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.contact, labels.contactIntro)}
      <div class="rounded-2xl bg-indigo-950 p-6 text-white print:border print:border-slate-300 print:bg-white print:text-slate-950 sm:p-8">
        ${cv.contact.message ? `<p class="text-base leading-7 text-indigo-100 print:text-slate-700">${escapeHtml(cv.contact.message)}</p>` : ''}
        ${cv.contact.email && safeLink(`mailto:${cv.contact.email}`) ? `<p class="mt-3"><a class="font-semibold text-white underline underline-offset-4 print:text-slate-950" href="${escapeHtml(safeLink(`mailto:${cv.contact.email}`))}">${escapeHtml(cv.contact.email)}</a></p>` : ''}
        ${cv.contact.phone && safeLink(`tel:${cv.contact.phone}`) ? `<p class="mt-2"><a class="font-semibold text-white underline underline-offset-4 print:text-slate-950" href="${escapeHtml(safeLink(`tel:${cv.contact.phone}`))}">${escapeHtml(cv.contact.phone)}</a></p>` : ''}
      </div>
    </section>

    <footer class="border-t border-slate-200 pt-6 text-center text-xs text-slate-500">
      <span>${escapeHtml(labels.footer)} · ${escapeHtml(cv.header.name)}</span>
      <span aria-hidden="true"> · </span>
      <a class="font-semibold text-indigo-900 underline underline-offset-2" href="./mentions-legales.html">${escapeHtml(labels.legalNotice)}</a>
    </footer>
  </main>
`

document.title = `${cv.header.name} — ${cv.header.title}`
document.querySelector('#print-cv').addEventListener('click', () => window.print())

AOS.init({
  duration: 550,
  easing: 'ease-out-cubic',
  once: true,
  offset: 60,
  disable: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
})
