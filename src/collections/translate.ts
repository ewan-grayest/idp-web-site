import type { CollectionConfig, GlobalConfig } from 'payload'

import { hasTranslatableFields } from '../lib/translateFields'

const BUTTON = '/components/admin/translate/TranslateButton#TranslateButton'

/**
 * «Перевести» beside «Сохранить» (Ewan, 2026-12-14): fills the other content languages from the one being edited, by
 * AI translation (src/lib/translateJobs.ts). Added to every collection with a translatable field, so a collection
 * added later gets it too; the languages it offers come from the site's localization config.
 */
export function withTranslateButton(config: CollectionConfig): CollectionConfig {
  if (!hasTranslatableFields(config.fields)) return config
  const components = config.admin?.components
  return {
    ...config,
    admin: {
      ...config.admin,
      components: { ...components, edit: { ...components?.edit, beforeDocumentControls: [...(components?.edit?.beforeDocumentControls ?? []), BUTTON] } },
    },
  }
}

/** The same for a global */
export function withTranslateButtonGlobal(config: GlobalConfig): GlobalConfig {
  if (!hasTranslatableFields(config.fields)) return config
  const components = config.admin?.components
  return {
    ...config,
    admin: {
      ...config.admin,
      components: {
        ...components,
        elements: { ...components?.elements, beforeDocumentControls: [...(components?.elements?.beforeDocumentControls ?? []), BUTTON] },
      },
    },
  }
}
