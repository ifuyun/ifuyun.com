import { HttpStatusCode } from '@angular/common/http';
import { ErrorHandler, inject, Injectable, RESPONSE_INIT } from '@angular/core';
import { PlatformService } from 'common/core';
import { AppConfigService } from './app-config.service';
import { CustomError } from './custom-error';
import { ErrorService } from './error.service';
import { Message } from './message.enum';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly response = inject(RESPONSE_INIT);
  private readonly platform = inject(PlatformService);
  private readonly appConfigService = inject(AppConfigService);
  private readonly errorService = inject(ErrorService);

  protected status?: number;
  protected message = '';

  handleError(error: Error | CustomError): void {
    const status = error instanceof CustomError ? error.getStatus() : HttpStatusCode.InternalServerError;
    const message = error instanceof CustomError ? error.getResponse() : error.message;

    let defaultMessage = '';
    switch (status) {
      case 400:
        defaultMessage = Message.ERROR_400;
        break;
      case 403:
        defaultMessage = Message.ERROR_403;
        break;
      case 404:
        defaultMessage = Message.ERROR_404;
        break;
      default:
        defaultMessage = Message.ERROR_500;
        break;
    }

    this.status = status;
    this.message = message || defaultMessage;

    if (this.response) {
      this.response.status = this.status;
    }

    const isDebug =
      this.appConfigService.isDev ||
      (this.platform.isBrowser && new URLSearchParams(location.search).get('debug') === '1');

    if (isDebug) {
      console.error(
        `Time: %s\nStatus: %s\nMessage: %s\nStack: %s`,
        new Date(),
        this.status,
        this.message,
        error instanceof CustomError ? '' : `\n${error.stack}`
      );
    }

    this.errorService.updateErrorState({
      code: this.status,
      message: this.message,
      visible: true
    });
  }
}
