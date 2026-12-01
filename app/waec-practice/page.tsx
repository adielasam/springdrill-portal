import type { Metadata } from "next";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { SiteStyles } from "../components/SiteStyles";
import { DoodleBooks, DoodleCloud, DoodleFlask, DoodleLeaf, DoodlePencilFlat, DoodlePlane, DoodleSparkle } from "../components/Doodles";
import WaecPractice from "./WaecPractice";
import { PACK_SUBJECTS } from "./packs";

export const metadata: Metadata = {
  title: "Free WAEC Practice — WASSCE Questions With Answers | SpringDrill",
  description:
    "Practise WAEC WASSCE questions free — Mathematics objective questions with answers and explanations. No sign-up, works offline, and installs on your phone or Windows computer.",
  keywords: [
    "WAEC practice",
    "WASSCE practice questions",
    "WAEC questions and answers",
    "free WAEC practice",
    "WAEC Mathematics practice",
    "WAEC practice offline",
    "WASSCE objective questions",
    "SpringDrill",
  ],
  alternates: { canonical: "/waec-practice" },
  openGraph: {
    title: "Free WAEC Practice — SpringDrill",
    description:
      "Free WASSCE practice sets with answers and explanations. No sign-up, works offline, installs on your device.",
    url: "/waec-practice",
    type: "website",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "SpringDrill — free WAEC practice" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free WAEC Practice — SpringDrill",
    description:
      "Free WASSCE practice sets with answers and explanations. No sign-up, works offline.",
    images: ["/og-image.jpg"],
  },
};

// Public WAEC practice: free quick sets, no sign-in, no paywall. Questions
// come from static JSON packs (public/waec-packs/) cached by the service
// worker, so a set works fully offline once the page has loaded once.
// Scores are kept on the device only — the WAEC sample has no sync.
// Follows the tool-page layout: shared header/menu + footer, Template 1
// cartoon scene, ChunkFive headings and Spring Drill green. The scene
// shows at every width (mobile parity).
const PRACTICE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "SpringDrill WAEC Practice",
  url: "https://springdrill-portal.vercel.app/waec-practice",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Any (web browser)",
  description:
    "Free WAEC WASSCE practice sets for Mathematics, with answers and explanations. No sign-up; works offline once loaded.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "NGN" },
  isAccessibleForFree: true,
};

const WAEC_STYLES = `
  /* Dashboard canvas: pale blue (#f0f6ff, the reference UI's canvas),
     carrying the Template 1 scene and white cards. Brand green stays
     the accent throughout; nothing here uses the reference's navy. */
  .sd-section.sd-wp-section { background: #f0f6ff; border-top-color: #dbe7f5; }
  .sd-wp-intro { font-size: 1.05rem; line-height: 1.7; color: #5a6b63; max-width: 720px; margin: 0 0 28px 0; }
  .sd-wp-card { background: #ffffff; border: 1px solid #dce6df; border-radius: 20px; padding: 30px; box-shadow: 0 2px 6px rgba(18, 50, 39, 0.06), 0 18px 40px rgba(18, 50, 39, 0.10); }
  .sd-wp-status { font-size: 0.9rem; color: #5a6b63; margin: 0 0 8px 0; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .sd-wp-dot { width: 10px; height: 10px; border-radius: 50%; background: #007a4d; flex: none; }
  .sd-wp-dot-off { background: #d9930d; }
  .sd-wp-offline-ready { color: #004d34; font-weight: 600; }
  .sd-wp-note { font-size: 0.9rem; line-height: 1.6; color: #5a6b63; margin: 8px 0; }
  .sd-wp-error { font-size: 0.95rem; line-height: 1.6; color: #7a1f1f; background: #fdf2f2; border: 1px solid #f0b6b6; border-radius: 10px; padding: 14px 16px; margin: 16px 0; }
  .sd-wp-card button:focus-visible { outline: 3px solid #fec60d; outline-offset: 2px; }

  /* Progress dashboard: honest stats from local history only. */
  .sd-wp-dash { background: #123227; border-radius: 18px; padding: 24px 24px 20px; margin: 18px 0 24px 0; color: #ffffff; box-shadow: 0 12px 28px rgba(18, 50, 39, 0.18); }
  .sd-wp-dash-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
  .sd-wp-dash-title { font-family: var(--font-chunkfive, Georgia, 'Times New Roman', serif); font-size: 1.3rem; font-weight: 400; margin: 0; color: #ffffff; }
  .sd-wp-dash-sub { font-size: 0.85rem; color: #b9d8c9; }
  .sd-wp-dash-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  .sd-wp-stat { background: #ffffff; border-radius: 14px; padding: 16px; color: #123227; box-shadow: 0 2px 8px rgba(18, 50, 39, 0.10); }
  .sd-wp-stat-num { display: block; font-family: var(--font-chunkfive, Georgia, 'Times New Roman', serif); font-size: 1.9rem; line-height: 1.1; color: #007a4d; }
  .sd-wp-stat-label { display: block; font-weight: 800; font-size: 0.95rem; margin-top: 4px; }
  .sd-wp-stat-sub { display: block; font-size: 0.8rem; color: #5a6b63; margin-top: 2px; line-height: 1.4; }
  .sd-wp-dash-empty { font-size: 0.9rem; color: #d7ece1; margin: 14px 0 0 0; line-height: 1.6; }
  .sd-wp-reset { margin-top: 16px; background: transparent; border: 1px solid #5b8570; color: #d7ece1; border-radius: 999px; min-height: 40px; padding: 8px 18px; font-weight: 700; font-size: 0.88rem; cursor: pointer; transition: border-color 0.15s ease, color 0.15s ease; }
  .sd-wp-reset:hover { border-color: #d7ece1; color: #ffffff; }
  .sd-wp-reset-confirm { margin-top: 16px; background: rgba(255, 255, 255, 0.08); border: 1px solid #5b8570; border-radius: 12px; padding: 14px 16px; }
  .sd-wp-reset-confirm p { margin: 0 0 12px 0; font-size: 0.9rem; line-height: 1.6; color: #ffffff; }
  .sd-wp-reset-actions { display: flex; gap: 10px; flex-wrap: wrap; }
  .sd-wp-reset-yes { background: #b3372f; color: #ffffff; border: none; border-radius: 999px; min-height: 42px; padding: 8px 18px; font-weight: 700; cursor: pointer; }
  .sd-wp-reset-no { background: transparent; border: 1px solid #b9d8c9; color: #ffffff; border-radius: 999px; min-height: 42px; padding: 8px 18px; font-weight: 700; cursor: pointer; }

  /* Feature chips: real features only, one line each. */
  .sd-wp-features { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 24px 0; padding: 0; }
  .sd-wp-features li { font-size: 0.85rem; font-weight: 700; color: #004d34; background: #eef6f1; border-radius: 999px; padding: 7px 13px; }

  /* Mode cards. */
  .sd-wp-modes { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 0 0 24px 0; }
  .sd-wp-mode-card { text-align: left; background: #ffffff; border: 2px solid #dce6df; border-radius: 18px; padding: 20px; cursor: pointer; color: #123227; font-family: inherit; transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease; }
  .sd-wp-mode-card:hover { border-color: #9dc3b1; box-shadow: 0 6px 18px rgba(18, 50, 39, 0.08); transform: translateY(-1px); }
  .sd-wp-mode-card-active { border-color: #007a4d; background: #f2faf5; box-shadow: 0 8px 22px rgba(0, 122, 77, 0.16); }
  .sd-wp-mode-icon { width: 48px; height: 48px; border-radius: 14px; background: #123227; color: #fec60d; display: flex; align-items: center; justify-content: center; margin-bottom: 12px; }
  .sd-wp-mode-card-active .sd-wp-mode-icon { background: #007a4d; color: #ffffff; }
  .sd-wp-mode-name { display: block; font-family: var(--font-chunkfive, Georgia, 'Times New Roman', serif); font-size: 1.25rem; font-weight: 400; margin-bottom: 4px; }
  .sd-wp-mode-desc { display: block; font-size: 0.9rem; line-height: 1.55; color: #5a6b63; }
  .sd-wp-mode-tag { display: inline-block; margin-top: 10px; font-size: 0.78rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: #004d34; background: #eef6f1; border-radius: 999px; padding: 4px 10px; }
  .sd-wp-mode-card-active .sd-wp-mode-tag { background: #007a4d; color: #ffffff; }

  /* Subject cards: a responsive grid, so a growing subject list lays out
     gracefully instead of assuming a fixed number of subjects. */
  .sd-wp-subjects { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0 0 4px 0; }
  .sd-wp-subject-card { display: flex; align-items: center; gap: 14px; text-align: left; width: 100%; background: #ffffff; border: 2px solid #dce6df; border-radius: 16px; padding: 16px; cursor: pointer; color: #123227; font-family: inherit; transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease; }
  .sd-wp-subject-card:hover { border-color: #9dc3b1; box-shadow: 0 6px 16px rgba(18, 50, 39, 0.08); transform: translateY(-1px); }
  .sd-wp-subject-card-active { border-color: #007a4d; background: #f2faf5; }
  .sd-wp-subject-mono { flex: none; width: 44px; height: 44px; border-radius: 50%; background: #eef6f1; color: #007a4d; font-weight: 800; font-size: 1.05rem; display: flex; align-items: center; justify-content: center; }
  .sd-wp-subject-card-active .sd-wp-subject-mono { background: #007a4d; color: #ffffff; }
  .sd-wp-subject-text { flex: 1; min-width: 0; }
  .sd-wp-subject-name { display: block; font-weight: 800; font-size: 1.02rem; }
  .sd-wp-subject-meta { display: block; font-size: 0.85rem; color: #5a6b63; margin-top: 2px; }
  .sd-wp-subject-check { margin-left: auto; flex: none; width: 28px; height: 28px; border-radius: 50%; border: 2px solid #dce6df; display: flex; align-items: center; justify-content: center; color: transparent; font-weight: 800; }
  .sd-wp-subject-card-active .sd-wp-subject-check { background: #007a4d; border-color: #007a4d; color: #ffffff; }

  .sd-wp-field { border: 0; padding: 0; margin: 0 0 20px 0; }
  .sd-wp-field-label { font-weight: 800; color: #123227; margin-bottom: 10px; font-size: 1rem; padding: 0; }
  .sd-wp-choice-row { display: flex; flex-wrap: wrap; gap: 8px; }
  .sd-wp-choice { min-height: 44px; padding: 8px 16px; border-radius: 999px; border: 1px solid #9dc3b1; background: #ffffff; color: #004d34; font-weight: 700; font-size: 0.9rem; cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }
  .sd-wp-choice:hover { border-color: #007a4d; }
  .sd-wp-choice-active { background: #007a4d !important; border-color: #007a4d !important; color: #ffffff !important; }
  .sd-wp-btn { min-height: 50px; padding: 13px 26px; border-radius: 999px; border: none; background: #007a4d; color: #ffffff; font-weight: 800; font-size: 1.02rem; cursor: pointer; transition: background 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease; }
  .sd-wp-btn:hover { background: #00603d; box-shadow: 0 6px 16px rgba(0, 122, 77, 0.25); }
  .sd-wp-btn-start { width: 100%; font-size: 1.1rem; min-height: 54px; }
  .sd-wp-btn-secondary { min-height: 48px; padding: 12px 20px; border-radius: 999px; border: 1px solid #9dc3b1; background: #ffffff; color: #004d34; font-weight: 700; font-size: 0.95rem; cursor: pointer; transition: border-color 0.15s ease; }
  .sd-wp-btn-secondary:hover:not(:disabled) { border-color: #007a4d; }
  .sd-wp-btn-secondary:disabled { opacity: 0.45; cursor: default; }
  .sd-wp-install { display: block; margin-top: 16px; min-height: 48px; padding: 12px 20px; border-radius: 999px; border: 1px solid #9dc3b1; background: #eef6f1; color: #004d34; font-weight: 700; font-size: 0.95rem; cursor: pointer; }
  .sd-wp-install-note { font-size: 0.9rem; color: #004d34; font-weight: 600; margin: 16px 0 0 0; }
  .sd-wp-history { margin-top: 28px; border-top: 1px solid #e6efe9; padding-top: 20px; }
  .sd-wp-history h3 { font-size: 1.05rem; font-weight: 800; color: #123227; margin: 0 0 10px 0; }
  .sd-wp-history ul { list-style: none; margin: 0; padding: 0; }
  .sd-wp-history-item { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #eef6f1; font-size: 0.95rem; color: #123227; }
  .sd-wp-history-item:last-child { border-bottom: none; }
  .sd-wp-badge { font-size: 0.8rem; font-weight: 700; color: #004d34; background: #eef6f1; border-radius: 999px; padding: 4px 10px; white-space: nowrap; }

  /* Pre-quiz instruction modal: a dark overlay dims the setup
     dashboard behind it, and a white floating card carries the quiz
     title, intro and rules. The card scrolls internally on short
     screens so the Start button is always reachable. */
  .sd-wp-modal-overlay { position: fixed; inset: 0; z-index: 200; background: rgba(18, 50, 39, 0.62); display: flex; align-items: center; justify-content: center; padding: 20px; overflow-y: auto; }
  .sd-wp-modal-card { position: relative; width: 100%; max-width: 560px; max-height: calc(100dvh - 40px); overflow-y: auto; background: #ffffff; border-radius: 24px; padding: 32px 30px 26px; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.35); margin: auto; }
  .sd-wp-modal-title { font-size: 1.6rem; line-height: 1.25; font-weight: 800; color: #123227; margin: 0 0 10px 0; }
  .sd-wp-modal-intro { font-size: 1rem; line-height: 1.65; color: #3c4a44; margin: 0 0 18px 0; }
  .sd-wp-modal-rules { list-style: disc; margin: 0 0 24px 0; padding: 0 0 0 22px; text-align: left; }
  .sd-wp-modal-rules li { font-size: 0.98rem; line-height: 1.65; color: #123227; margin-bottom: 8px; }
  .sd-wp-modal-rules li::marker { color: #007a4d; }
  .sd-wp-modal-start { width: 100%; font-size: 1.1rem; min-height: 54px; }
  .sd-wp-modal-start:hover { background: #00603d; box-shadow: 0 0 0 4px rgba(0, 122, 77, 0.18), 0 10px 24px rgba(0, 122, 77, 0.30); transform: scale(1.02); }
  .sd-wp-modal-back { display: block; margin: 14px auto 0; background: transparent; border: none; padding: 8px 12px; color: #007a4d; font-weight: 700; font-size: 0.92rem; cursor: pointer; font-family: inherit; }
  .sd-wp-modal-back:hover { text-decoration: underline; }

  /* Quiz screen. The run header sticks under the sticky site header
     (64px) so the timer and Submit stay visible on long questions. */
  .sd-wp-run-head { position: sticky; top: 72px; z-index: 50; display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; background: #ffffff; border-radius: 16px; padding: 10px 12px; box-shadow: 0 2px 6px rgba(18, 50, 39, 0.06), 0 10px 24px rgba(18, 50, 39, 0.10); }
  .sd-wp-run-title { font-weight: 800; color: #123227; font-size: 1.05rem; }
  .sd-wp-run-tools { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  /* Timer pill: a sleek bordered pill — green border and text on white,
     never a filled highlight. Low time turns the border and text red. */
  .sd-wp-timer { font-variant-numeric: tabular-nums; font-weight: 800; font-size: 1.02rem; background: #ffffff; color: #004d34; border: 2px solid #007a4d; border-radius: 999px; padding: 8px 16px; white-space: nowrap; }
  .sd-wp-timer-low { border-color: #b3372f; color: #b3372f; }
  /* Submit stays quiet next to the questions: an outline button, white
     background with green text and border. */
  .sd-wp-btn-submit { min-height: 44px; padding: 10px 20px; font-size: 0.95rem; background: #ffffff; color: #007a4d; border: 2px solid #007a4d; }
  .sd-wp-btn-submit:hover { background: #eef6f1; box-shadow: none; }
  .sd-wp-progress-row { display: flex; align-items: center; gap: 12px; margin-bottom: 22px; }
  .sd-wp-progress-track { flex: 1; height: 10px; border-radius: 999px; background: #e6efe9; overflow: hidden; }
  .sd-wp-progress-fill { height: 100%; background: #007a4d; border-radius: 999px; transition: width 0.3s ease; }
  .sd-wp-progress-pct { font-variant-numeric: tabular-nums; font-weight: 800; color: #004d34; font-size: 0.9rem; min-width: 38px; text-align: right; }
  /* The question block scrolls into view on set start and question
     change: this margin holds it clear of the sticky site header (64px)
     + the sticky run header (~64px) + breathing room, so the stem and
     top options can never slide under the sticky bar. The mobile value
     is taller because the run header wraps to two rows there. */
  .sd-wp-question { scroll-margin-top: 148px; }
  .sd-wp-q-meta { display: flex; gap: 8px; flex-wrap: wrap; margin: 0 0 10px 0; }
  .sd-wp-chip { font-size: 0.78rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: #004d34; background: #eef6f1; border-radius: 999px; padding: 5px 11px; }
  .sd-wp-stem { font-size: 1.2rem; line-height: 1.65; font-weight: 700; color: #123227; margin: 0 0 20px 0; white-space: pre-wrap; overflow-wrap: break-word; }
  /* Five options lay out two per row on desktop, one per row on phones. */
  .sd-wp-options { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .sd-wp-option { display: flex; align-items: flex-start; gap: 12px; text-align: left; min-height: 56px; padding: 16px; border-radius: 16px; border: 2px solid #dce6df; background: #ffffff; color: #123227; font-size: 1rem; line-height: 1.55; cursor: pointer; font-family: inherit; transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease; }
  .sd-wp-option:hover:not(:disabled) { border-color: #007a4d; box-shadow: 0 4px 14px rgba(18, 50, 39, 0.08); transform: translateY(-1px); }
  .sd-wp-option:disabled { cursor: default; }
  .sd-wp-option-letter { flex: none; width: 30px; height: 30px; border-radius: 10px; background: #eef6f1; color: #004d34; font-weight: 800; display: flex; align-items: center; justify-content: center; font-size: 0.9rem; }
  .sd-wp-option-picked { border-color: #007a4d; background: #e6f5ec; box-shadow: 0 4px 14px rgba(0, 122, 77, 0.14); }
  .sd-wp-option-picked .sd-wp-option-letter { background: #007a4d; color: #ffffff; }
  .sd-wp-option-correct { border-color: #007a4d !important; background: #e6f5ec !important; }
  .sd-wp-option-correct .sd-wp-option-letter { background: #007a4d; color: #ffffff; }
  .sd-wp-option-wrong { border-color: #d96a6a !important; background: #fdf2f2 !important; }
  .sd-wp-option-wrong .sd-wp-option-letter { background: #d96a6a; color: #ffffff; }
  .sd-wp-feedback { margin-top: 16px; border-radius: 14px; padding: 16px 18px; font-size: 0.95rem; line-height: 1.65; }
  .sd-wp-feedback p { margin: 0 0 6px 0; }
  .sd-wp-feedback p:last-child { margin-bottom: 0; }
  .sd-wp-feedback-good { background: #e6f5ec; border: 1px solid #9dc3b1; color: #123227; }
  .sd-wp-feedback-bad { background: #fdf2f2; border: 1px solid #f0b6b6; color: #123227; }
  .sd-wp-expl { color: #3c4a44; }
  .sd-wp-nav { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 26px; }
  .sd-wp-answered { font-weight: 800; color: #123227; font-size: 0.95rem; font-variant-numeric: tabular-nums; text-align: center; }
  /* Next drives forward momentum: solid SpringDrill Green, sized to
     match the Previous outline button beside it. */
  .sd-wp-btn-nav { min-height: 48px; padding: 12px 24px; font-size: 0.95rem; }
  .sd-wp-grid { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 18px; }
  /* Circular question indicators, exactly three states: unanswered
     light gray, answered solid green, current white with a thick green
     ring. border-box keeps every state the same 40px size. */
  .sd-wp-grid-btn { box-sizing: border-box; width: 40px; height: 40px; border-radius: 50%; border: 2px solid #dce6df; background: #f2f4f3; color: #5a6b63; font-weight: 700; font-size: 0.9rem; cursor: pointer; transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
  .sd-wp-grid-btn:hover { border-color: #007a4d; }
  .sd-wp-grid-current { background: #ffffff !important; border: 3px solid #007a4d !important; color: #004d34 !important; box-shadow: 0 0 0 2px rgba(0, 122, 77, 0.25); }
  .sd-wp-grid-answered { background: #007a4d !important; border-color: #007a4d !important; color: #ffffff !important; }
  .sd-wp-kbd-hint { font-size: 0.85rem; color: #5a6b63; text-align: center; margin: 14px 0 0 0; }
  .sd-wp-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 24px; }

  /* Review screen. */
  .sd-wp-score { background: linear-gradient(135deg, #123227 0%, #004d34 100%); border-radius: 20px; padding: 32px 26px; margin-bottom: 8px; color: #ffffff; text-align: center; scroll-margin-top: 80px; box-shadow: 0 12px 28px rgba(18, 50, 39, 0.18); }
  .sd-wp-score-pct { font-family: var(--font-chunkfive, Georgia, 'Times New Roman', serif); font-size: 3rem; line-height: 1; color: #fec60d; margin: 0 0 8px 0; }
  .sd-wp-score-big { font-size: 1.3rem; font-weight: 800; color: #ffffff; margin: 0 0 6px 0; }
  .sd-wp-score-meta { margin: 0; color: #d7ece1; font-size: 0.95rem; }
  .sd-wp-score-note { margin: 10px 0 0 0; color: #b9d8c9; font-size: 0.88rem; }
  .sd-wp-review-q { border: 1px solid #dce6df; border-radius: 18px; padding: 22px; margin-top: 18px; background: #ffffff; box-shadow: 0 4px 16px rgba(18, 50, 39, 0.07); }
  .sd-wp-review-options { list-style: none; margin: 0 0 12px 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .sd-wp-review-option { display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px; border-radius: 12px; border: 1px solid #dce6df; font-size: 0.98rem; line-height: 1.55; color: #123227; }
  .sd-wp-review-option .sd-wp-badge { margin-left: auto; }

  /* Disabled primary buttons: visibly inactive, never a dead-looking
     control. */
  .sd-wp-btn:disabled { opacity: 0.5; cursor: default; }
  .sd-wp-btn:disabled:hover { background: #007a4d; box-shadow: none; }

  @media (max-width: 700px) {
    .sd-wp-card { padding: 20px 16px; }
    .sd-wp-modes { grid-template-columns: 1fr; }
    .sd-wp-subjects { grid-template-columns: 1fr; }
    .sd-wp-options { grid-template-columns: 1fr; }
    .sd-wp-review-options { grid-template-columns: 1fr; }
    .sd-wp-dash-grid { gap: 8px; }
    .sd-wp-stat { padding: 12px 10px; }
    .sd-wp-stat-num { font-size: 1.5rem; }
    .sd-wp-btn, .sd-wp-btn-secondary, .sd-wp-install { width: 100%; text-align: center; }
    .sd-wp-run-tools { width: 100%; }
    .sd-wp-run-tools .sd-wp-btn { width: auto; flex: 1; }
    .sd-wp-question { scroll-margin-top: 208px; }
    .sd-wp-stem { font-size: 1.1rem; }
    .sd-wp-nav .sd-wp-btn-secondary { width: auto; flex: 1; }
    .sd-wp-nav .sd-wp-btn-nav { width: auto; flex: 1; }
    .sd-wp-modal-overlay { padding: 12px; }
    .sd-wp-modal-card { padding: 26px 20px 22px; border-radius: 20px; }
    .sd-wp-modal-title { font-size: 1.4rem; }
    .sd-wp-kbd-hint { display: none; }
  }
`;

export default async function WaecPracticePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // ?subject=<slug> preselects a subject on the setup screen (used by
  // footer links). Validated against the pack list — unknown values fall
  // back to the default subject, never trusted blindly.
  const rawSubject = (await searchParams).subject;
  const subjectParam = Array.isArray(rawSubject) ? rawSubject[0] : rawSubject;
  const initialSubject = PACK_SUBJECTS.find((s) => s.slug === subjectParam)?.slug;

  return (
    <>
      <SiteStyles />
      <style>{WAEC_STYLES}</style>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PRACTICE_JSON_LD) }} />
      <div className="sd-page sd-contact-page" id="top">
        <SiteHeader variant="tool" />
        <main>
          <section className="sd-section sd-section-soft sd-wp-section">
            {/* Full-colour Template 1 scene, same language as the home and
                tool pages — behind the content at every width. The
                practice card stays opaque and fully clear. */}
            <div className="sd-scene" aria-hidden="true">
              <svg className="sd-scene-svg" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">
                <path d="M 660 0 C 580 120, 500 250, 450 380 C 420 460, 405 530, 400 600 L 1200 600 L 1200 0 Z" fill="#C7EFEE" />
                <path d="M 620 600 C 640 500, 740 450, 840 470 C 940 490, 1020 440, 1100 470 C 1150 488, 1180 520, 1200 540 L 1200 600 Z" fill="#4D9F5F" />
                <path d="M 760 600 C 780 530, 880 500, 980 520 C 1060 536, 1130 520, 1200 540 L 1200 600 Z" fill="#3E8A4E" />
              </svg>
              <span className="sd-doodle sd-doodle-float" style={{ top: '4%', left: '4%', width: 64, animationDuration: '7s', animationDelay: '-1s' }}><DoodleCloud fill="#DDEDE8" /></span>
              <span className="sd-doodle sd-doodle-float" style={{ top: '6%', left: '22%', width: 18, animationDuration: '6s', animationDelay: '-1s' }}><DoodleSparkle fill="#FEC60D" /></span>
              <span className="sd-doodle sd-doodle-float" style={{ top: '3%', right: '6%', width: 130, animationDuration: '8s', animationDelay: '-1.5s' }}><DoodlePlane /></span>
              <span className="sd-doodle sd-doodle-float" style={{ top: '12%', right: '16%', width: 48, opacity: 0.9, animationDuration: '8s', animationDelay: '-2s' }}><DoodleCloud fill="#ffffff" /></span>
              <span className="sd-doodle sd-doodle-float" style={{ top: '20%', right: '30%', width: 16, animationDuration: '6.5s', animationDelay: '-2s' }}><DoodleSparkle fill="#ffffff" /></span>
              <span className="sd-doodle sd-doodle-float" style={{ top: '34%', left: '2%', width: 26, animationDuration: '7s', animationDelay: '-2.5s' }}><DoodleLeaf fill="#2F7A3E" stroke="#1E5A2A" rotate={25} /></span>
              <span className="sd-doodle sd-doodle-float" style={{ top: '55%', right: '1.8%', width: 24, animationDuration: '6.5s', animationDelay: '-2s' }}><DoodleLeaf fill="#7CB85C" stroke="#2F7A3E" rotate={-15} /></span>
              <span className="sd-doodle sd-doodle-float" style={{ bottom: '30%', left: '3%', width: 16, animationDuration: '6.5s', animationDelay: '-2s' }}><DoodleSparkle fill="#8FD4CB" /></span>
              <span className="sd-doodle sd-doodle-float" style={{ bottom: '5%', left: '3.5%', width: 42, animationDuration: '8s', animationDelay: '-2s' }}><DoodleFlask /></span>
              <span className="sd-doodle sd-doodle-float" style={{ bottom: '5%', right: '2.5%', width: 78, animationDuration: '7s', animationDelay: '-1s' }}><DoodleBooks /></span>
              <span className="sd-doodle sd-doodle-float" style={{ bottom: '14%', right: '12%', width: 20, animationDuration: '7.5s', animationDelay: '-3s' }}><DoodleSparkle fill="#FEC60D" /></span>
              <span className="sd-doodle sd-doodle-float" style={{ bottom: '6%', left: '46%', width: 88, animationDuration: '7s', animationDelay: '-1.5s' }}><DoodlePencilFlat /></span>
            </div>
            <div className="sd-wrap">
              <p className="sd-eyebrow">Free WAEC practice</p>
              <h1 className="sd-h2">Practise WAEC questions, free.</h1>
              <p className="sd-wp-intro">
                Timed WASSCE objective sets with answers and explanations.
                No sign-up, and it works offline once loaded.
              </p>
              <WaecPractice initialSubject={initialSubject} />
            </div>
          </section>
        </main>
        <SiteFooter />
      </div>
      {/* No PencilCursor on this tool page: the follower covered live quiz
          text and buttons in preview (options, Next/Previous, the Start
          button, Study-card and reset copy). The custom cursor must never
          cover interactive text on tool pages, so this page keeps the
          native cursor. */}
    </>
  );
}
