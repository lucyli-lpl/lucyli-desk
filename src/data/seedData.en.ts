/**
 * English versions of the ShipLog seed content, by record id.
 *
 * ShipLog data is editable (local storage or Supabase), so a translation is only shown while the
 * Chinese field still matches the original seed text. Once a field is edited, the edited text
 * shows as is (with a small language tag), so a stale translation never covers new content.
 */
import type { DecisionLog, Project } from '../types';
import type { Lang } from '../i18n';
import { SEED_DECISIONS, SEED_PROJECTS } from './seedData';

type ProjectText = Partial<Pick<Project, 'tagline' | 'next_action' | 'scope_in' | 'scope_out'>>;
type DecisionText = Partial<Pick<DecisionLog, 'title' | 'context' | 'decision' | 'alternatives_rejected'>>;

const PROJECTS_EN: Record<string, ProjectText> = {
  '11111111-1111-4111-8111-111111111101': {
    tagline: 'An AI product idea radar Skill with zero account-ban risk (X + Show HN + Product Hunt)',
    next_action: 'Create the ai-product-scout repo on GitHub and run git push -u origin main',
    scope_in: 'SKILL.md (6 AI Product Taste rules) + a login-free FxTwitter fetch script + bilingual README',
    scope_out: 'No personal X cookies, no heavy backend scrapers, no paid official API',
  },
  '11111111-1111-4111-8111-111111111102': {
    tagline: 'Project management, decision log and launch desk for an AI PM portfolio',
    next_action: 'Connect a Supabase project, run schema.sql, fill in .env and deploy',
    scope_in: 'Progress board + per-project searchable decision docs + GitHub/X/Xiaohongshu launch tips',
    scope_out: 'No multi-user permissions, no complex Gantt charts, no redundant fields',
  },
  '11111111-1111-4111-8111-111111111103': {
    tagline: 'Turning a static AI design pattern library into 6 interactive micro-sandbox cards',
    next_action:
      'Lock the 6 most classic AI interaction patterns (inline rewrite, confidence highlighting, human confirmation boundaries...) and ship v1 this weekend',
    scope_in: '6 AI pattern cards with real interactive motion + one-click copy of the implementation prompt',
    scope_out: 'No more endless new entries: freeze v1.0 and get it 100% done first',
  },
  '11111111-1111-4111-8111-111111111104': {
    tagline: 'An interactive archive of a lost civilization (an experiment in narrative and retro visual taste)',
    next_action: 'Finish 3 complete archive pages + add 1 AI decryption easter egg, then ship',
    scope_in: '3 highly polished interactive archives + immersive typography, sound and motion details',
    scope_out: 'No endless world-building plotlines: focus on "remember the taste within 10 seconds"',
  },
  '11111111-1111-4111-8111-111111111105': {
    tagline: 'An MVP that extracts semantic signals and customer insight from B2B sales conversations',
    next_action:
      'Cut the heavy CRM module and focus on "paste a sales call transcript, get a deal-risk card in 10 seconds"',
    scope_in: 'One page: paste a sales conversation, get structured cards of buying points, objections and next steps',
    scope_out: 'Absolutely no full CRM CRUD or complex account system',
  },
};

const DECISIONS_EN: Record<string, DecisionText> = {
  '22222222-2222-4222-8222-222222222201': {
    title: 'Drop every scraper that needs a personal X cookie; go fully zero-ban-risk',
    context:
      'I need to keep watching X for small, sharp AI project ideas, but using local browser cookies risks bans and risk-control flags.',
    decision:
      'Use a no-account setup: public aggregators (PromptShipped / Show HN / Product Hunt) plus the login-free FxTwitter API to fill in single tweets.',
    alternatives_rejected:
      'twitter-cli / bird CLI (they read local cookies, ban risk); the official Basic API ($200/month, poor value).',
  },
  '22222222-2222-4222-8222-222222222202': {
    title: 'Let the portfolio manager switch seamlessly between Supabase and local mode, usable within 2 days',
    context: 'I want Supabase for data, but the database isn’t set up yet and I don’t want config to block progress.',
    decision:
      'Ship a complete Supabase schema.sql and a standard client wrapper first. Without .env it runs in a localStorage demo mode; add the keys and it switches to Supabase.',
    alternatives_rejected:
      'A hard dependency on a backend API, or complex multi-tenant OAuth login (would slow down shipping a personal tool).',
  },
  '22222222-2222-4222-8222-222222222203': {
    title: 'Freeze at 6 interactive cards and escape the "living doc never ends" trap',
    context: 'As a living library, ai-design-patterns could grow forever and never reach a "shipped" milestone.',
    decision:
      'Lock v1.0 to real, playable cards for 6 high-frequency AI interaction patterns; ship it and link it from my personal Astro site.',
    alternatives_rejected: 'Keep collecting 50+ static screenshot cases and lay them out later.',
  },
  '22222222-2222-4222-8222-222222222204': {
    title: 'Cut the customer-management CRUD; focus on one "conversation risk card"',
    context: 'Doing semantic analysis and CRM data management at once is too wide; a solo build would very likely stall.',
    decision:
      'Rebuild it as a minimal one-page tool: paste a sales conversation, get structured buying points and a deal-risk card in 10 seconds.',
    alternatives_rejected: 'A complete mini B2B CRM.',
  },
};

/** Field text in the visitor's language, plus which language it is actually in when no translation applies. */
export interface Shown {
  text: string;
  only?: Lang;
}

const hasCJK = (s: string) => /[一-鿿]/.test(s);

function show(current: string, seed: string | undefined, en: string | undefined, lang: Lang): Shown {
  if (lang === 'zh') return { text: current };
  if (en !== undefined && seed !== undefined && current === seed) return { text: en };
  // edited or new content: show it as written, tagged if it is Chinese
  return { text: current, only: hasCJK(current) ? 'zh' : undefined };
}

export function projectText(p: Project, field: keyof ProjectText, lang: Lang): Shown {
  const seed = SEED_PROJECTS.find((s) => s.id === p.id)?.[field];
  return show(p[field], seed, PROJECTS_EN[p.id]?.[field], lang);
}

export function decisionText(d: DecisionLog, field: keyof DecisionText, lang: Lang): Shown {
  const seed = SEED_DECISIONS.find((s) => s.id === d.id)?.[field];
  return show(d[field], seed, DECISIONS_EN[d.id]?.[field], lang);
}
