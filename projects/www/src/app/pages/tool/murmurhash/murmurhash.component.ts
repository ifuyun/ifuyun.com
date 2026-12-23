import { Component, inject, model, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BreadcrumbComponent,
  MakeMoneyComponent,
  MURMURHASH_PAGE_DESCRIPTION,
  MURMURHASH_PAGE_KEYWORDS
} from 'common/components';
import {
  BreadcrumbEntity,
  BreadcrumbService,
  DestroyService,
  HTMLMetaData,
  MessageService,
  MetaService,
  OptionEntity,
  UserAgentService
} from 'common/core';
import { TenantAppVo } from 'common/interfaces';
import { CommonService, OptionService, TenantAppService } from 'common/services';
import { isEmpty, uniq } from 'lodash';
import murmurhash from 'murmurhash';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzInputModule } from 'ng-zorro-antd/input';
import { ClipboardModule } from 'ngx-clipboard';
import { BehaviorSubject, combineLatest, debounceTime, skipWhile, takeUntil } from 'rxjs';

@Component({
  selector: 'app-murmurhash',
  imports: [FormsModule, NzInputModule, NzButtonModule, ClipboardModule, BreadcrumbComponent, MakeMoneyComponent],
  providers: [DestroyService],
  templateUrl: './murmurhash.component.html',
  styleUrl: '../tool.less'
})
export class MurmurhashComponent implements OnInit {
  private readonly destroy$ = inject(DestroyService);
  private readonly uaService = inject(UserAgentService);
  private readonly commonService = inject(CommonService);
  private readonly metaService = inject(MetaService);
  private readonly message = inject(MessageService);
  private readonly breadcrumbService = inject(BreadcrumbService);
  private readonly tenantAppService = inject(TenantAppService);
  private readonly optionService = inject(OptionService);

  readonly maxHashKeyLength = 2000;
  readonly maxHashSeedLength = 10;
  readonly isMobile = this.uaService.isMobile;
  readonly hashKey = model('');
  readonly hashSeed = model('');
  readonly hashResult = model('');

  protected readonly pageIndex = 'tool-murmurhash';

  private readonly appInfo = signal<TenantAppVo | null>(null);
  private readonly options = signal<OptionEntity>({});
  private readonly contentChange$ = new BehaviorSubject('');

  ngOnInit(): void {
    this.updatePageIndex();
    this.updateBreadcrumbs();
    this.initInput();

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
  }

  hash() {
    const hashKey = this.hashKey().trim();

    if (!hashKey) {
      return;
    }
    if (hashKey.length > this.maxHashKeyLength) {
      this.message.error(`MurmurHash Key 最大长度为 ${this.maxHashKeyLength} 字符，当前为 ${hashKey.length} 字符`);
      return;
    }

    const hashSeed = this.hashSeed().trim();

    if (hashSeed && !/^[1-9]\d*$/i.test(hashSeed)) {
      this.message.error('MurmurHash Seed 应为正整数');
      return;
    }
    if (hashSeed.length > this.maxHashSeedLength) {
      this.message.error(`MurmurHash Seed 最大长度为 ${this.maxHashSeedLength} 字符，当前为 ${hashSeed.length} 字符`);
      return;
    }

    const result = murmurhash(hashKey, hashSeed ? Number(hashSeed) : undefined);

    this.hashResult.set(result.toString());
  }

  reset() {
    this.hashKey.set('');
    this.hashSeed.set('');
    this.hashResult.set('');
  }

  onContentChange(content: string) {
    this.contentChange$.next(content);
  }

  onCopied() {
    this.message.success('已复制');
  }

  protected updatePageIndex(): void {
    this.commonService.updatePageIndex(this.pageIndex);
  }

  private initInput() {
    this.contentChange$
      .asObservable()
      .pipe(debounceTime(500), takeUntil(this.destroy$))
      .subscribe(() => {
        this.hashResult.set('');
      });
  }

  private updatePageInfo() {
    const titles = ['MurmurHash', '工具', this.appInfo()!.name];
    const description = `${this.appInfo()!.name} ${MURMURHASH_PAGE_DESCRIPTION}`;
    const metaData: HTMLMetaData = {
      title: titles.join(' - '),
      description,
      keywords: uniq(MURMURHASH_PAGE_KEYWORDS)
        .filter((item) => !!item)
        .join(','),
      author: this.options()['site_author']
    };
    this.metaService.updateHTMLMeta(metaData);
  }

  private updateBreadcrumbs(): void {
    const breadcrumbs: BreadcrumbEntity[] = [
      {
        label: '工具',
        tooltip: '工具',
        url: '/tool',
        domain: 'www',
        isHeader: false
      },
      {
        label: 'MurmurHash',
        tooltip: 'MurmurHash',
        url: '/tool/murmurhash',
        domain: 'www',
        isHeader: true
      }
    ];
    this.breadcrumbService.updateBreadcrumbs(breadcrumbs);
  }
}
