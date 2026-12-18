import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { CashApi } from '../core/api';
import { AuthService } from '../core/auth.service';
import { DemoDb } from '../core/demo/demo-api';
import { CashStore, CatalogStore } from '../core/stores';
import { environment } from '../../environments/environment';
import { Icon, IconName } from '../shared/icon';
import { Logo } from '../shared/logo';
import { DialogAction, DialogService } from '../shared/dialog';
import { Tour, TourService } from '../shared/tour';
import { Cart } from '../pages/pos/cart';
import { money } from '../core/money';
import { TOURS, TOUR_READY } from '../shared/tours';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  admin?: boolean;
  /** Solo si está configurado el catálogo de precios de referencia (environment.referenceCatalog.demoKey). */
  needsReference?: boolean;
}

const NAV: NavItem[] = [
  { path: '/vender', label: 'Vender', icon: 'cart' },
  { path: '/caja', label: 'Caja', icon: 'cash' },
  { path: '/ventas', label: 'Ventas', icon: 'receipt' },
  { path: '/productos', label: 'Productos', icon: 'package' },
  { path: '/precios', label: 'Precios', icon: 'tag', needsReference: true },
  { path: '/clientes', label: 'Fiado', icon: 'book' },
  { path: '/reportes', label: 'Reportes', icon: 'chart', admin: true },
  { path: '/configuracion', label: 'Ajustes', icon: 'settings', admin: true },
];

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Logo, Tour],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './shell.scss',
  template: `
    <nav class="rail" aria-label="Menú principal">
      <a routerLink="/vender" class="brand" aria-label="Benqui Go"><app-logo [size]="40" [compact]="true" /></a>
      @if (demo) {
        <span class="demo-pill" title="Modo demo: los datos se guardan solo en este navegador">DEMO</span>
      }
      @if (realAppUrl) {
        <!-- Como el selector de sucursal de la app real: arriba y con el texto siempre adentro. -->
        <a class="real-chip" [href]="realAppUrl" target="_blank" rel="noopener" title="Benqui Go real: tu cuenta, tus datos en la nube y período de prueba gratis">
          <app-icon name="external" [size]="16" />
          <span class="real-name">Versión real</span>
          <span class="real-sub">Probá gratis</span>
        </a>
      }
      <div class="items-wrap">
      <div #navItems class="items" data-tour="nav">
        @for (item of nav(); track item.path; let i = $index) {
          <a [routerLink]="item.path" routerLinkActive="active" class="item" [class.extra]="i >= mobileMain" [title]="item.label">
            <span class="icon-wrap">
              <app-icon [name]="item.icon" [size]="22" />
              @if (item.path === '/caja' && cash.loaded()) {
                <span class="dot" aria-hidden="true" [class.open]="cash.isOpen()" [title]="cash.isOpen() ? 'Caja abierta' : 'Caja cerrada'"></span>
              }
              @if (item.path === '/productos' && catalog.lowStock().length) {
                <span class="badge" aria-hidden="true" title="Productos con stock bajo">{{ catalog.lowStock().length }}</span>
              }
            </span>
            <span class="label">{{ item.label }}</span>
          </a>
        }
        <!-- Celular: las primeras opciones quedan fijas y el resto se abre con "Más". -->
        <button type="button" class="item more-btn" [class.active]="extraActive()" (click)="moreOpen.set(true)" aria-haspopup="menu" [attr.aria-expanded]="moreOpen()">
          <span class="icon-wrap"><app-icon name="grid" [size]="22" /></span>
          <span class="label">Más</span>
        </button>
      </div>
      </div>
      <div class="bottom">
        <div class="avatar" [title]="auth.displayName() + ' · ' + auth.user()?.role">{{ initials() }}</div>
        @if (hasTour()) {
          <button type="button" class="item small" (click)="startTour(true)" title="Ver la guía de esta pantalla">
            <app-icon name="help" [size]="18" /><span class="label">Ayuda</span>
          </button>
        }
        @if (demo) {
          <button type="button" class="item small" (click)="resetDemo()" title="Volver a los datos de ejemplo">
            <app-icon name="refresh" [size]="18" /><span class="label">Reiniciar</span>
          </button>
        }
        <button type="button" class="item small" (click)="logout()" title="Salir">
          <app-icon name="logout" [size]="18" /><span class="label">Salir</span>
        </button>
      </div>
    </nav>

    @if (moreOpen()) {
      <div class="menu-backdrop" (click)="moreOpen.set(false)"></div>
      <div class="menu more-menu" role="menu" (keydown.escape)="moreOpen.set(false)">
        <div class="who">
          <span class="who-avatar" aria-hidden="true">{{ initials() }}</span>
          <span class="grow">
            <strong>{{ auth.displayName() }}</strong>
            <span class="small muted">{{ auth.user()?.role }}</span>
          </span>
          @if (demo) {
            <span class="demo-pill" title="Modo demo: los datos se guardan solo en este navegador">DEMO</span>
          }
        </div>
        <div class="more-grid">
          @for (item of extraNav(); track item.path) {
            <a [routerLink]="item.path" routerLinkActive="active" class="more-item" (click)="moreOpen.set(false)">
              <span class="mi-icon"><app-icon [name]="item.icon" [size]="22" /></span>
              <span>{{ item.label }}</span>
            </a>
          }
          @if (hasTour()) {
            <button type="button" class="more-item" (click)="moreOpen.set(false); startTour(true)">
              <span class="mi-icon"><app-icon name="help" [size]="22" /></span>
              <span>Ayuda</span>
            </button>
          }
          @if (demo) {
            <button type="button" class="more-item" (click)="moreOpen.set(false); resetDemo()">
              <span class="mi-icon"><app-icon name="refresh" [size]="22" /></span>
              <span>Reiniciar</span>
            </button>
          }
          @if (realAppUrl) {
            <a class="more-item real-link" [href]="realAppUrl" target="_blank" rel="noopener" (click)="moreOpen.set(false)">
              <span class="mi-icon"><app-icon name="external" [size]="22" /></span>
              <span>Versión real</span>
            </a>
          }
          <button type="button" class="more-item" (click)="moreOpen.set(false); logout()">
            <span class="mi-icon"><app-icon name="logout" [size]="22" /></span>
            <span>Salir</span>
          </button>
        </div>
      </div>
    }

    <main class="content">
      @if (catalog.loaded()) {
        <router-outlet />
      }
    </main>
    <app-tour />
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly catalog = inject(CatalogStore);
  protected readonly cash = inject(CashStore);
  private readonly db = inject(DemoDb);
  protected readonly demo = environment.demo;
  protected readonly realAppUrl = environment.realAppUrl;

  protected readonly nav = computed(() =>
    NAV.filter((n) => (!n.admin || this.auth.isAdmin()) && (!n.needsReference || !!environment.referenceCatalog.demoKey)),
  );
  protected readonly initials = computed(() => {
    const u = this.auth.user();
    return u ? (u.firstName[0] + (u.lastName[0] ?? '')).toUpperCase() : '';
  });
  /** Celular: cuántas opciones quedan fijas en la barra de abajo; el resto va en "Más". */
  protected readonly mobileMain = 4;
  protected readonly moreOpen = signal(false);
  protected readonly extraNav = computed(() => this.nav().slice(this.mobileMain));
  /** La pantalla actual está dentro de "Más": se marca el botón. */
  protected readonly extraActive = computed(() => this.extraNav().some((i) => i.path === '/' + this.section()));

  /** Celular: el menú de abajo se desliza de costado. */
  private readonly navItems = viewChild<ElementRef<HTMLElement>>('navItems');

  /** Lleva a la vista la opción de la pantalla actual (si quedó escondida a un costado). */
  private revealActiveNav(): void {
    const el = this.navItems()?.nativeElement;
    const active = el?.querySelector<HTMLElement>('.item.active');
    if (!el || !active || el.scrollWidth <= el.clientWidth) return;
    const left = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }

  private readonly router = inject(Router);
  private readonly tours = inject(TourService);
  /** Primer segmento de la URL: clave de la guía de la pantalla actual. */
  private readonly section = signal(this.sectionOf(this.router.url));
  protected readonly hasTour = computed(() => !!TOURS[this.section()]);

  constructor() {
    this.catalog.load().subscribe();
    this.cash.refresh();
    const sub = this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      this.tours.end();
      this.moreOpen.set(false);
      this.section.set(this.sectionOf(e.urlAfterRedirects));
      this.startTour(false);
      // Después de que routerLinkActive marque la opción.
      setTimeout(() => this.revealActiveNav());
    });
    afterNextRender(() => this.revealActiveNav());
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
    // Primera pantalla: espera a que el catálogo y la caja estén cargados.
    let checked = false;
    effect(() => {
      if (!this.catalog.loaded() || !this.cash.loaded() || checked) return;
      checked = true;
      untracked(() => this.checkForeignCash().then(() => this.startTour(false)));
    });
  }

  /**
   * Al entrar el dueño o el administrador: si otros usuarios dejaron su caja abierta (por ej. un
   * cajero que se fue sin cerrar), avisa y ofrece ir a cerrarlas. Cada uno vende con su propia caja.
   */
  private async checkForeignCash(): Promise<void> {
    const me = this.auth.user();
    if (!me || !this.auth.isAdmin()) return;
    const open = await firstValueFrom(this.cashApi.openSessions()).catch(() => []);
    const others = open.filter((o) => o.session.openedBy !== me.id);
    if (!others.length) return;
    const when = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const list = others.map((o) => `• ${o.session.openedByName}: abierta el ${when(o.session.openedAt)}, debería tener ${money(o.expectedCash)}`).join('\n');
    const r = await this.dialog.open({
      tone: 'warning',
      title: others.length === 1 ? 'Hay una caja abierta de otro usuario' : `Hay ${others.length} cajas abiertas de otros usuarios`,
      message: `${list}\n\nCada uno vende con su propia caja. Si alguien se fue sin cerrar, podés cerrarla vos desde Caja (contando el efectivo).`,
      actions: [
        { label: 'Ver cajas abiertas', value: 'go', kind: 'primary', icon: 'cash' },
        { label: 'Después', value: 'later' },
      ],
    });
    if (r === 'go') this.router.navigateByUrl('/caja');
  }

  /** La guía se muestra sola la primera vez en cada pantalla; con force (botón Ayuda), siempre. */
  protected startTour(force: boolean): void {
    const key = this.section();
    const steps = TOURS[key];
    if (!steps || (!force && (this.tours.seen(key) || this.tours.active() || this.dialog.isOpen()))) return;
    // Deja que la pantalla termine de dibujarse antes de buscar los elementos a señalar.
    // Pantallas que cargan datos de la API: espera a que aparezca su contenido (hasta 8 s).
    const ready = TOUR_READY[key];
    const started = Date.now();
    const attempt = () => {
      if (this.section() !== key || (!force && this.tours.active())) return;
      if (ready && !document.querySelector(ready) && Date.now() - started < 8000) {
        setTimeout(attempt, 250);
        return;
      }
      this.tours.start(key, steps, force);
    };
    setTimeout(attempt, 450);
  }

  private sectionOf(url: string): string {
    return url.split(/[/?#]/)[1] || 'vender';
  }

  private readonly dialog = inject(DialogService);
  private readonly cart = inject(Cart);
  private readonly cashApi = inject(CashApi);

  protected async resetDemo(): Promise<void> {
    const ok = await this.dialog.confirm({
      title: '¿Volver a los datos de ejemplo?',
      message: 'Se pierden las ventas y los cambios que hiciste en la demo.',
      confirmText: 'Reiniciar demo',
      tone: 'danger',
    });
    if (!ok) return;
    this.db.reset();
    location.reload();
  }

  /**
   * Antes de salir: con la caja abierta pide cerrarla (el arqueo queda a nombre de quien vendió
   * y el próximo usuario arranca con su propia caja). Solo el dueño puede salir dejándola abierta.
   */
  protected async logout(): Promise<void> {
    // 1) Una venta cargada sin cobrar: se avisa primero (después puede ir a cerrar la caja).
    if (!this.cart.isEmpty()) {
      const ok = await this.dialog.confirm({
        title: 'Hay una venta sin cobrar',
        message: 'Cobrala antes de salir, o descartala: se quitan los productos cargados.',
        confirmText: 'Descartar venta',
        cancelText: 'Volver a cobrar',
        tone: 'danger',
      });
      if (!ok) {
        this.router.navigateByUrl('/vender');
        return;
      }
      this.cart.clear();
    }
    // 2) Caja abierta: cerrarla (el arqueo queda a nombre de quien vendió). Solo el dueño puede dejarla abierta.
    const c = this.cash.current();
    if (c) {
      const isAdmin = this.auth.isAdmin();
      const opened = new Date(c.session.openedAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      const actions: DialogAction[] = [{ label: 'Cerrar caja y salir', value: 'close', kind: 'primary', icon: 'lock' }];
      if (isAdmin) actions.push({ label: 'Salir y dejarla abierta', value: 'leave' });
      actions.push({ label: 'Seguir trabajando', value: 'stay', kind: 'ghost' });
      const r = await this.dialog.open({
        tone: 'warning',
        title: 'Tenés tu caja abierta',
        message:
          `La abriste a las ${opened} y debería tener ${money(c.expectedCash)} en efectivo.\n\n` +
          'Antes de salir, cerrala: contás el efectivo y queda registrado tu turno.' +
          (isAdmin ? '' : '\n\nSi te vas sin cerrarla, la tiene que cerrar el dueño.'),
        actions,
      });
      if (r === 'close') {
        this.router.navigate(['/caja'], { queryParams: { cerrar: 1, salir: 1 } });
        return;
      }
      if (r !== 'leave') return;
    }
    this.auth.logout();
  }

}
