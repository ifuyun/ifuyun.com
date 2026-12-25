import { DOCUMENT, inject, Service } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AppConfigService } from '../core/app-config.service';
import { PlatformService } from '../core/platform.service';

@Service()
export class AnalyticsService {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly platform = inject(PlatformService);
  private readonly appConfigService = inject(AppConfigService);

  private containerId = '';
  private initialized = false;
  private lastUrl = '';

  init(containerId: string) {
    if (this.appConfigService.isDev) {
      return;
    }
    if (!containerId) {
      return;
    }
    if (this.platform.isServer || this.initialized) {
      return;
    }

    this.containerId = containerId;

    const win = this.document.defaultView;
    if (!win) {
      return;
    }

    (win as any).dataLayer = (win as any).dataLayer || [];

    this.push({
      event: 'gtm.js',
      'gtm.start': Date.now()
    });

    this.listenToRouteChanges();
    this.injectGtmScript();

    this.initialized = true;
  }

  private listenToRouteChanges(): void {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        const win = this.document.defaultView;
        if (!win) {
          return;
        }

        const url = win.location.href.split('#')[0];
        if (url === this.lastUrl) {
          return;
        }

        this.push({
          event: 'page_view',
          page_path: event.urlAfterRedirects,
          page_location: url,
          page_title: this.document.title
        });

        this.lastUrl = url;
      });
  }

  private injectGtmScript() {
    const script = this.document.createElement('script');

    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${this.containerId}`;

    this.document.head.appendChild(script);
  }

  private push(data: Record<string, unknown>): void {
    const win = this.document.defaultView;
    if (!win || !(win as any).dataLayer) {
      return;
    }

    (win as any).dataLayer.push(data);
  }
}
