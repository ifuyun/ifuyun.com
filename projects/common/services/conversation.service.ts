import { Injectable } from '@angular/core';
import { ApiService, ApiUrl } from 'common/core';
import { AskAIParam, AiConversationModel } from 'common/interfaces';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class ConversationService {
  constructor(private apiService: ApiService) {}

  getConversation(id: string, targetId?: string): Observable<AiConversationModel> {
    return this.apiService
      .httpGet(ApiUrl.CONVERSATION, {
        id,
        targetId
      })
      .pipe(map((res) => res?.data || {}));
  }

  askAI(param: AskAIParam): Observable<{ conversationId: string }> {
    return this.apiService.httpPost(ApiUrl.CONVERSATION_ASK_AI, param).pipe(map((res) => res?.data || {}));
  }
}
