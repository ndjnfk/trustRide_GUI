import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

interface DesignTheme {
  key: string;
  label: string;
  /** Background gradient — upar-left se neeche-right */
  bg: [string, string, string];
  heading: [string, string];
  accent: string;
  highlight: string;
  text: string;
}

const THEMES: DesignTheme[] = [
  { key: 'ocean', label: 'Ocean', bg: ['#071226', '#0b2347', '#12396b'],
    heading: ['#ffffff', '#f3d27a'], accent: '#22d3ee', highlight: '#f3d27a', text: '#b8d2f0' },
  { key: 'cream', label: 'Cream', bg: ['#fffaf2', '#fdf0da', '#f8dfb4'],
    heading: ['#1f2937', '#92400e'], accent: '#b45309', highlight: '#92400e', text: '#374151' },
  { key: 'forest', label: 'Forest', bg: ['#06251b', '#0f3d2e', '#17684a'],
    heading: ['#ffffff', '#bbf7d0'], accent: '#4ade80', highlight: '#fde68a', text: '#d1fae5' },
  { key: 'royal', label: 'Royal', bg: ['#1b1046', '#3b1d7a', '#6d28d9'],
    heading: ['#ffffff', '#e9d5ff'], accent: '#c4b5fd', highlight: '#fcd34d', text: '#ddd6fe' },
  { key: 'sunset', label: 'Sunset', bg: ['#4a0d2a', '#a3244a', '#ea580c'],
    heading: ['#ffffff', '#fed7aa'], accent: '#fde047', highlight: '#fde047', text: '#ffe4e6' },
  { key: 'midnight', label: 'Midnight', bg: ['#030712', '#111827', '#1f2937'],
    heading: ['#ffffff', '#93c5fd'], accent: '#60a5fa', highlight: '#fbbf24', text: '#cbd5e1' },
];

/**
 * Footer strip ke do shape. Desktop 1100x110 (10:1) aur phone 390x65 (6:1) —
 * dono 2-3x resolution par bante hain taaki sharp dikhein. Footer CSS me yahi
 * ratio hai, isliye kuch katta nahi.
 */
const DESKTOP = { w: 2200, h: 220 };
const PHONE = { w: 1200, h: 200 };

/** Editor ki settings — banner ke saath save hoti hain taaki Edit par wapas mil jayein */
export interface BannerDesign {
  theme: string;
  icon: string;
  brand: string;
  badge: string;
  heading: string;
  description: string;
  button: string;
  /** Apni photo / logo, chhota karke data URL me */
  photo: string | null;
}

export interface DesignedBanner {
  design: BannerDesign;
  desktop: File;
  mobile: File;
  title: string;
  subtitle: string;
  button: string;
  link: string;
}

const FONT = "'Segoe UI', Roboto, Arial, sans-serif";

/**
 * Admin ke liye chhota banner editor. Sab kuch canvas par banta hai (koi
 * library nahi); Save par parent `export()` se dono images aur settings leta hai.
 */
@Component({
  selector: 'app-banner-designer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './banner-designer.html',
  styleUrl: './banner-designer.css',
})
export class BannerDesigner implements OnInit, AfterViewInit {
  /** Form me pehle se likha ho to editor usi se shuru hota hai */
  @Input() startTitle = '';
  @Input() startSubtitle = '';
  @Input() startButton = '';
  /** Pichhli baar save hua design — ho to upar wali teeno values se pehle */
  @Input() saved: BannerDesign | null = null;
  @Input() startLink = '';

  @ViewChild('desktopCanvas') desktopRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('phoneCanvas') phoneRef!: ElementRef<HTMLCanvasElement>;

  private cdr = inject(ChangeDetectorRef);
  readonly themes = THEMES;
  /**
   * Ready-made pictures. `art` = [badi, upar wali chhoti, neeche wali chhoti] —
   * emoji se banti hain, isliye koi image file rakhne ya copyright ki jhanjhat nahi.
   */
  readonly icons: { key: string; label: string; art?: string[] }[] = [
    { key: 'mic', label: 'Podcast mic' },
    { key: 'studio', label: 'Studio / interview', art: ['🎧', '🎙️', '💬'] },
    { key: 'students', label: 'Students / education', art: ['🎓', '📚', '✏️'] },
    { key: 'tech', label: 'IT / coding', art: ['💻', '⚙️', '💡'] },
    { key: 'growth', label: 'Career growth', art: ['🚀', '📈', '🏆'] },
    { key: 'jobs', label: 'Jobs / hiring', art: ['💼', '🤝', '📝'] },
    { key: 'event', label: 'Event / seminar', art: ['📅', '🎤', '📍'] },
    { key: 'ride', label: 'Car ride', art: ['🚗', '📍', '🛣️'] },
    { key: 'ev', label: 'EV charging', art: ['🔋', '⚡', '🚙'] },
    { key: 'shop', label: 'Shopping', art: ['🛍️', '🛒', '🏷️'] },
    { key: 'offer', label: 'Offer / sale', art: ['🎁', '🏷️', '✨'] },
    { key: 'food', label: 'Food / tiffin', art: ['🍱', '🥗', '☕'] },
    { key: 'celebrate', label: 'Festival / celebration', art: ['🎉', '🪔', '✨'] },
    { key: 'none', label: 'No picture' },
  ];

  theme = THEMES[0];
  icon = 'mic';
  brand = 'TRISHAKSHA TECHNOLOGIES';
  badge = 'COMING SOON';
  heading = 'Podcast Studio';
  description = 'For IT professionals and students of Saharanpur only';
  button = 'Check now';
  /** Banner par click karne se kahan jaana hai */
  link = '';
  /** Apni photo / logo — ho to icon ki jagah yahi dikhti hai */
  photo: HTMLImageElement | null = null;

  ngOnInit(): void {
    if (this.startTitle) this.heading = this.startTitle;
    if (this.startSubtitle) this.description = this.startSubtitle;
    if (this.startButton) this.button = this.startButton;

    this.link = this.startLink;

    const d = this.saved;
    if (!d) return;
    this.theme = THEMES.find((t) => t.key === d.theme) ?? THEMES[0];
    this.icon = d.icon;
    this.brand = d.brand;
    this.badge = d.badge;
    this.heading = d.heading;
    this.description = d.description;
    this.button = d.button;
    if (d.photo) this.loadPhoto(d.photo);
  }

  ngAfterViewInit(): void {
    this.draw();
  }

  pickTheme(theme: DesignTheme): void {
    this.theme = theme;
    this.draw();
  }

  swatch(t: DesignTheme): string {
    return `linear-gradient(135deg, ${t.bg.join(', ')})`;
  }

  onPhoto(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    this.loadPhoto(url, () => URL.revokeObjectURL(url));
  }

  private loadPhoto(src: string, done: () => void = () => {}): void {
    const img = new Image();
    img.onload = () => {
      this.photo = img;
      done();
      this.draw();
      // Zoneless: "Remove" button aur dropdown ki state update karni hai
      this.cdr.markForCheck();
    };
    img.onerror = done;
    img.src = src;
  }

  /** Banner me photo chhoti hi dikhti hai, isliye save karne se pehle chhota kar lo. */
  private photoData(): string | null {
    if (!this.photo) return null;
    const scale = Math.min(1, 500 / Math.max(this.photo.width, this.photo.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(this.photo.width * scale);
    canvas.height = Math.round(this.photo.height * scale);
    canvas.getContext('2d')?.drawImage(this.photo, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.9);
  }

  removePhoto(input: HTMLInputElement): void {
    input.value = '';
    this.photo = null;
    this.draw();
  }

  /** Dono images aur settings. Image na ban paaye to null. */
  async export(): Promise<DesignedBanner | null> {
    this.draw();
    const [desktop, mobile] = await Promise.all([
      this.toFile(this.desktopRef, 'banner.jpg'),
      this.toFile(this.phoneRef, 'banner-phone.jpg'),
    ]);
    if (!desktop || !mobile) return null;
    return {
      design: {
        theme: this.theme.key,
        icon: this.icon,
        brand: this.brand,
        badge: this.badge,
        heading: this.heading,
        description: this.description,
        button: this.button,
        photo: this.photoData(),
      },
      desktop,
      mobile,
      title: this.heading.trim(),
      subtitle: this.description.trim(),
      button: this.button.trim(),
      link: this.link.trim(),
    };
  }

  async download(): Promise<void> {
    this.draw();
    const file = await this.toFile(this.desktopRef, 'banner.jpg');
    if (!file) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  private toFile(ref: ElementRef<HTMLCanvasElement>, name: string): Promise<File | null> {
    return new Promise((resolve) =>
      ref.nativeElement.toBlob(
        (blob) => resolve(blob ? new File([blob], name, { type: 'image/jpeg' }) : null),
        'image/jpeg',
        0.92
      )
    );
  }

  draw(): void {
    this.drawStrip(this.desktopRef?.nativeElement, false);
    this.drawStrip(this.phoneRef?.nativeElement, true);
  }

  private drawStrip(canvas: HTMLCanvasElement | undefined, phone: boolean): void {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const t = this.theme;
    const { w, h } = phone ? PHONE : DESKTOP;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    t.bg.forEach((color, i) => bg.addColorStop(i / 2, color));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    let x = phone ? 30 : 60;
    if (this.photo) {
      const box = phone ? { w: 170, h: 170 } : { w: 340, h: 190 };
      const scale = Math.min(box.w / this.photo.width, box.h / this.photo.height);
      const pw = this.photo.width * scale;
      const ph = this.photo.height * scale;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, (h - ph) / 2, pw, ph, 18);
      ctx.clip();
      ctx.drawImage(this.photo, x, (h - ph) / 2, pw, ph);
      ctx.restore();
      x += pw + (phone ? 24 : 40);
    } else if (this.icon !== 'none') {
      const r = phone ? 75 : 88;
      this.drawPicture(ctx, x + r, h / 2, r);
      x += r * 2 + (phone ? 24 : 40);
    }

    // Button daayein. Kone me footer ka "Ad" badge aata hai, isliye jagah chhodi hai
    let right = w - (phone ? 56 : 120);
    const label = this.button.trim();
    if (label) {
      const size = phone ? 38 : 46;
      ctx.font = `700 ${size}px ${FONT}`;
      const bw = Math.min(ctx.measureText(label).width, phone ? 270 : 420) + size * 1.4;
      const bh = size * 2;
      ctx.fillStyle = t.accent;
      ctx.beginPath();
      ctx.roundRect(right - bw, (h - bh) / 2, bw, bh, bh / 2);
      ctx.fill();
      ctx.fillStyle = t.bg[0];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, right - bw / 2, h / 2 + 2, bw - size);
      right -= bw + (phone ? 24 : 50);
    }

    // Phone par jagah kam hai: sirf heading aur ek line
    const badge = phone ? '' : this.badge.trim();
    const lines = [
      { text: phone ? '' : this.brand.trim(), size: 28, weight: 800, color: t.highlight },
      { text: this.heading.trim(), size: phone ? 68 : 80, weight: 900, color: t.heading[0] },
      { text: this.description.trim(), size: phone ? 36 : 40, weight: 400, color: t.text },
    ];
    const total = lines.reduce((sum, l) => sum + (l.text ? l.size * 1.2 : 0), 0);
    let y = (h - total) / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    lines.forEach((l, i) => {
      if (!l.text) return;
      const middle = y + l.size * 0.6;
      let badgeWidth = 0;
      if (i === 1 && badge) {
        ctx.font = `700 28px ${FONT}`;
        badgeWidth = ctx.measureText(badge).width + 44;
      }
      const room = right - x - (badgeWidth ? badgeWidth + 30 : 0);

      let size = l.size;
      ctx.font = `${l.weight} ${size}px ${FONT}`;
      const width = ctx.measureText(l.text).width;
      if (width > room) {
        size *= room / width;
        ctx.font = `${l.weight} ${size}px ${FONT}`;
      }
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, x, middle);

      if (badgeWidth) {
        const bx = x + Math.min(width, room) + 30;
        ctx.strokeStyle = t.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(bx, middle - 25, badgeWidth, 50, 25);
        ctx.stroke();
        ctx.fillStyle = t.accent;
        ctx.font = `700 28px ${FONT}`;
        ctx.fillText(badge, bx + 22, middle + 1);
      }
      y += l.size * 1.2;
    });
  }

  /** Gol backdrop me chuni hui picture. */
  private drawPicture(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    const t = this.theme;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = t.accent + '2e';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = t.accent + '99';
    ctx.stroke();

    const art = this.icons.find((i) => i.key === this.icon)?.art;
    if (art) {
      ctx.font = `${r * 1.1}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = t.heading[0];
      ctx.fillText(art[0], cx, cy + r * 0.06);
      return;
    }
    // Mic 1060,370 ke aas-paas bana hai — use gole ke andar chhota karo
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(r / 350, r / 350);
    ctx.translate(-1060, -370);
    this.drawMic(ctx);
    ctx.restore();
  }

  private drawMic(ctx: CanvasRenderingContext2D): void {
    const t = this.theme;
    const cx = 1060;
    const fill = ctx.createLinearGradient(cx - 140, 110, cx + 140, 620);
    fill.addColorStop(0, t.heading[1]);
    fill.addColorStop(1, t.highlight);

    ctx.lineCap = 'round';
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(cx - 100, 110, 200, 350, 100);
    ctx.fill();

    ctx.strokeStyle = t.bg[1];
    ctx.lineWidth = 10;
    for (const y of [210, 255, 300, 345]) {
      ctx.beginPath();
      ctx.moveTo(cx - 100, y);
      ctx.lineTo(cx + 100, y);
      ctx.stroke();
    }

    ctx.strokeStyle = fill;
    ctx.lineWidth = 24;
    ctx.stroke(new Path2D(`M${cx - 142} 330V360C${cx - 142} 440 ${cx - 80} 505 ${cx} 505S${cx + 142} 440 ${cx + 142} 360V330`));
    ctx.stroke(new Path2D(`M${cx} 505V620M${cx - 90} 625H${cx + 90}`));

    // Awaaz ki lehrein
    ctx.strokeStyle = t.accent;
    ctx.lineWidth = 9;
    ctx.stroke(new Path2D(`M${cx - 158} 210Q${cx - 210} 300 ${cx - 158} 390M${cx + 158} 210Q${cx + 210} 300 ${cx + 158} 390`));
    ctx.globalAlpha = 0.45;
    ctx.stroke(new Path2D(`M${cx - 202} 170Q${cx - 278} 300 ${cx - 202} 430M${cx + 202} 170Q${cx + 278} 300 ${cx + 202} 430`));
    ctx.globalAlpha = 1;
  }
}
