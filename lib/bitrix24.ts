import axios from 'axios';

interface BitrixUser {
  ID: string;
  NAME: string;
  LAST_NAME: string;
  PERSONAL_PHOTO?: string;
  WORK_DEPARTMENT?: string;
  ACTIVE: boolean;
}

interface BitrixMessage {
  id: string;
  text: string;
  author_id: string;
  date: string;
}

interface BitrixSession {
  id: string;
  chat_id: string;
  operator_id: string;
  date_create: string;
}

interface BitrixResponse<T> {
  result: T;
  error?: string;
  error_description?: string;
}

class Bitrix24Service {
  private get baseUrl(): string {
    const url = process.env.BITRIX24_WEBHOOK_URL;
    if (!url) throw new Error('BITRIX24_WEBHOOK_URL not configured');
    return url.replace(/\/$/, '');
  }

  private async request<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const url = `${this.baseUrl}/${method}`;

    try {
      const response = await axios.post<BitrixResponse<T>>(url, params);

      if (response.data.error) {
        throw new Error(`Bitrix24 API Error: ${response.data.error_description || response.data.error}`);
      }

      return response.data.result;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        throw new Error(`Bitrix24 Request Failed: ${error.message}`);
      }
      throw error;
    }
  }

  async getOperators(): Promise<BitrixUser[]> {
    const result = await this.request<BitrixUser[]>('user.get', {
      filter: { ACTIVE: true },
      select: ['ID', 'NAME', 'LAST_NAME', 'PERSONAL_PHOTO', 'WORK_DEPARTMENT']
    });

    return result;
  }

  async getUser(userId: string): Promise<BitrixUser | null> {
    const result = await this.request<BitrixUser[]>('user.get', {
      filter: { ID: userId }
    });

    return result[0] || null;
  }

  async getOpenLineSessions(dateFrom?: Date): Promise<BitrixSession[]> {
    const params: Record<string, unknown> = {
      select: ['id', 'chat_id', 'operator_id', 'date_create'],
      order: { date_create: 'DESC' },
      limit: 50
    };

    if (dateFrom) {
      params.filter = {
        '>=date_create': dateFrom.toISOString()
      };
    }

    try {
      const result = await this.request<{ list: BitrixSession[] }>('imopenlines.session.list', params);
      return result.list || [];
    } catch (error) {
      console.error('Error fetching open line sessions:', error);
      return [];
    }
  }

  async getSessionMessages(sessionId: string): Promise<BitrixMessage[]> {
    try {
      const result = await this.request<{ messages: BitrixMessage[] }>('imopenlines.session.history.get', {
        SESSION_ID: sessionId
      });

      return result.messages || [];
    } catch (error) {
      console.error(`Error fetching messages for session ${sessionId}:`, error);
      return [];
    }
  }

  async getChatMessages(chatId: string, limit = 50): Promise<BitrixMessage[]> {
    try {
      const result = await this.request<{ messages: BitrixMessage[] }>('im.dialog.messages.get', {
        DIALOG_ID: chatId,
        LIMIT: limit
      });

      return result.messages || [];
    } catch (error) {
      console.error(`Error fetching chat messages for ${chatId}:`, error);
      return [];
    }
  }

  async getOperatorMessages(operatorId: string, dateFrom?: Date): Promise<BitrixMessage[]> {
    const sessions = await this.getOpenLineSessions(dateFrom);
    const operatorSessions = sessions.filter(s => s.operator_id === operatorId);

    const allMessages: BitrixMessage[] = [];

    for (const session of operatorSessions) {
      const messages = await this.getSessionMessages(session.id);
      const operatorMessages = messages.filter(m => m.author_id === operatorId);
      allMessages.push(...operatorMessages);
    }

    return allMessages;
  }
}

export const bitrix24Service = new Bitrix24Service();
