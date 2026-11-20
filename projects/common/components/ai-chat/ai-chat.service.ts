import { Injectable } from '@angular/core';
import { ApiService, ApiUrl, AppConfigService, AuthService, HttpResponseEntity } from 'common/core';
import { ClipboardService } from 'ngx-clipboard';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ICON_COPIED, ICON_COPY } from './ai-chat.constant';
import { AiMessage, AiStreamParamWithConversation } from './ai-chat.interface';
import { aiRequest } from './ai-req';

@Injectable({
  providedIn: 'root'
})
export class AiChatService {
  constructor(
    private readonly apiService: ApiService,
    private readonly authService: AuthService,
    private readonly clipboardService: ClipboardService,
    private readonly appConfigService: AppConfigService
  ) {}

  getPostAskUrl() {
    return this.apiService.getApiUrl(ApiUrl.AI_POST_ASK);
  }

  getWallpaperAskUrl() {
    return this.apiService.getApiUrl(ApiUrl.AI_WALLPAPER_ASK);
  }

  getChatUsage(): Observable<{ limit: number; used: number }> {
    return this.apiService.httpGet(ApiUrl.BOT_MESSAGE_USAGE).pipe(map((res) => res?.data || {}));
  }

  getMessages(conversationId: string): Observable<AiMessage[]> {
    return this.apiService.httpGet(ApiUrl.BOT_MESSAGES, { conversationId }).pipe(map((res) => res?.data || []));
  }

  streamChat(payload: AiStreamParamWithConversation, type: 'post' | 'wallpaper') {
    return aiRequest(
      { ...payload, appId: this.appConfigService.appId },
      {
        url: type === 'post' ? this.getPostAskUrl() : this.getWallpaperAskUrl(),
        token: this.authService.getToken(),
        timeout: 300_000
      }
    );
  }

  copyCode(e: MouseEvent) {
    const $copyBtn = (e.target as HTMLElement).closest('.i-code-copy');
    if ($copyBtn) {
      const $container = $copyBtn.closest('.i-code');
      if ($container) {
        const $code = $container.querySelector('.i-code-html');
        const codeText = $code?.textContent;
        if (codeText) {
          this.clipboardService.copy(codeText);
          $copyBtn.innerHTML = ICON_COPIED;

          setTimeout(() => {
            $copyBtn.innerHTML = ICON_COPY;
          }, 2000);
        }
      }
      e.preventDefault();
      e.stopPropagation();
    }
  }

  saveMessageVote(payload: { messageId: string; vote: number }): Observable<HttpResponseEntity> {
    return this.apiService.httpPost(ApiUrl.BOT_MESSAGE_VOTE, payload);
  }
}
