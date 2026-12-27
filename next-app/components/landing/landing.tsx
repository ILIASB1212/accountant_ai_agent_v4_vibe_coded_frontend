"use client"

import Link from "next/link"
import {
  ArrowDown,
  ArrowUpRight,
  ArrowUp,
  Menu,
  Plus,
  RotateCcw,
  X,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { LanguageSelect, useLanguage } from "@/components/language-provider"
import type { CameraFrame } from "./scene"
import styles from "./landing.module.css"

const stops = [
  "debut",
  "balance",
  "garde",
  "route",
  "recuperation",
  "acces",
  "ouverture",
]
const navigation = [
  ["debut", "Début"],
  ["balance", "La balance"],
  ["garde", "L’agent"],
  ["acces", "Accès"],
]
const views = [
  {
    label: "Garde",
    description:
      "Le garde-fou contrôle le sujet et les tentatives de contournement.",
    notes: [
      "TVA à l’export → acceptée",
      "Hors sujet → bloqué",
      "Contournement → bloqué",
    ],
  },
  {
    label: "Route",
    description:
      "L’agent oriente la question vers les sources marocaines pertinentes.",
    notes: [
      "TVA export → cgi_maroc",
      "compte 6111 → plan_comptable_marocain",
      "Normes comptables → cgnc_maroc",
    ],
  },
  {
    label: "Récupération",
    description:
      "La taille des points illustre la pertinence des passages retrouvés.",
    notes: [
      "Sens de la question → Dense",
      "Termes précis → BM25",
      "Passages pertinents → contexte",
    ],
  },
]
const sources = ["CGI", "CGNC", "Plan comptable", "Lois de finances", "RAS"]
const entries = [
  {
    name: "Créer mon cabinet",
    detail: "Créez votre compte, puis ouvrez l’espace de votre cabinet.",
    href: "/signup",
  },
  {
    name: "Rejoindre avec un code",
    detail:
      "Inscrivez-vous, saisissez le code d’invitation et attendez l’approbation du propriétaire.",
    href: "/signup?intent=join",
  },
  {
    name: "Se connecter",
    detail: "Retrouvez votre espace de travail.",
    href: "/workspace",
  },
]

function moveTo(id: string) {
  return document
    .getElementById(id)
    ?.scrollIntoView({ block: "start", behavior: "instant" })
}

function isInteractive(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    Boolean(
      target.isContentEditable ||
      target.closest("input, textarea, select, button, a, [role='textbox']")
    )
  )
}

export function Landing({ fonts }: { fonts: string }) {
  const { locale, t } = useLanguage()
  const root = useRef<HTMLElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const counter = useRef<HTMLSpanElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const firstMenuLink = useRef<HTMLAnchorElement>(null)
  const camera = useRef<CameraFrame>({
    stop: 0,
    progress: 0,
    pointerX: 0,
    pointerY: 0,
    weights: 0,
    direction: 1,
  })
  const [active, setActive] = useState(0)
  const [weights, setWeights] = useState(0)
  const [enabled, setEnabled] = useState(true)
  const [animated, setAnimated] = useState(false)
  const [menu, setMenu] = useState(false)
  const number = new Intl.NumberFormat(
    locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-MA"
  )
  const amount = (value: number) => number.format(value) + " " + t("MAD")
  const onBalance = active === 1

  useEffect(() => {
    camera.current.direction = locale === "ar" ? -1 : 1
  }, [locale])

  useEffect(() => {
    camera.current.weights = weights
  }, [weights])

  useEffect(() => {
    const container = host.current
    const page = root.current
    if (!container || !page || !enabled) return
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    let dispose: (() => void) | undefined
    let generation = 0
    function deactivate() {
      generation++
      dispose?.()
      dispose = undefined
      page?.style.removeProperty("--intro")
    }
    async function activate() {
      deactivate()
      setAnimated(false)
      if (preference.matches || !container || !page) return
      const request = generation
      try {
        const [three, scene] = await Promise.all([
          import("three"),
          import("./scene"),
        ])
        if (request !== generation) return
        dispose = scene.mountScene(
          three,
          container,
          () => camera.current,
          (value) => {
            if (counter.current)
              counter.current.textContent = String(value).padStart(3, "0")
            page.style.setProperty(
              "--intro",
              String(Math.max(0, (value - 32) / 68))
            )
          },
          () => {
            deactivate()
            setAnimated(false)
          }
        )
        setAnimated(true)
      } catch {
        setAnimated(false)
      }
    }
    void activate()
    preference.addEventListener("change", activate)
    return () => {
      preference.removeEventListener("change", activate)
      deactivate()
    }
  }, [enabled])

  useEffect(() => {
    const page = root.current
    if (!page) return
    const sections = Array.from(
      page.querySelectorAll<HTMLElement>("[data-stop]")
    )
    let raf = 0
    let loopTimer: number | undefined
    let previousY = window.scrollY
    function refresh() {
      raf = 0
      const y = window.scrollY
      const viewport = window.innerHeight
      let index = 0
      for (let i = 1; i < sections.length; i++) {
        if (
          sections[i].getBoundingClientRect().top <=
          Math.min(80, viewport * 0.12)
        )
          index = i
      }
      const section = sections[index]
      const top = section.getBoundingClientRect().top
      const range = Math.max(
        1,
        section.offsetHeight - (animated ? viewport : 0)
      )
      const progress = Math.max(0, Math.min(1, -top / range))
      camera.current.stop = index
      camera.current.progress = progress
      page?.style.setProperty("--progress", String(progress))
      setActive(index)
      const atEnd =
        index === stops.length - 1 &&
        y + viewport >= document.documentElement.scrollHeight - 3
      if (!atEnd && loopTimer !== undefined) {
        window.clearTimeout(loopTimer)
        loopTimer = undefined
      }
      if (
        animated &&
        !menu &&
        atEnd &&
        y > previousY &&
        loopTimer === undefined &&
        document.activeElement === document.body
      ) {
        loopTimer = window.setTimeout(() => {
          loopTimer = undefined
          if (!document.hidden && document.activeElement === document.body)
            moveTo(stops[0])
        }, 1100)
      }
      previousY = y
    }
    function schedule() {
      if (!raf) raf = requestAnimationFrame(refresh)
    }
    function pointer(event: PointerEvent) {
      if (event.pointerType !== "mouse") return
      camera.current.pointerX = (event.clientX / window.innerWidth) * 2 - 1
      camera.current.pointerY = (event.clientY / window.innerHeight) * 2 - 1
    }
    function shortcuts(event: KeyboardEvent) {
      if (
        menu ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.repeat ||
        isInteractive(event.target)
      )
        return
      const lateral =
        event.key === "ArrowRight"
          ? camera.current.direction
          : event.key === "ArrowLeft"
            ? -camera.current.direction
            : 0
      const step =
        event.key === "ArrowDown" || (event.code === "Space" && !event.shiftKey)
          ? 1
          : event.key === "ArrowUp" ||
              (event.code === "Space" && event.shiftKey)
            ? -1
            : lateral
      if (!step) return
      const next = camera.current.stop + step
      if (next < 0) return
      event.preventDefault()
      moveTo(stops[next % stops.length])
    }
    refresh()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    window.addEventListener("pointermove", pointer, { passive: true })
    window.addEventListener("keydown", shortcuts)
    return () => {
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      window.removeEventListener("pointermove", pointer)
      window.removeEventListener("keydown", shortcuts)
      cancelAnimationFrame(raf)
      window.clearTimeout(loopTimer)
    }
  }, [animated, menu])

  useEffect(() => {
    if (!menu) return
    firstMenuLink.current?.focus()
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(false)
        opener.current?.focus()
      }
    }
    function desktop(event: MediaQueryListEvent) {
      if (event.matches) setMenu(false)
    }
    const wide = window.matchMedia("(min-width: 640px)")
    wide.addEventListener("change", desktop)
    window.addEventListener("keydown", close)
    return () => {
      wide.removeEventListener("change", desktop)
      window.removeEventListener("keydown", close)
    }
  }, [menu])

  function go(step: number) {
    moveTo(stops[step])
  }

  return (
    <main
      className={`${styles.page} ${fonts}`}
      ref={root}
      data-animated={animated}
      data-light={onBalance && !menu}
      data-stop-index={active}
    >
      <div className={styles.backdrop} aria-hidden="true" />
      <div className={styles.canvas} ref={host} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />
      <header className={styles.header}>
        <a className={styles.brand} href="#debut">
          <span className={styles.mark} aria-hidden="true" />
          {t("Accountant AI")}
        </a>
        <nav
          className={styles.desktopNav}
          aria-label={t("Navigation de la page")}
        >
          {navigation.slice(1).map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {t(label)}
            </a>
          ))}
        </nav>
        <div className={styles.headerActions}>
          <div className={styles.language}>
            <LanguageSelect />
          </div>
          <button
            className={styles.menuToggle}
            type="button"
            ref={opener}
            aria-expanded={menu}
            aria-controls={menu ? "landing-menu" : undefined}
            aria-label={t(menu ? "Fermer le menu" : "Ouvrir le menu")}
            onClick={() => setMenu(!menu)}
          >
            {menu ? (
              <X aria-hidden="true" size={22} />
            ) : (
              <Menu aria-hidden="true" size={22} />
            )}
          </button>
        </div>
      </header>
      {menu && (
        <nav
          className={styles.phoneMenu}
          id="landing-menu"
          aria-label={t("Navigation de la page")}
          onBlur={(event) => {
            if (
              event.relatedTarget instanceof Node &&
              !event.currentTarget.contains(event.relatedTarget) &&
              event.relatedTarget !== opener.current
            )
              setMenu(false)
          }}
        >
          {navigation.map(([id, label], index) => (
            <a
              key={id}
              ref={index === 0 ? firstMenuLink : undefined}
              href={`#${id}`}
              onClick={() => setMenu(false)}
            >
              {t(label)}
              <ArrowDown aria-hidden="true" />
            </a>
          ))}
          <Link href="/workspace">
            {t("Se connecter")}
            <ArrowUpRight aria-hidden="true" />
          </Link>
          <div className={styles.phoneLanguage}>
            <LanguageSelect />
          </div>
        </nav>
      )}
      <div inert={menu}>
        <section
          id="debut"
          className={`${styles.section} ${styles.hero}`}
          data-stop
        >
          <div className={`${styles.frame} ${styles.heroFrame}`}>
            <div className={styles.heroType}>
              <h1>{t("Le chiffre, éclairé.")}</h1>
            </div>
            <div className={styles.introDetail}>
              <p>{t("L’assistant IA des fiduciaires marocaines.")}</p>
              <a href="#balance" className={styles.explore}>
                {t("Explorer")}
                <ArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
            <span className={styles.counter} aria-hidden="true">
              <span ref={counter}>000</span>
              <span> / 100</span>
            </span>
          </div>
        </section>
        <section
          id="balance"
          className={`${styles.section} ${styles.balance}`}
          data-stop
        >
          <div className={`${styles.frame} ${styles.balanceFrame}`}>
            <div className={styles.balanceTitle}>
              <span className={styles.example}>{t("Exemple")}</span>
              <h2>{t("Chaque débit cherche son crédit.")}</h2>
              <p>{t("Écriture fictive à des fins d’illustration.")}</p>
            </div>
            <div
              className={styles.balanceData}
              aria-live="polite"
              aria-atomic="true"
            >
              <div className={`${styles.chip} ${styles.debit}`}>
                <span>{t("Débit")}</span>
                <strong>{amount(1200 + weights * 100)}</strong>
              </div>
              <div className={`${styles.chip} ${styles.credit}`}>
                <span>{t("Crédit")}</span>
                <strong>{amount(1200)}</strong>
                <small>
                  {t("Écart")} <b>{amount(weights * 100)}</b>
                </small>
              </div>
            </div>
            <div className={styles.balanceActions}>
              <button
                type="button"
                onClick={() => setWeights((value) => Math.min(value + 1, 9))}
                disabled={weights >= 9}
              >
                <Plus size={17} aria-hidden="true" />
                {t("Déposer un poids")}
              </button>
              {weights > 0 && (
                <button type="button" onClick={() => setWeights(0)}>
                  <RotateCcw size={15} aria-hidden="true" />
                  {t("Rééquilibrer")}
                </button>
              )}
            </div>
          </div>
        </section>
        {views.map((view, index) => (
          <section
            key={view.label}
            id={stops[index + 2]}
            className={`${styles.section} ${styles.agent}`}
            data-stop
          >
            <div className={`${styles.frame} ${styles.agentFrame}`}>
              <div className={styles.agentCopy}>
                {index === 0 && (
                  <p className={styles.sequenceTitle}>
                    {t("Une question, trois regards.")}
                  </p>
                )}
                <div className={styles.modeLinks}>
                  {views.map((tab, tabIndex) => (
                    <a
                      key={tab.label}
                      href={`#${stops[tabIndex + 2]}`}
                      aria-current={tabIndex === index ? "location" : undefined}
                    >
                      {t(tab.label)}
                    </a>
                  ))}
                </div>
                <h2>{t(view.label)}</h2>
                <p>{t(view.description)}</p>
                {index === 1 && (
                  <ul className={styles.sources}>
                    {sources.map((source) => (
                      <li key={source}>{t(source)}</li>
                    ))}
                  </ul>
                )}
                {index === 2 && (
                  <p className={styles.ratio}>
                    <small>{t("Pondération illustrée")}</small>
                    <bdi>{t("Dense 70 % / BM25 30 %")}</bdi>
                  </p>
                )}
              </div>
              <ul className={styles.notes} aria-label={t("Exemple")}>
                {view.notes.map((note) => (
                  <li key={note}>
                    <bdi>{t(note)}</bdi>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
        <section
          id="acces"
          className={`${styles.section} ${styles.entries}`}
          data-stop
        >
          <div className={`${styles.frame} ${styles.entryFrame}`}>
            <h2>{t("Votre accès au cabinet.")}</h2>
            <div className={styles.cards}>
              {entries.map((entry, index) => (
                <Link
                  key={entry.name}
                  href={entry.href}
                  className={styles.card}
                >
                  <span className={styles.cardIndex} aria-hidden="true">
                    0{index + 1}
                  </span>
                  <ArrowUpRight
                    className={styles.cardArrow}
                    size={23}
                    aria-hidden="true"
                  />
                  <h3>{t(entry.name)}</h3>
                  <p>{t(entry.detail)}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section
          id="ouverture"
          className={`${styles.section} ${styles.finale}`}
          data-stop
        >
          <div className={`${styles.frame} ${styles.finaleFrame}`}>
            <h2>{t("Ouvrez votre cabinet.")}</h2>
            <Link className={styles.finalLink} href="/signup">
              {t("Créer mon cabinet")}
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <footer className={styles.footer}>
              <span>{t("QuickBooks · À venir")}</span>
              <p>
                {t(
                  "Accountant AI est un assistant. Il ne remplace pas un expert-comptable qualifié."
                )}
              </p>
            </footer>
          </div>
        </section>
      </div>
      <div className={styles.controls} inert={menu}>
        <button
          type="button"
          className={styles.motionToggle}
          onClick={() => {
            if (enabled) setAnimated(false)
            setEnabled(!enabled)
          }}
        >
          {t(enabled ? "Arrêter les animations" : "Activer les animations")}
        </button>
        <span className={styles.progress} aria-hidden="true">
          {String(active + 1).padStart(2, "0")}
          <i />
          {String(stops.length).padStart(2, "0")}
        </span>
        <button
          type="button"
          className={styles.next}
          onClick={() => go((active + 1) % stops.length)}
        >
          {t(
            active === stops.length - 1 ? "Revenir au début" : "Étape suivante"
          )}
          {active === stops.length - 1 ? (
            <ArrowUp size={16} aria-hidden="true" />
          ) : (
            <ArrowDown size={16} aria-hidden="true" />
          )}
        </button>
      </div>
    </main>
  )
}
