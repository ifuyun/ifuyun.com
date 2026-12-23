import { Component, inject, model, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BreadcrumbComponent, GameModalComponent, GameService, MakeMoneyComponent } from 'common/components';
import {
  AppConfigService,
  BreadcrumbEntity,
  BreadcrumbService,
  DestroyService,
  HTMLMetaData,
  MessageService,
  MetaService,
  OptionEntity,
  ResponseCode,
  UserAgentService
} from 'common/core';
import { FavoriteLink, GameSearchResponse, TenantAppVo } from 'common/interfaces';
import { CommonService, LinkService, OptionService, TenantAppService, UserService } from 'common/services';
import { isEmpty } from 'lodash';
import {
  NzInputDirective,
  NzInputSearchDirective,
  NzInputSearchEvent,
  NzInputWrapperComponent
} from 'ng-zorro-antd/input';
import { NzPaginationComponent } from 'ng-zorro-antd/pagination';
import { combineLatest, skipWhile, takeUntil } from 'rxjs';
import { SearchService } from '../search/search.service';

@Component({
  selector: 'app-game',
  imports: [
    BreadcrumbComponent,
    MakeMoneyComponent,
    RouterLink,
    FormsModule,
    NzInputDirective,
    NzInputSearchDirective,
    NzInputWrapperComponent,
    NzPaginationComponent,
    GameModalComponent
  ],
  providers: [DestroyService],
  styleUrl: './game.less',
  templateUrl: './game.html'
})
export class Game implements OnInit {
  private readonly destroy$ = inject(DestroyService);
  private readonly uaService = inject(UserAgentService);
  private readonly commonService = inject(CommonService);
  private readonly metaService = inject(MetaService);
  private readonly breadcrumbService = inject(BreadcrumbService);
  private readonly tenantAppService = inject(TenantAppService);
  private readonly optionService = inject(OptionService);
  private readonly linkService = inject(LinkService);
  private readonly message = inject(MessageService);
  private readonly searchService = inject(SearchService);
  private readonly appConfigService = inject(AppConfigService);
  private readonly gameService = inject(GameService);
  private readonly userService = inject(UserService);

  readonly isMobile = this.uaService.isMobile;
  readonly maxKeywordLength = 100;
  readonly favoriteLinks = signal<FavoriteLink[]>([]);
  readonly keyword = model('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly games = signal<GameSearchResponse[]>([]);
  readonly gameModalVisible = signal(false);
  readonly activeGameId = signal('');
  readonly downloading = signal(false);

  protected readonly pageIndex = 'game';

  private readonly appInfo = signal<TenantAppVo | null>(null);
  private readonly options = signal<OptionEntity>({});
  private readonly isSignIn = signal(false);

  ngOnInit(): void {
    this.updatePageIndex();
    this.updateBreadcrumbs();
    this.getFavoriteLinks();

    combineLatest([this.tenantAppService.appInfo$, this.optionService.options$])
      .pipe(
        skipWhile(([appInfo, options]) => isEmpty(appInfo) || isEmpty(options)),
        takeUntil(this.destroy$)
      )
      .subscribe(([appInfo, options]) => {
        this.appInfo.set(appInfo);
        this.options.set(options);

        this.updatePageInfo();
      });
    this.userService.user$.pipe(takeUntil(this.destroy$)).subscribe((user) => {
      this.isSignIn.set(!!user.id);
    });
  }

  search(e: NzInputSearchEvent) {
    const { value, source } = e;

    if (source === 'clear') {
      this.keyword.set('');
      this.games.set([]);
      this.page.set(1);
      this.total.set(0);

      return;
    }

    const keyword = value.trim();

    if (!keyword) {
      return;
    }
    if (keyword.length > this.maxKeywordLength) {
      this.message.error(`查询内容最大长度为 ${this.maxKeywordLength} 字符，当前为 ${keyword.length} 字符`);
      return;
    }

    this.keyword.set(keyword);

    this.searchGames(this.page());
  }

  gotoPage(page: number) {
    this.searchGames(page);
  }

  play(id: string) {
    if (!this.isSignIn()) {
      this.showSigninModal();
      return;
    }

    this.activeGameId.set(id);

    if (this.gameService.isGameCached(id)) {
      this.showGameModal();

      return;
    }

    this.gameService
      .checkPlay()
      .pipe(takeUntil(this.destroy$))
      .subscribe((res) => {
        if (res.code === ResponseCode.SUCCESS) {
          this.showGameModal();
        } else {
          this.showSigninModal();
        }
      });
  }

  download(id: string) {
    if (!this.isSignIn()) {
      this.showSigninModal();
      return;
    }

    this.downloading.set(true);

    this.gameService
      .getGameDownloadUrl(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe((res) => {
        this.downloading.set(false);

        if (res) {
          window.open(this.appConfigService.apiBase + res);
        }
      });
  }

  closeGameModal() {
    this.gameModalVisible.set(false);
  }

  protected updatePageIndex(): void {
    this.commonService.updatePageIndex(this.pageIndex);
  }

  private searchGames(page: number): void {
    this.loading.set(true);

    this.searchService
      .searchGames({
        keyword: this.keyword(),
        page
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe((res) => {
        this.loading.set(false);
        this.games.set(res.list);
        this.page.set(res.page || 1);
        this.total.set(res.total || 0);
      });
  }

  private showSigninModal() {
    this.commonService.updateSigninOptions({
      visible: true,
      closable: true
    });
  }

  private showGameModal() {
    this.gameModalVisible.set(true);
  }

  private getFavoriteLinks() {
    this.linkService
      .getFavoriteLinks()
      .pipe(takeUntil(this.destroy$))
      .subscribe((res) => {
        this.favoriteLinks.set(res || []);
      });
  }

  private updatePageInfo() {
    const titles = ['游戏', this.appInfo()!.name];
    const description = this.options()['game_description'];
    const metaData: HTMLMetaData = {
      title: titles.join(' - '),
      description,
      keywords: this.options()['game_keywords'],
      author: this.options()['site_author']
    };
    this.metaService.updateHTMLMeta(metaData);
  }

  private updateBreadcrumbs(): void {
    const breadcrumbs: BreadcrumbEntity[] = [
      {
        label: '游戏',
        tooltip: '游戏',
        url: '/game',
        domain: 'www',
        isHeader: true
      }
    ];
    this.breadcrumbService.updateBreadcrumbs(breadcrumbs);
  }
}
