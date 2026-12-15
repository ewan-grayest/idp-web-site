/**
 * AI translation of content between the site's languages: the server settings, read from the environment.
 * Pure: the «Диагностика» page and the translator both read them through here.
 *
 * GigaChat (Sber) by default: free for individuals within its Freemium tokens, Russian, and so
 * reachable from the host in Russia, unlike Gemini (refuses Russia) or OpenRouter (left Russia in June 2026). Any
 * service with an OpenAI-compatible chat API can take its place with TRANSLATE_PROVIDER=openai: YandexGPT, Cloud.ru
 * Foundation Models, DeepSeek, or Ollama on a computer of one's own.
 */

export type TranslateProvider = 'gigachat' | 'openai'

export type TranslateSettings = {
  provider: TranslateProvider
  /** GigaChat: the «Authorization key» from its project page. OpenAI-compatible: the API key, or empty for none */
  apiKey: string
  /** Where `/chat/completions` is */
  apiUrl: string
  model: string
  /** GigaChat only: where the key is exchanged for a token, and the key's scope */
  authUrl: string
  scope: string
}

export const GIGACHAT_DEFAULTS = {
  apiUrl: 'https://gigachat.devices.sberbank.ru/api/v1',
  authUrl: 'https://ngw.devices.sberbank.ru:9443/api/v2/oauth',
  model: 'GigaChat-2-Max',
  // Individuals; businesses have GIGACHAT_API_B2B (prepaid) or GIGACHAT_API_CORP (postpaid)
  scope: 'GIGACHAT_API_PERS',
} as const

/** Why translation is off or cannot work; a message key of the «Диагностика» page and of the translate drawer */
export type SettingsProblem = 'translateOff' | 'translateProviderInvalid' | 'translateUrlMissing' | 'translateUrlInvalid' | 'translateModelMissing'

const isHttpUrl = (value: string) => {
  try {
    return /^https?:$/.test(new URL(value).protocol)
  } catch {
    return false
  }
}

/** The settings, or why there are none. Translation is on once TRANSLATE_API_KEY is set (or, for another service, its address) */
export function translateSettings(env: NodeJS.ProcessEnv = process.env): { settings: TranslateSettings } | { problem: SettingsProblem } {
  const get = (name: string) => env[name]?.trim() || ''
  const rawProvider = get('TRANSLATE_PROVIDER').toLowerCase() || 'gigachat'
  if (rawProvider !== 'gigachat' && rawProvider !== 'openai') return { problem: 'translateProviderInvalid' }
  const provider: TranslateProvider = rawProvider
  const apiKey = get('TRANSLATE_API_KEY')
  const apiUrl = get('TRANSLATE_API_URL').replace(/\/+$/, '')

  if (provider === 'gigachat') {
    if (!apiKey) return { problem: 'translateOff' }
    if (apiUrl && !isHttpUrl(apiUrl)) return { problem: 'translateUrlInvalid' }
    return {
      settings: {
        provider,
        apiKey,
        apiUrl: apiUrl || GIGACHAT_DEFAULTS.apiUrl,
        model: get('TRANSLATE_MODEL') || GIGACHAT_DEFAULTS.model,
        authUrl: GIGACHAT_DEFAULTS.authUrl,
        scope: get('TRANSLATE_SCOPE') || GIGACHAT_DEFAULTS.scope,
      },
    }
  }
  // A local Ollama needs no key, so for another service its address alone turns translation on
  if (!apiUrl) return { problem: apiKey ? 'translateUrlMissing' : 'translateOff' }
  if (!isHttpUrl(apiUrl)) return { problem: 'translateUrlInvalid' }
  const model = get('TRANSLATE_MODEL')
  if (!model) return { problem: 'translateModelMissing' }
  return { settings: { provider, apiKey, apiUrl, model, authUrl: '', scope: '' } }
}
