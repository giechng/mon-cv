import './style.css'
import 'aos/dist/aos.css'
import AOS from 'aos'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import QRCode from 'qrcode'
import {
  Award,
  BriefcaseBusiness,
  createElement,
  GraduationCap,
  Languages,
  Link2,
  Mail,
  Network,
  Phone,
  UserRound,
  Wrench,
} from 'lucide'

const dataElement = document.querySelector('#cv-data')
const app = document.querySelector('#app')

if (!dataElement || !app) {
  throw new Error('Les éléments requis pour afficher le CV sont introuvables.')
}

const storedLanguage = window.localStorage.getItem('cv-language') === 'en' ? 'en' : 'fr'

function localizeData(value) {
  if (Array.isArray(value)) return value.map(localizeData)
  if (!value || typeof value !== 'object') return value

  const keys = Object.keys(value)
  if (keys.length > 0 && keys.every((key) => key === 'fr' || key === 'en')) {
    return Object.hasOwn(value, storedLanguage) ? value[storedLanguage] : value.fr || ''
  }

  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localizeData(item)]))
}

const cv = localizeData(JSON.parse(dataElement.textContent))
const { labels } = cv
document.documentElement.lang = storedLanguage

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

function iconMarkup(iconNode, className = 'h-5 w-5 shrink-0') {
  return createElement(iconNode, {
    class: className,
    'aria-hidden': 'true',
    focusable: 'false',
  }).outerHTML
}

function headerLinkIcon(link, href) {
  const labelAndHref = `${link.label} ${href}`.toLocaleLowerCase('fr-FR')
  if (href.startsWith('mailto:')) return Mail
  if (href.startsWith('tel:')) return Phone
  return labelAndHref.includes('linkedin') || labelAndHref.includes('github')
    ? Network
    : Link2
}

function sectionHeading(title, description, iconNode) {
  return `
    <div class="mb-8 max-w-2xl">
      <h2 class="flex items-center gap-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
        <span aria-hidden="true" class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent">${iconMarkup(iconNode, 'h-5 w-5 text-primary')}</span>
        <span>${escapeHtml(title)}</span>
      </h2>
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
      ${skill.level ? `<span class="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">${escapeHtml(labels.level)}${storedLanguage === 'en' ? ':' : ' :'} ${escapeHtml(skill.level)}</span>` : ''}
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

    const key = category.toLocaleLowerCase(storedLanguage)
    const group = groups.get(key) || { category, skills: [] }
    group.skills.push(skill)
    groups.set(key, group)
  }

  return {
    groups: [...groups.values()].sort((left, right) => left.category.localeCompare(right.category, storedLanguage)),
    uncategorized,
  }
}

function formatMonth(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(value || '')
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12) return ''
  return new Intl.DateTimeFormat(storedLanguage === 'en' ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric' })
    .format(new Date(Number(match[1]), Number(match[2]) - 1, 1))
}

function dateRange(item) {
  return [formatMonth(item.startDate), formatMonth(item.endDate)].filter(Boolean).join(' – ')
}

function dateYear(value) {
  const match = /^(\d{4})(?:-(\d{2}))?$/.exec(value || '')
  if (!match || (match[2] && (Number(match[2]) < 1 || Number(match[2]) > 12))) return ''
  return match[1]
}

function educationYearRange(item) {
  const startYear = dateYear(item.startDate)
  const endYear = dateYear(item.endDate)
  if (startYear && endYear) return `${startYear} – ${endYear}`
  return startYear || endYear
}

function educationSortValue(item) {
  for (const value of [item.startDate, item.endDate]) {
    const match = /^(\d{4})(?:-(\d{2}))?$/.exec(value || '')
    if (!match) continue
    const month = match[2] ? Number(match[2]) : 1
    if (month >= 1 && month <= 12) return Number(match[1]) * 12 + month
  }
  return Number.POSITIVE_INFINITY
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
    .sort((left, right) => left.localeCompare(right, storedLanguage))
    .map((level) => ({ level, languages: groups.get(level) }))

  return { groups: [...orderedGroups, ...customGroups], unranked }
}

function canonicalLanguageLevel(value, orderedLevels) {
  const normalized = value.toLocaleLowerCase(storedLanguage).trim()
  const known = orderedLevels.find((item) => item.toLocaleLowerCase(storedLanguage) === normalized)
  if (known) return known

  const aliases = storedLanguage === 'en'
    ? ['bilingual', 'native', 'native / bilingual', 'native/bilingual']
    : ['bilingue', 'natif', 'natif / bilingue', 'bilingue/natif']
  const alias = aliases.includes(normalized)
    ? (storedLanguage === 'en' ? 'native / bilingual' : 'bilingue / natif')
    : ''
  return orderedLevels.find((item) => item.toLocaleLowerCase(storedLanguage) === alias) || value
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

function safeHttpLink(value) {
  const href = safeLink(value)
  if (!href) return ''
  return ['https:', 'http:'].includes(new URL(href).protocol) ? href : ''
}

const qrCodeTarget = safeHttpLink(cv.contact.qrUrl)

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
const groupedLanguages = groupLanguages(cv.languages, languageLevels)
const educationNewestFirst = cv.education
  .map((item, index) => ({ item, index }))
  .sort((left, right) => {
    const leftDate = educationSortValue(left.item)
    const rightDate = educationSortValue(right.item)
    if (!Number.isFinite(leftDate)) return Number.isFinite(rightDate) ? 1 : left.index - right.index
    if (!Number.isFinite(rightDate)) return -1
    return rightDate - leftDate || left.index - right.index
  })
  .map(({ item }) => item)

app.innerHTML = `
  <a class="sr-only fixed left-4 top-4 z-50 rounded-lg bg-white px-4 py-3 font-semibold text-slate-950 shadow-lg focus:not-sr-only" href="#main-content">${escapeHtml(labels.skipLink)}</a>
  <nav aria-label="${escapeHtml(labels.navigation)}" class="fixed inset-x-0 top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur print:hidden">
    <div class="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
      <div class="min-w-0 flex-1 overflow-x-auto">
        <ul class="flex w-max items-center gap-1">
          ${renderList(navigationItems, ([id, label]) => `
            <li><a class="inline-flex min-h-10 items-center rounded-full px-3 text-xs font-semibold text-slate-700 transition hover:bg-accent hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-4 sm:text-sm" href="#${id}">${escapeHtml(label)}</a></li>
          `)}
        </ul>
      </div>
      <div class="flex shrink-0 items-center rounded-full border border-slate-200 p-0.5" role="group" aria-label="${escapeHtml(labels.languagePicker)}">
        <button class="min-h-9 rounded-full px-2.5 text-xs font-semibold ${storedLanguage === 'fr' ? 'bg-accent text-primary' : 'text-slate-600'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" type="button" data-language="fr" aria-pressed="${storedLanguage === 'fr'}" aria-label="${escapeHtml(labels.showFrench)}">FR</button>
        <button class="min-h-9 rounded-full px-2.5 text-xs font-semibold ${storedLanguage === 'en' ? 'bg-accent text-primary' : 'text-slate-600'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" type="button" data-language="en" aria-pressed="${storedLanguage === 'en'}" aria-label="${escapeHtml(labels.showEnglish)}">EN</button>
      </div>
      <button class="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-primary px-4 text-xs font-semibold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm" type="button" id="print-cv">${escapeHtml(labels.print)}</button>
    </div>
  </nav>

  <main id="main-content" class="mx-auto max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pt-32 lg:px-8">
    <header class="grid grid-cols-[6rem_minmax(0,1fr)] gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm print:shadow-none print:!opacity-100 print:!transform-none md:grid-cols-[9rem_minmax(0,1fr)] md:items-stretch md:gap-7 md:p-8 lg:p-10" data-aos="fade-up">
      <div class="contents md:flex md:flex-col md:items-start md:gap-3 md:justify-between">
        ${photo
            ? `<img class="order-1 col-start-1 row-start-1 h-24 w-24 rounded-2xl border-4 border-accent object-cover shadow-sm md:order-none md:col-auto md:row-auto md:h-36 md:w-36" src="${photo.dataUrl}" alt="${escapeHtml(photo.alt || cv.header.name)}" />`
            : `<div aria-hidden="true" class="order-1 col-start-1 row-start-1 flex h-24 w-24 items-center justify-center rounded-2xl bg-primary text-3xl font-bold tracking-wide text-white md:order-none md:col-auto md:row-auto md:h-36 md:w-36 md:text-4xl">${escapeHtml(initials)}</div>`}
          ${cv.header.availability ? `<p class="order-5 col-span-2 inline-flex w-full max-w-full items-center justify-center rounded-lg border-2 border-primary-soft bg-accent px-3 py-2 text-center text-sm font-bold leading-5 text-primary-soft md:order-none md:col-auto md:w-36 md:px-1 md:py-1 md:text-[11px] md:leading-4">${escapeHtml(cv.header.availability)}</p>` : ''}
      </div>
      <div class="contents md:block md:max-w-3xl">
          <div class="order-6 col-span-2 mb-0 flex w-full flex-col gap-2 md:order-none md:col-auto md:mb-4 md:w-auto md:flex-row md:flex-wrap">
            <a class="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary print:hidden md:w-auto" href="#contact">${iconMarkup(Mail, 'h-4 w-4 shrink-0')}<span>${escapeHtml(labels.contactLink)}</span></a>
          ${renderList(cv.header.links, (link) => {
            const href = safeLink(link.href)
            return href
                ? `<a class="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:w-auto" href="${escapeHtml(href)}">${iconMarkup(headerLinkIcon(link, href), 'h-4 w-4 shrink-0')}<span>${escapeHtml(link.label)}</span></a>`
              : ''
          })}
        </div>
        <h1 class="order-2 col-start-2 row-start-1 flex w-full items-center text-[clamp(1.625rem,7vw,1.875rem)] leading-tight font-bold tracking-tight text-slate-950 md:order-none md:col-auto md:row-auto md:block md:text-4xl md:leading-normal lg:text-5xl" data-gsap-reveal>${escapeHtml(cv.header.name)}</h1>
        <p class="order-3 col-span-2 mt-0 w-full text-lg font-semibold leading-7 text-primary sm:text-xl md:order-none md:col-auto md:mt-2" data-gsap-reveal>${escapeHtml(cv.header.title)}</p>
        ${cv.header.tagline ? `<p class="order-4 col-span-2 mt-0 w-full max-w-2xl text-sm leading-6 text-slate-600 sm:text-base md:order-none md:col-auto md:mt-2">${escapeHtml(cv.header.tagline)}</p>` : ''}
        ${cv.header.intro ? `<p class="order-4 col-span-2 mt-0 w-full max-w-2xl text-sm leading-6 text-slate-700 sm:text-base md:order-none md:col-auto md:mt-3">${escapeHtml(cv.header.intro)}</p>` : ''}
      </div>
    </header>

    <section id="profile" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.profile, '', UserRound)}
      <p class="max-w-4xl text-base leading-8 text-slate-700 sm:text-lg">${escapeHtml(cv.profile.text)}</p>
    </section>

    <section id="experience" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.experience, labels.experienceIntro, BriefcaseBusiness)}
      <div class="relative grid gap-4 pl-6 sm:pl-8" data-experience-timeline>
        ${cv.experiences.length ? '<div aria-hidden="true" class="absolute bottom-7 left-1 top-7 w-px origin-top bg-primary/50 sm:left-2" data-experience-line></div>' : ''}
        ${renderList(cv.experiences, (experience) => `
          <article class="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:break-inside-avoid print:shadow-none sm:p-6">
            <span aria-hidden="true" class="absolute -left-6 top-6 h-2.5 w-2.5 rounded-full border-2 border-primary bg-white sm:-left-7"></span>
            <h3 class="text-lg font-bold leading-7 text-slate-950">${escapeHtml(experience.title)}</h3>
            <p class="mt-1 text-sm font-semibold text-primary">${escapeHtml(experience.organization)}</p>
            ${dateRange(experience) || experience.location ? `<p class="mt-2 text-sm text-slate-600">${escapeHtml([dateRange(experience), experience.location].filter(Boolean).join(' · '))}</p>` : ''}
            ${experience.description ? `<p class="mt-3 text-sm leading-6 text-slate-600">${escapeHtml(experience.description)}</p>` : ''}
          </article>
        `)}
      </div>
    </section>

    <section id="education" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.education, labels.educationIntro, GraduationCap)}
      <ol class="relative flex flex-col gap-5 lg:flex-row lg:gap-0 lg:pt-7 print:flex-col print:gap-4 print:pt-0" data-education-timeline>
        ${educationNewestFirst.length ? '<div aria-hidden="true" class="absolute bottom-3 left-3 top-7 w-0.5 origin-top bg-accent lg:bottom-auto lg:left-3 lg:right-3 lg:top-11 lg:h-0.5 lg:w-auto lg:origin-left print:bottom-3 print:left-3 print:right-auto print:top-3 print:h-auto print:w-0.5 print:origin-top" data-education-line></div>' : ''}
        ${renderList(educationNewestFirst, (item) => {
          const years = educationYearRange(item)
          return `
          <li class="relative min-w-0 pl-8 lg:flex-1 lg:px-3 lg:pt-7 print:flex-none print:pl-8 print:pt-0" data-education-card>
            <span aria-hidden="true" class="absolute left-0 top-4 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-primary bg-accent text-primary shadow-sm lg:left-1/2 lg:top-0 lg:-translate-x-1/2 print:left-0 print:top-4 print:translate-x-0">
              ${iconMarkup(GraduationCap, 'h-4 w-4')}
            </span>
            <article class="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:break-inside-avoid print:shadow-none sm:p-6">
              ${years ? `<p class="mb-3 inline-flex rounded-full bg-accent px-3 py-1 text-sm font-bold tracking-wide text-primary">${escapeHtml(years)}</p>` : ''}
              <h3 class="text-base font-bold leading-7 text-slate-950">${escapeHtml(item.degree)}</h3>
              ${item.institution ? `<p class="mt-2 text-sm font-medium text-slate-600">${escapeHtml(item.institution)}</p>` : ''}
              ${item.location ? `<p class="mt-2 text-sm text-slate-600">${escapeHtml(item.location)}</p>` : ''}
              ${item.description ? `<p class="mt-3 text-sm leading-6 text-slate-600">${escapeHtml(item.description)}</p>` : ''}
            </article>
          </li>
        `})}
      </ol>
    </section>

    <section id="skills" class="scroll-mt-28 border-b border-slate-200 py-12 print:!opacity-100 print:!transform-none sm:py-16" data-aos="fade-up">
      ${sectionHeading(labels.skills, labels.skillsIntro, Wrench)}
      <div class="grid gap-5">
        ${renderList(groupedSkills.groups, ({ category, skills }) => `
          <div class="rounded-2xl border border-accent bg-accent/30 p-4 print:break-inside-avoid sm:p-5">
            <h3 class="mb-3 text-sm font-bold uppercase tracking-wide text-primary">${escapeHtml(category)}</h3>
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
      ${sectionHeading(labels.languages, labels.languagesIntro, Languages)}
      <div class="grid gap-5">
        ${renderList(groupedLanguages.groups, ({ level, languages }) => {
          const rank = languageLevels.findIndex((item) => item.toLocaleLowerCase(storedLanguage) === level.toLocaleLowerCase(storedLanguage))
          const width = rank >= 0 ? Math.round(((languageLevels.length - rank) / languageLevels.length) * 100) : 0
          return `
            <div class="rounded-2xl border border-accent bg-accent/30 p-4 print:break-inside-avoid">
              <h3 class="text-sm font-bold uppercase tracking-wide text-primary">${escapeHtml(level)}</h3>
              ${rank >= 0 ? `<div aria-hidden="true" class="mt-3 h-1.5 overflow-hidden rounded-full bg-white/80"><span class="block h-full rounded-full bg-primary" style="width: ${width}%"></span></div>` : ''}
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
      ${sectionHeading(labels.certifications, '', Award)}
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
      ${sectionHeading(labels.contact, labels.contactIntro, Mail)}
      <div class="rounded-2xl bg-primary p-6 text-white print:border print:border-slate-300 print:bg-white print:text-slate-950 sm:p-8">
        ${cv.contact.message ? `<p class="text-base leading-7 text-white/90 print:text-slate-700">${escapeHtml(cv.contact.message)}</p>` : ''}
        <div class="${qrCodeTarget ? 'grid gap-6 md:grid-cols-[minmax(0,1fr)_10rem] md:items-stretch print:grid-cols-[minmax(0,1fr)_10rem]' : ''}">
          <div class="${qrCodeTarget ? 'md:h-28 md:justify-center md:gap-2 print:h-28 print:justify-center print:gap-2' : ''} flex flex-col">
            ${cv.contact.email && safeLink(`mailto:${cv.contact.email}`) ? `<p class="mt-3 md:mt-0 print:mt-0"><a class="inline-flex max-w-full min-w-0 items-center gap-2 font-semibold text-white underline underline-offset-4 print:text-slate-950" href="${escapeHtml(safeLink(`mailto:${cv.contact.email}`))}">${iconMarkup(Mail, 'h-4 w-4 shrink-0')}<span class="min-w-0 break-all sm:break-normal">${escapeHtml(cv.contact.email)}</span></a></p>` : ''}
            ${cv.contact.phone && safeLink(`tel:${cv.contact.phone}`) ? `<p class="mt-2 md:mt-0 print:mt-0"><a class="inline-flex items-center gap-2 font-semibold text-white underline underline-offset-4 print:text-slate-950" href="${escapeHtml(safeLink(`tel:${cv.contact.phone}`))}">${iconMarkup(Phone, 'h-4 w-4 shrink-0')}<span>${escapeHtml(cv.contact.phone)}</span></a></p>` : ''}
          </div>
          ${qrCodeTarget ? `
            <div class="mt-6 flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left md:mt-0 md:h-28 md:w-40 md:flex-col md:justify-center md:gap-1 md:text-center print:mt-0 print:h-28 print:w-40 print:flex-col print:justify-center print:gap-1 print:break-inside-avoid">
              <a class="block shrink-0 rounded-xl bg-white p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" href="${escapeHtml(qrCodeTarget)}">
                <img class="h-36 w-36 md:h-24 md:w-24 print:h-24 print:w-24" id="contact-qr" alt="${escapeHtml(cv.contact.qrAlt)}" />
              </a>
              <p class="max-w-full break-all text-sm font-semibold text-white underline underline-offset-4 print:hidden md:hidden">
                <a href="${escapeHtml(qrCodeTarget)}">${escapeHtml(qrCodeTarget)}</a>
              </p>
            </div>
            <p class="hidden mt-3 text-sm text-white print:text-slate-950" id="qr-code-error" role="status" aria-live="polite"></p>
          ` : ''}
        </div>
        ${!qrCodeTarget && cv.contact.qrUrl ? `<p class="mt-3 text-sm text-white print:text-slate-950" role="status">${storedLanguage === 'fr' ? 'L’adresse du QR code est invalide.' : 'The QR code address is invalid.'}</p>` : ''}
      </div>
    </section>

    <footer class="border-t border-slate-200 pt-6 text-center text-xs text-slate-500">
      <span>${escapeHtml(labels.footer)} · ${escapeHtml(cv.header.name)}</span>
      <span aria-hidden="true"> · </span>
      <a class="font-semibold text-primary underline underline-offset-2" href="./mentions-legales.html">${escapeHtml(labels.legalNotice)}</a>
    </footer>
  </main>
`

document.title = `${cv.header.name} — ${cv.header.title}`
document.querySelectorAll('[data-language]').forEach((button) => {
  button.addEventListener('click', () => {
    window.localStorage.setItem('cv-language', button.dataset.language)
    window.location.reload()
  })
})
const qrCodeImage = document.querySelector('#contact-qr')
const qrCodeReady = qrCodeImage
  ? QRCode.toDataURL(qrCodeTarget, {
      errorCorrectionLevel: 'Q',
      margin: 1,
      width: 256,
      color: { dark: '#000000', light: '#ffffff' },
    }).then(async (dataUrl) => {
      qrCodeImage.src = dataUrl
      if (typeof qrCodeImage.decode === 'function') await qrCodeImage.decode()
    }).catch((error) => {
      const errorMessage = document.querySelector('#qr-code-error')
      errorMessage.classList.remove('hidden')
      errorMessage.textContent = storedLanguage === 'fr'
        ? 'Le QR code n’a pas pu être généré.'
        : 'The QR code could not be generated.'
      console.error('Failed to generate the contact QR code.', error)
    })
  : Promise.resolve()

document.querySelector('#print-cv').addEventListener('click', async () => {
  await qrCodeReady
  window.print()
})

gsap.registerPlugin(ScrollTrigger)

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

AOS.init({
  duration: 550,
  easing: 'ease-out-cubic',
  once: true,
  offset: 60,
  disable: prefersReducedMotion,
})

if (!prefersReducedMotion) {
  gsap.fromTo(
    '[data-gsap-reveal]',
    { autoAlpha: 0.72, y: 6 },
    { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.06, ease: 'power1.out' },
  )

  const timeline = document.querySelector('[data-experience-timeline]')
  const timelineLine = document.querySelector('[data-experience-line]')
  if (timeline && timelineLine) {
    gsap.fromTo(timelineLine, { scaleY: 0 }, {
      scaleY: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: timeline,
        start: 'top 75%',
        end: 'bottom 45%',
        scrub: 0.5,
      },
    })
  }

  const educationTimeline = document.querySelector('[data-education-timeline]')
  const educationLine = document.querySelector('[data-education-line]')
  const educationCards = gsap.utils.toArray('[data-education-card]')
  if (educationTimeline && educationLine && educationCards.length) {
    const educationMedia = gsap.matchMedia()
    educationMedia.add({
      desktop: '(min-width: 1024px)',
      mobile: '(max-width: 1023px)',
    }, ({ conditions }) => {
      const scaleProperty = conditions.desktop ? 'scaleX' : 'scaleY'

      gsap.fromTo(educationLine, { [scaleProperty]: 0 }, {
        [scaleProperty]: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: educationTimeline,
          start: 'top 80%',
          end: 'bottom 40%',
          scrub: 0.35,
        },
      })

      gsap.fromTo(educationCards, { autoAlpha: 0, y: 8 }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.28,
        stagger: 0.07,
        ease: 'power1.out',
        scrollTrigger: {
          trigger: educationTimeline,
          start: 'top 82%',
          once: true,
        },
      })
    })
  }
}
