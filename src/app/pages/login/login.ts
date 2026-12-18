import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { environment } from '../../../environments/environment';
import { Icon, IconName } from '../../shared/icon';
import { Logo } from '../../shared/logo';
import { ToastService } from '../../shared/toast';
import { flagInvalid } from '../../shared/invalid';

interface DemoRole {
  user: 'admin' | 'cajero';
  title: string;
  who: string;
  icon: IconName;
  can: string[];
}

/** Perfiles del demo: se entra con un toque, sin usuario ni contraseña. */
const ROLES: DemoRole[] = [
  {
    user: 'admin',
    title: 'Dueño',
    who: 'Ana',
    icon: 'store',
    can: ['Vende y maneja su caja', 'Ve las cajas de todos', 'Productos, precios y stock', 'Reportes y ajustes'],
  },
  {
    user: 'cajero',
    title: 'Cajero',
    who: 'Tomás',
    icon: 'cart',
    can: ['Vende y cobra', 'Abre y cierra su caja', 'Cobra el fiado', 'No ve costos ni reportes'],
  },
];

/**
 * Entrada. En el demo se elige el perfil (Dueño o Cajero) y listo: usuario y contraseña no aportan
 * nada en una prueba. Sin modo demo se muestra el formulario de siempre.
 */
@Component({
  selector: 'app-login',
  imports: [FormsModule, Logo, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      min-height: 100dvh; display: grid; place-items: center; padding: 24px;
      background:
        radial-gradient(600px 400px at 20% 10%, rgba(0, 212, 255, 0.16), transparent 70%),
        radial-gradient(500px 400px at 90% 90%, rgba(0, 212, 255, 0.08), transparent 70%),
        var(--navy-950);
    }
    .box { width: 100%; max-width: 400px; display: flex; flex-direction: column; gap: 24px; }
    .box.wide { max-width: 620px; }
    .head { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; color: #f0f6ff; }
    .head p { color: #8ea3bd; }
    form { padding: 24px; display: flex; flex-direction: column; gap: 14px; }

    /* Elección de perfil (demo) */
    .pick { display: flex; flex-direction: column; gap: 12px; }
    .pick-title { text-align: center; color: #f0f6ff; }
    .pick-title h1 { font-size: 1.3rem; }
    .pick-title p { color: #8ea3bd; font-size: 0.9rem; margin-top: 4px; }
    .roles { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    @media (max-width: 560px) { .roles { grid-template-columns: 1fr; } }
    .role {
      display: flex; flex-direction: column; align-items: flex-start; gap: 12px; padding: 18px;
      border-radius: var(--radius-lg); border: 1px solid rgba(0, 212, 255, 0.22);
      background: rgba(17, 28, 46, 0.85); color: #e6f1fb; font: inherit; text-align: left; cursor: pointer;
      transition: border-color 0.15s, transform 0.12s, background 0.15s, box-shadow 0.15s;
    }
    .role:hover:not(:disabled), .role:focus-visible {
      border-color: var(--cyan); background: rgba(17, 28, 46, 1); transform: translateY(-2px);
      box-shadow: 0 14px 30px -18px rgba(0, 212, 255, 0.6); outline: none;
    }
    .role:active:not(:disabled) { transform: scale(0.98); }
    .role:disabled { cursor: wait; opacity: 0.6; }
    .role.busy { opacity: 1; border-color: var(--cyan); }
    .role-head { display: flex; align-items: center; gap: 12px; width: 100%; }
    .role-ico {
      width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0;
      background: rgba(0, 212, 255, 0.14); color: var(--cyan);
    }
    .role-name { display: flex; flex-direction: column; }
    .role-name strong { font-size: 1.15rem; color: #fff; }
    .role-name span { font-size: 0.82rem; color: #8ea3bd; }
    .role ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; color: #c7d6e8; }
    .role li { display: flex; align-items: center; gap: 8px; }
    .role li app-icon { color: var(--cyan); }
    .role-go {
      margin-top: auto; align-self: stretch; display: flex; align-items: center; justify-content: center; gap: 6px;
      padding: 10px; border-radius: 10px; background: var(--cyan); color: var(--navy-950); font-weight: 800;
    }
    .note { text-align: center; color: #8ea3bd; font-size: 0.82rem; }

    .real {
      display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: var(--radius-lg);
      background: linear-gradient(135deg, rgba(0, 212, 255, 0.16), rgba(0, 212, 255, 0.04));
      border: 1px solid rgba(0, 212, 255, 0.45); color: #e6f1fb; text-decoration: none;
      transition: border-color 0.15s, transform 0.1s;
    }
    .real:hover { border-color: var(--cyan); transform: translateY(-1px); }
    .real-txt { display: flex; flex-direction: column; gap: 2px; font-size: 0.88rem; color: #b9cbe0; }
    .real-txt strong { color: #fff; font-size: 0.98rem; }
    .real-cta {
      flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border-radius: 999px;
      background: var(--cyan); color: var(--navy-950); font-weight: 800; font-size: 0.88rem; white-space: nowrap;
    }
    @media (max-width: 480px) { .real { flex-direction: column; align-items: stretch; text-align: left; } .real-cta { justify-content: center; } }
  `,
  template: `
    <div class="box" [class.wide]="demo">
      <div class="head">
        <app-logo [size]="56" />
        <p>Vendé rápido. Controlá tu caja, tu stock y el fiado.</p>
      </div>

      @if (demo) {
        <div class="pick">
          <div class="pick-title">
            <h1>¿Cómo querés probarlo?</h1>
            <p>Elegí un perfil y entrá. Es una demo con datos de ejemplo de un kiosco.</p>
          </div>
          <div class="roles">
            @for (r of roles; track r.user) {
              <button type="button" class="role" [class.busy]="busy() === r.user" [disabled]="!!busy()" (click)="enter(r.user)">
                <span class="role-head">
                  <span class="role-ico"><app-icon [name]="r.icon" [size]="26" /></span>
                  <span class="role-name">
                    <strong>{{ r.title }}</strong>
                    <span>Entrás como {{ r.who }}</span>
                  </span>
                </span>
                <ul>
                  @for (c of r.can; track c) {
                    <li><app-icon name="check" [size]="15" /> {{ c }}</li>
                  }
                </ul>
                <span class="role-go">
                  {{ busy() === r.user ? 'Entrando…' : 'Entrar como ' + r.title.toLowerCase() }}
                  <app-icon name="chevron" [size]="16" />
                </span>
              </button>
            }
          </div>
          <p class="note">Los datos se guardan solo en este navegador. Podés cambiar de perfil cuando quieras con "Salir".</p>
        </div>

        @if (realAppUrl) {
          <a class="real" [href]="realAppUrl" target="_blank" rel="noopener">
            <span class="real-txt">
              <strong>¿Lo querés para tu negocio?</strong>
              <span>Creá tu cuenta en la versión real: tus datos guardados en la nube y período de prueba gratis.</span>
            </span>
            <span class="real-cta">Probar gratis <app-icon name="external" [size]="16" /></span>
          </a>
        }
      } @else {
        <form class="card" (ngSubmit)="submit()">
          <div class="field">
            <label for="user">Usuario</label>
            <input id="user" class="input input-lg" name="user" [(ngModel)]="userName" autocomplete="username" required autofocus />
          </div>
          <div class="field">
            <label for="pass">Contraseña</label>
            <input id="pass" class="input input-lg" type="password" name="pass" [(ngModel)]="password" autocomplete="current-password" required />
          </div>
          <button class="btn btn-primary btn-lg" type="submit" [disabled]="!!busy()">
            <app-icon name="lock" [size]="18" /> Ingresar
          </button>
        </form>
      }
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly demo = environment.demo;
  protected readonly realAppUrl = environment.realAppUrl;
  protected readonly roles = ROLES;
  /** Perfil o formulario que está entrando (null = nada en curso). */
  protected readonly busy = signal<string | null>(null);
  protected userName = '';
  protected password = '';

  /** Demo: entra con el usuario del perfil elegido (contraseña de ejemplo "demo"). */
  protected enter(user: DemoRole['user']): void {
    this.login(user, 'demo', user);
  }

  protected submit(): void {
    if (!this.userName.trim()) {
      flagInvalid('user', 'Escribí tu usuario.', this.toast);
      return;
    }
    if (!this.password) {
      flagInvalid('pass', 'Escribí tu contraseña.', this.toast);
      return;
    }
    this.login(this.userName, this.password, 'form');
  }

  private login(userName: string, password: string, key: string): void {
    this.busy.set(key);
    this.auth.login(userName, password).subscribe({
      next: () => this.router.navigateByUrl('/vender'),
      error: (e) => {
        this.busy.set(null);
        this.toast.error(e);
      },
    });
  }
}
