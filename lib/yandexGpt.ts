import axios from 'axios';

interface SentimentResult {
  sentiment: 'positive' | 'neutral' | 'negative';
  score: number;
  reason: string;
}

interface YandexGptMessage {
  role: 'system' | 'user' | 'assistant';
  text: string;
}

interface YandexGptRequest {
  modelUri: string;
  completionOptions: {
    stream: boolean;
    temperature: number;
    maxTokens: string;
  };
  messages: YandexGptMessage[];
}

interface YandexGptResponse {
  result: {
    alternatives: Array<{
      message: {
        role: string;
        text: string;
      };
      status: string;
    }>;
    usage: {
      inputTextTokens: string;
      completionTokens: string;
      totalTokens: string;
    };
    modelVersion: string;
  };
}

const SYSTEM_PROMPT = `Ты — эксперт по анализу тональности HR-коммуникаций.

Проанализируй сообщение HR-специалиста и определи его эмоциональную тональность.

ВАЖНО: Это HR-коммуникации, поэтому:
- Вежливый отказ кандидату НЕ является негативным сообщением
- Оценивай СТИЛЬ написания, а не содержание решения
- Позитивное = доброжелательный тон, поддержка, конструктивность, эмпатия
- Негативное = грубость, раздражение, безразличие, холодность
- Нейтральное = формальный стиль без выраженных эмоций

Ответь ТОЛЬКО в формате JSON без дополнительного текста:
{
  "sentiment": "positive" или "neutral" или "negative",
  "score": число от -1.0 до 1.0 (где -1 максимально негативное, 1 максимально позитивное),
  "reason": "краткое объяснение на русском языке (1-2 предложения)"
}`;

class YandexGptService {
  private apiUrl = 'https://llm.api.cloud.yandex.net/foundationModels/v1/completion';

  async analyzeSentiment(message: string): Promise<SentimentResult> {
    const apiKey = process.env.YANDEX_GPT_API_KEY;
    const folderId = process.env.YANDEX_GPT_FOLDER_ID;

    if (!apiKey || !folderId) {
      throw new Error('YandexGPT credentials not configured');
    }

    const requestBody: YandexGptRequest = {
      modelUri: `gpt://${folderId}/yandexgpt-lite`,
      completionOptions: {
        stream: false,
        temperature: 0.1,
        maxTokens: '200'
      },
      messages: [
        { role: 'system', text: SYSTEM_PROMPT },
        { role: 'user', text: `Проанализируй это сообщение:\n\n"${message}"` }
      ]
    };

    try {
      const response = await axios.post<YandexGptResponse>(
        this.apiUrl,
        requestBody,
        {
          headers: {
            'Authorization': `Api-Key ${apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const text = response.data.result.alternatives[0]?.message.text;

      if (!text) {
        throw new Error('Empty response from YandexGPT');
      }

      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error(`Invalid JSON response: ${text}`);
      }

      const result = JSON.parse(jsonMatch[0]) as SentimentResult;

      if (!['positive', 'neutral', 'negative'].includes(result.sentiment)) {
        result.sentiment = 'neutral';
      }

      result.score = Math.max(-1, Math.min(1, result.score));

      return result;
    } catch (error) {
      console.error('YandexGPT Analysis Error:', error);

      return {
        sentiment: 'neutral',
        score: 0,
        reason: 'Не удалось проанализировать сообщение'
      };
    }
  }

  async analyzeBatch(messages: string[]): Promise<SentimentResult[]> {
    const results: SentimentResult[] = [];

    for (const message of messages) {
      if (message.trim().length < 5) {
        results.push({
          sentiment: 'neutral',
          score: 0,
          reason: 'Сообщение слишком короткое для анализа'
        });
        continue;
      }

      const result = await this.analyzeSentiment(message);
      results.push(result);

      await new Promise(resolve => setTimeout(resolve, 200));
    }

    return results;
  }
}

export const yandexGptService = new YandexGptService();
