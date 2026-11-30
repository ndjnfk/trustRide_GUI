import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Adminservice } from '../../services/adminservice';
import { AdminSessionHelper } from '../../helpers/admin-session-helper';
import { Snackbar } from '../../services/snackbar';
import { SideBar } from '../side-bar/side-bar';

interface Permission { key: string; label: string; description: string }
interface Role {
  _id: string;
  name: string;
  description: string;
  permissions: string[];
  admin_count: number;
}
interface AdminRow {
  _id: string;
  name: string;
  email: string;
  is_super: boolean;
  role_id: string | null;
  role_name: string | null;
  is_active: boolean;
  last_login_at: string | null;
}

/**
 * Super admin page: admin users + roles.
 *
 *   Roles  — naam + kin tabs ka access (dynamic: banao / badlo / hatao)
 *   Admins — login wale admin users; har ko ek role (ya super admin)
 *
 * Asli permission check backend karta hai — role badalte hi agli request par lagu.
 */
@Component({
  selector: 'app-admin-access-page',
  imports: [CommonModule, FormsModule, SideBar],
  templateUrl: './admin-access-page.html',
  // Layout (sidebar ke saath margin) registration-limit.css se — baaki admin pages jaisa
  styleUrls: ['../registration-limit/registration-limit.css', './admin-access-page.css'],
})
export class AdminAccessPage implements OnInit {
  tab: 'admins' | 'roles' = 'admins';

  permissions: Permission[] = [];
  roles: Role[] = [];
  admins: AdminRow[] = [];
  loading = true;
  saving = false;

  readonly myId = AdminSessionHelper.getAdminUser()?.id ?? '';

  // ── Role form ──
  roleFormOpen = false;
  roleId: string | null = null;
  roleName = '';
  roleDescription = '';
  rolePermissions = new Set<string>();

  // ── Admin form ──
  adminFormOpen = false;
  adminId: string | null = null;
  adminName = '';
  adminEmail = '';
  adminPassword = '';
  adminAccess: 'role' | 'super' = 'role';
  adminRoleId = '';
  showPassword = false;

  constructor(
    private adminService: Adminservice,
    private snackbar: Snackbar,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadAll();
  }

  private loadAll(): void {
    this.loading = true;
    this.adminService.getAdminRoles().subscribe({
      next: (res: any) => {
        this.permissions = res?.permissions ?? [];
        this.roles = res?.roles ?? [];
        this.cdr.detectChanges();
      },
      error: (err: any) => this.snackbar.error(err?.error?.message || 'Could not load roles'),
    });
    this.adminService.getAdminUsers().subscribe({
      next: (res: any) => {
        this.admins = res?.admins ?? [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.loading = false;
        this.snackbar.error(err?.error?.message || 'Could not load admins');
        this.cdr.detectChanges();
      },
    });
  }

  permissionLabel(key: string): string {
    return this.permissions.find((p) => p.key === key)?.label ?? key;
  }

  // ───────────────────────── Roles ─────────────────────────

  openRoleForm(role?: Role): void {
    this.roleFormOpen = true;
    this.roleId = role?._id ?? null;
    this.roleName = role?.name ?? '';
    this.roleDescription = role?.description ?? '';
    this.rolePermissions = new Set(role?.permissions ?? []);
  }

  closeRoleForm(): void {
    this.roleFormOpen = false;
  }

  togglePermission(key: string): void {
    this.rolePermissions.has(key) ? this.rolePermissions.delete(key) : this.rolePermissions.add(key);
  }

  toggleAllPermissions(): void {
    this.rolePermissions =
      this.rolePermissions.size === this.permissions.length
        ? new Set<string>()
        : new Set(this.permissions.map((p) => p.key));
  }

  saveRole(): void {
    if (this.saving) return;
    const body = {
      name: this.roleName.trim(),
      description: this.roleDescription.trim(),
      permissions: Array.from(this.rolePermissions),
    };
    if (body.name.length < 2) return void this.snackbar.error('Enter a role name');
    if (!body.permissions.length) return void this.snackbar.error('Choose at least one tab for this role');

    this.saving = true;
    const req = this.roleId
      ? this.adminService.updateAdminRole(this.roleId, body)
      : this.adminService.createAdminRole(body);
    req.subscribe({
      next: (res: any) => {
        this.saving = false;
        this.snackbar.success(res?.message || 'Role saved');
        this.roleFormOpen = false;
        this.loadAll();
      },
      error: (err: any) => {
        this.saving = false;
        this.snackbar.error(err?.error?.message || 'Could not save role');
        this.cdr.detectChanges();
      },
    });
  }

  deleteRole(role: Role): void {
    if (!confirm(`Delete the role "${role.name}"?`)) return;
    this.adminService.deleteAdminRole(role._id).subscribe({
      next: (res: any) => {
        this.snackbar.success(res?.message || 'Role deleted');
        this.loadAll();
      },
      error: (err: any) => this.snackbar.error(err?.error?.message || 'Could not delete role'),
    });
  }

  // ───────────────────────── Admins ─────────────────────────

  openAdminForm(admin?: AdminRow): void {
    this.adminFormOpen = true;
    this.adminId = admin?._id ?? null;
    this.adminName = admin?.name ?? '';
    this.adminEmail = admin?.email ?? '';
    this.adminPassword = '';
    this.showPassword = false;
    this.adminAccess = admin?.is_super ? 'super' : 'role';
    this.adminRoleId = admin?.role_id ?? this.roles[0]?._id ?? '';
  }

  closeAdminForm(): void {
    this.adminFormOpen = false;
  }

  saveAdmin(): void {
    if (this.saving) return;
    const editing = !!this.adminId;
    const name = this.adminName.trim();
    const email = this.adminEmail.trim();

    if (name.length < 2) return void this.snackbar.error('Enter the admin name');
    if (!editing && !/^\S+@\S+\.\S+$/.test(email)) return void this.snackbar.error('Enter a valid email');
    if (!editing && this.adminPassword.length < 8) return void this.snackbar.error('Password must be at least 8 characters');
    if (editing && this.adminPassword && this.adminPassword.length < 8) {
      return void this.snackbar.error('Password must be at least 8 characters');
    }
    if (this.adminAccess === 'role' && !this.adminRoleId) {
      return void this.snackbar.error('Choose a role — or create one in the Roles tab first');
    }

    const access =
      this.adminAccess === 'super' ? { is_super: true } : { role_id: this.adminRoleId, is_super: false };
    const body: any = { name, ...access };
    if (this.adminPassword) body.password = this.adminPassword;
    if (!editing) body.email = email;

    this.saving = true;
    const req = editing
      ? this.adminService.updateAdminUser(this.adminId!, body)
      : this.adminService.createAdminUser(body);
    req.subscribe({
      next: (res: any) => {
        this.saving = false;
        this.snackbar.success(res?.message || 'Admin saved');
        this.adminFormOpen = false;
        this.loadAll();
      },
      error: (err: any) => {
        this.saving = false;
        this.snackbar.error(err?.error?.message || 'Could not save admin');
        this.cdr.detectChanges();
      },
    });
  }

  toggleActive(admin: AdminRow): void {
    const next = !admin.is_active;
    if (!next && !confirm(`Disable ${admin.name}? They will be logged out and cannot sign in until you enable them again.`)) return;
    this.adminService.updateAdminUser(admin._id, { is_active: next }).subscribe({
      next: (res: any) => {
        this.snackbar.success(res?.message || 'Admin updated');
        this.loadAll();
      },
      error: (err: any) => this.snackbar.error(err?.error?.message || 'Could not update admin'),
    });
  }

  deleteAdmin(admin: AdminRow): void {
    if (!confirm(`Delete the admin ${admin.name} (${admin.email})? This cannot be undone.`)) return;
    this.adminService.deleteAdminUser(admin._id).subscribe({
      next: (res: any) => {
        this.snackbar.success(res?.message || 'Admin deleted');
        this.loadAll();
      },
      error: (err: any) => this.snackbar.error(err?.error?.message || 'Could not delete admin'),
    });
  }
}
