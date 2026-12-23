import { Routes } from '@angular/router';
import { AuthLayoutComponent, ContentLayoutComponent } from 'common/components';
import { ForbiddenComponent, NotFoundComponent, ServerErrorComponent } from 'common/error';
import { ForgotComponent } from './pages/auth/forgot/forgot.component';
import { OauthCallbackComponent } from './pages/auth/oauth-callback/oauth-callback.component';
import { SigninComponent } from './pages/auth/signin/signin.component';
import { SignupConfirmComponent } from './pages/auth/signup-confirm/signup-confirm.component';
import { SignupComponent } from './pages/auth/signup/signup.component';
import { Game } from './pages/game/game';
import { HomeComponent } from './pages/home/home.component';
import { PageComponent } from './pages/page/page.component';
import { SearchComponent } from './pages/search/search.component';
import { Base64Component } from './pages/tool/base64/base64.component';
import { Md5Component } from './pages/tool/md5/md5.component';
import { MurmurhashComponent } from './pages/tool/murmurhash/murmurhash.component';
import { ToolListComponent } from './pages/tool/tool-list/tool-list.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: HomeComponent },
  {
    path: 'search',
    component: ContentLayoutComponent,
    children: [{ path: '', pathMatch: 'full', component: SearchComponent }]
  },
  {
    path: 'user',
    component: AuthLayoutComponent,
    children: [
      { path: 'signin', component: SigninComponent },
      { path: 'oauth/callback', component: OauthCallbackComponent, data: { bg: false } },
      { path: 'signup', component: SignupComponent },
      { path: 'confirm', component: SignupConfirmComponent },
      { path: 'forgot', component: ForgotComponent }
    ],
    data: {
      centered: true
    }
  },
  {
    path: 'game',
    component: ContentLayoutComponent,
    children: [{ path: '', pathMatch: 'full', component: Game }]
  },
  {
    path: 'tool',
    component: ContentLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', component: ToolListComponent },
      { path: 'md5', component: Md5Component },
      { path: 'base64', component: Base64Component },
      { path: 'murmurhash', component: MurmurhashComponent }
    ]
  },
  {
    path: ':slug',
    component: ContentLayoutComponent,
    children: [{ path: '', pathMatch: 'full', component: PageComponent }]
  },
  {
    path: 'error',
    children: [
      { path: '403', component: ForbiddenComponent },
      { path: '404', component: NotFoundComponent },
      { path: '500', component: ServerErrorComponent }
    ]
  },
  { path: '**', redirectTo: '/error/404' }
];
