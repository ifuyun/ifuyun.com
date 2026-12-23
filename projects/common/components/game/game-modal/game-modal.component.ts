import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  input,
  OnDestroy,
  OnInit,
  output,
  signal,
  viewChild
} from '@angular/core';
import { AppConfigService, DestroyService, MessageService, PlatformService, UserAgentService } from 'common/core';
import { GameLogType } from 'common/enums';
import { Game } from 'common/interfaces';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { takeUntil } from 'rxjs';
import { DEFAULT_GAME_CONTROLS } from '../game.constant';
import { GameService } from '../game.service';

@Component({
  selector: 'lib-game-modal',
  imports: [NzModalModule],
  providers: [DestroyService],
  templateUrl: './game-modal.component.html',
  styleUrl: './game-modal.component.less'
})
export class GameModalComponent implements OnInit, OnDestroy {
  private readonly destroy$ = inject(DestroyService);
  private readonly platform = inject(PlatformService);
  private readonly uaService = inject(UserAgentService);
  private readonly appConfigService = inject(AppConfigService);
  private readonly gameService = inject(GameService);
  private readonly message = inject(MessageService);
  private readonly injector = inject(Injector);

  readonly gameId = input.required<string>();
  readonly close = output<void>();

  readonly modalWidth = 800;
  readonly modalHeight = signal((this.modalWidth * 2) / 3);
  readonly game = signal<Game | null>(null);

  private readonly emulatorFrame = viewChild.required<ElementRef<HTMLIFrameElement>>('emulatorFrame');
  private readonly isMobile = this.uaService.isMobile;
  private romURL = '';

  ngOnInit(): void {
    if (this.platform.isBrowser && this.isMobile) {
      this.modalHeight.set(document.body.clientHeight - 87);
    }

    this.getGame();
  }

  ngOnDestroy() {
    this.closeGameModal();
  }

  closeGameModal() {
    this.gameService.clean(this.romURL);
    this.close.emit();
  }

  private getGame() {
    this.gameService
      .getGameById(this.gameId())
      .pipe(takeUntil(this.destroy$))
      .subscribe((game) => {
        if (!game) {
          this.message.error('游戏不存在');
          return;
        }

        this.game.set(game);

        afterNextRender(
          () => {
            this.getGameROM();
          },
          { injector: this.injector }
        );
      });
  }

  private getGameROM(): void {
    const gameId = this.gameId();
    const game = this.game();
    const cachedGame = this.gameService.getCachedGame(gameId);

    if (!game) {
      this.message.error('游戏加载失败');
      return;
    }
    if (cachedGame) {
      const uint8Array = new Uint8Array(cachedGame.length);

      for (let i = 0; i < cachedGame.length; i++) {
        uint8Array[i] = cachedGame.charCodeAt(i);
      }

      this.initROM(new Blob([uint8Array], { type: 'application/octet-stream' }));
      this.logGame();
      // 刷新缓存
      this.gameService.cacheGameList({
        id: gameId,
        name: game.title,
        added: Date.now()
      });
    } else {
      this.gameService
        .getGameROM(gameId)
        .pipe(takeUntil(this.destroy$))
        .subscribe((res) => {
          this.initROM(res);
          this.logGame();
          // 缓存游戏
          this.gameService.cacheGame(gameId, res);
          this.gameService.cacheGameList({
            id: gameId,
            name: game.title,
            added: Date.now()
          });
        });
    }
  }

  private initROM(rom: Blob) {
    try {
      const game = this.game()!;
      const iframe = this.emulatorFrame().nativeElement;

      this.destroyGame();

      this.romURL = URL.createObjectURL(rom);
      this.gameService.updateActiveRomURL(this.romURL);

      iframe.onload = () => {
        iframe.onload = null;

        const win = iframe.contentWindow!;
        const doc = iframe.contentDocument!;

        Object.assign(win, {
          EJS_gameID: game.id,
          EJS_gameName: game.title,
          EJS_player: '#game',
          EJS_core: game.type,
          EJS_pathtodata: this.appConfigService.emulatorBasePath,
          EJS_gameUrl: this.romURL,
          EJS_language: 'zh-CN',
          EJS_startOnLoaded: true,
          EJS_defaultControls: DEFAULT_GAME_CONTROLS,
          EJS_Buttons: {
            playPause: true,
            restart: true,
            mute: true,
            settings: true,
            fullscreen: true,
            saveState: true,
            loadState: true,
            screenRecord: true,
            gamepad: true,
            cheat: true,
            volume: true,
            saveSavFiles: true,
            loadSavFiles: true,
            quickSave: true,
            quickLoad: true,
            screenshot: true,
            cacheManager: false,
            exitEmulation: false
          }
        });

        const script = doc.createElement('script');

        script.src = new URL(this.appConfigService.emulatorLoaderPath, document.baseURI).href;
        script.onerror = () => {
          this.message.error('游戏加载失败');
        };

        doc.body.appendChild(script);
      };
      iframe.srcdoc = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <style>
            html, body, #game {
              margin: 0;
              padding: 0;
              width: 100%;
              height: 100%;
              overflow: hidden;
              background: #000;
            }
          </style>
        </head>
        <body>
          <div id="game"></div>
        </body>
        </html>
      `;
    } catch {
      this.message.error('游戏加载失败');
    }
  }

  private destroyGame() {
    const iframe = this.emulatorFrame().nativeElement;

    if (iframe) {
      iframe.onload = null;
      iframe.src = 'about:blank';
    }
    if (this.romURL) {
      URL.revokeObjectURL(this.romURL);

      this.romURL = '';
    }
  }

  private logGame() {
    this.gameService
      .saveGameLog({
        type: GameLogType.PLAY,
        gameId: this.game()!.id
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe();
  }
}
