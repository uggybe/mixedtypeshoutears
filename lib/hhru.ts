import axios from 'axios';

interface HHUser {
  id: string;
  first_name: string;
  last_name: string;
  middle_name?: string;
  email?: string;
  is_employer: boolean;
  employer?: {
    id: string;
    name: string;
  };
  manager?: {
    id: string;
  };
}

interface HHNegotiation {
  id: string;
  state: {
    id: string;
    name: string;
  };
  created_at: string;
  updated_at: string;
  vacancy: {
    id: string;
    name: string;
  };
  resume?: {
    id: string;
    title: string;
    first_name: string;
    last_name: string;
  };
  has_updates: boolean;
  messages_url?: string;
}

interface HHMessage {
  id: string;
  text: string;
  created_at: string;
  author: {
    participant_type: 'employer' | 'applicant';
  };
  viewed_by_opponent: boolean;
  viewed_by_me: boolean;
  state: {
    id: string;
    name: string;
  };
}

interface HHNegotiationsResponse {
  items: HHNegotiation[];
  found: number;
  page: number;
  pages: number;
  per_page: number;
}

interface HHMessagesResponse {
  items: HHMessage[];
  found: number;
}

class HHRuService {
  private baseUrl = 'https://api.hh.ru';

  private getAccessToken(): string {
    const token = process.env.HH_ACCESS_TOKEN;
    if (!token) throw new Error('HH_ACCESS_TOKEN not configured');
    return token;
  }

  private async request<T>(method: string, endpoint: string, data?: Record<string, unknown>): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    try {
      const response = await axios({
        method,
        url,
        data,
        headers: {
          'Authorization': `Bearer ${this.getAccessToken()}`,
          'User-Agent': 'Losada-Tracker/1.0 (hr-analytics)',
          'HH-User-Agent': 'Losada-Tracker/1.0 (hr-analytics)'
        }
      });

      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const message = error.response?.data?.description || error.message;

        if (status === 401) {
          throw new Error('HH.ru: Invalid or expired access token');
        }
        if (status === 403) {
          throw new Error('HH.ru: Access denied. Check your permissions.');
        }

        throw new Error(`HH.ru API Error (${status}): ${message}`);
      }
      throw error;
    }
  }

  async getCurrentUser(): Promise<HHUser> {
    return this.request<HHUser>('GET', '/me');
  }

  async getEmployerManagers(): Promise<{ items: HHUser[] }> {
    const me = await this.getCurrentUser();
    if (!me.employer) {
      throw new Error('Current user is not an employer');
    }

    return this.request('GET', `/employers/${me.employer.id}/managers`);
  }

  async getNegotiations(
    vacancyId?: string,
    page = 0,
    perPage = 20
  ): Promise<HHNegotiationsResponse> {
    let endpoint = '/negotiations?order_by=updated_at&order=desc';
    endpoint += `&page=${page}&per_page=${perPage}`;

    if (vacancyId) {
      endpoint += `&vacancy_id=${vacancyId}`;
    }

    return this.request<HHNegotiationsResponse>('GET', endpoint);
  }

  async getEmployerNegotiations(
    vacancyId: string,
    page = 0,
    perPage = 20
  ): Promise<HHNegotiationsResponse> {
    const endpoint = `/negotiations/response?vacancy_id=${vacancyId}&page=${page}&per_page=${perPage}`;

    return this.request<HHNegotiationsResponse>('GET', endpoint);
  }

  async getNegotiationMessages(negotiationId: string): Promise<HHMessagesResponse> {
    return this.request<HHMessagesResponse>('GET', `/negotiations/${negotiationId}/messages`);
  }

  async getAllNegotiationMessages(
    vacancyId?: string,
    dateFrom?: Date
  ): Promise<{ messages: HHMessage[]; negotiationId: string; authorType: string }[]> {
    const allMessages: { messages: HHMessage[]; negotiationId: string; authorType: string }[] = [];

    let page = 0;
    let hasMore = true;

    while (hasMore) {
      const negotiations = await this.getNegotiations(vacancyId, page, 50);

      for (const negotiation of negotiations.items) {
        try {
          const messagesResponse = await this.getNegotiationMessages(negotiation.id);

          const employerMessages = messagesResponse.items.filter(msg => {
            if (dateFrom) {
              const messageDate = new Date(msg.created_at);
              if (messageDate < dateFrom) return false;
            }
            return msg.author.participant_type === 'employer';
          });

          if (employerMessages.length > 0) {
            allMessages.push({
              negotiationId: negotiation.id,
              messages: employerMessages,
              authorType: 'employer'
            });
          }

          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error) {
          console.error(`Error fetching messages for negotiation ${negotiation.id}:`, error);
        }
      }

      page++;
      hasMore = page < negotiations.pages;

      if (page >= 10) {
        console.log('[HH.ru] Reached page limit, stopping pagination');
        break;
      }
    }

    return allMessages;
  }

  async getVacancies(): Promise<{ items: { id: string; name: string }[] }> {
    const me = await this.getCurrentUser();
    if (!me.employer) {
      throw new Error('Current user is not an employer');
    }

    return this.request('GET', `/employers/${me.employer.id}/vacancies/active`);
  }
}

export const hhruService = new HHRuService();
