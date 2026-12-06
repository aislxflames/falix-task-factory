import { randomUUID } from 'crypto'

export interface LLMRequest {
  model: string
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
  max_tokens?: number
  response_format?: { type: string }
}

export interface LLMResponse {
  choices: Array<{
    index: number
    message: { role: string; content: string }
    finish_reason: string
  }>
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
}

export interface LLMConfig {
  provider: string
  baseUrl: string
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
}

export class LLMClient {
  private config: LLMConfig
  private maxRetries = 3
  private baseDelay = 1000

  constructor(config: LLMConfig) {
    this.config = config
  }

  async chatCompletion(request: LLMRequest): Promise<string> {
    const response = await this.makeRequestWithRetry('/chat/completions', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(this.buildBody(request))
    })

    const content = response.choices[0]?.message?.content || ''
    return this.extractJsonFromResponse(content)
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    }

    if (this.config.apiKey && this.config.apiKey !== 'local') {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`
    }

    return headers
  }

  private buildBody(request: LLMRequest): Omit<LLMRequest, 'baseUrl'> {
    return {
      model: request.model,
      messages: request.messages,
      temperature: request.temperature ?? this.config.temperature,
      max_tokens: request.max_tokens ?? this.config.maxTokens,
      response_format: request.response_format
    }
  }

  private async makeRequestWithRetry(
    path: string,
    options: RequestInit & { body: string }
  ): Promise<LLMResponse> {
    let lastError: Error | null = null
    let lastStatus = 0

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        const url = this.getUrl(path)
        const response = await fetch(url, options)
        lastStatus = response.status

        if (response.ok) {
          const data = await response.json()
          return this.normalizeResponse(data)
        }

        if (response.status === 429 || response.status === 503) {
          const delay = this.calculateDelay(attempt)
          lastError = new Error(`Rate limited (status: ${response.status}), retrying in ${delay}ms`)
          await this.sleep(delay)
          continue
        }

        const text = await response.text()
        lastError = new Error(`HTTP ${response.status}: ${text}`)
        break
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error))
        const delay = this.calculateDelay(attempt)
        await this.sleep(delay)
      }
    }

    throw lastError || new Error('Unknown error during LLM request')
  }

  private getUrl(path: string): string {
    let baseUrl = this.config.baseUrl

    if (!baseUrl.endsWith('/')) {
      baseUrl = baseUrl + '/'
    }

    const cleanPath = path.startsWith('/') ? path : '/' + path
    return baseUrl + cleanPath.replace(/^\/+/, '')
  }

  private normalizeResponse(data: unknown): LLMResponse {
    if (typeof data === 'object' && data !== null && 'choices' in data) {
      return data as LLMResponse
    }
    return { choices: [{ index: 0, message: { role: 'assistant', content: '' }, finish_reason: 'stop' }] }
  }

  private extractJsonFromResponse(content: string): string {
    if (!content) return ''

    const jsonFencePattern = /```(?:json)?\s*([\s\S]*?)\s*```/
    const fenceMatch = content.match(jsonFencePattern)

    if (fenceMatch && fenceMatch[1]) {
      return this.cleanExtractedJson(fenceMatch[1])
    }

    const trimmed = content.trim()
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      return this.cleanExtractedJson(trimmed)
    }

    return content
  }

  private cleanExtractedJson(json: string): string {
    try {
      const parsed = JSON.parse(json)
      return JSON.stringify(parsed)
    } catch {
      return json
    }
  }

  private calculateDelay(attempt: number): number {
    const delay = this.baseDelay * Math.pow(2, attempt)
    const jitter = Math.random() * 0.5 * delay
    return delay + jitter
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  async generateTaskSpec(prompt: string): Promise<string> {
    const request: LLMRequest = {
      model: this.config.model,
      messages: [
        { role: 'system', content: 'You are a helpful assistant that returns valid JSON only. Never include markdown formatting or code fences. Return clean JSON.' },
        { role: 'user', content: prompt }
      ],
      temperature: this.config.temperature,
      max_tokens: this.config.maxTokens,
      response_format: { type: 'json_object' }
    }

    return this.chatCompletion(request)
  }

  async generateWithPrompt(prompt: string): Promise<string> {
    const request: LLMRequest = {
      model: this.config.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: this.config.temperature,
      max_tokens: this.config.maxTokens
    }

    return this.chatCompletion(request)
  }
}

export function createLLMClient(config: LLMConfig): LLMClient {
  return new LLMClient(config)
}