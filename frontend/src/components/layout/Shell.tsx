import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Menu, X, Zap } from "lucide-react";
import { useState } from "react";

export function Shell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const navItems = [
    { href: "/", label: "صفحه اصلی" },
    { href: "/calculator", label: "ماشین‌حساب صرفه‌جویی" },
    { href: "/services", label: "خدمات" },
    { href: "/license", label: "مجوز و اعتبار" },
    { href: "/about", label: "درباره ما" },
    { href: "/contact", label: "تماس با ما" },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col selection:bg-primary/30 selection:text-primary-foreground">
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-primary hover:opacity-80 transition-opacity" data-testid="link-logo">
            <Zap className="w-6 h-6 fill-primary" />
            <span className="font-bold text-xl tracking-tight text-foreground">
              سافبا <span className="text-primary font-black">SAFBA</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm font-medium transition-colors hover:text-primary ${
                  location === item.href ? "text-primary" : "text-muted-foreground"
                }`}
                data-testid={`link-nav-${item.href.replace("/", "") || "home"}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            className="md:hidden p-2 text-foreground"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            data-testid="button-mobile-menu"
          >
            {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Nav */}
        {isMenuOpen && (
          <div className="md:hidden border-t border-border/40 bg-background/95 backdrop-blur-md p-4 space-y-4">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`block px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  location === item.href
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent/50"
                }`}
                onClick={() => setIsMenuOpen(false)}
                data-testid={`link-mobile-nav-${item.href.replace("/", "") || "home"}`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1 flex flex-col">{children}</main>

      <footer className="border-t border-border/40 bg-card/50 mt-auto">
        <div className="container mx-auto px-4 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-center md:text-right">
            <p className="text-sm text-muted-foreground">
              &copy; سامانه فروش برق ایران (سافبا SAFBA) | زیرمجموعه شرکت گیتی‌فاز | دارای پروانه خرده‌فروشی از وزارت نیرو
            </p>
          </div>
          <div className="flex items-center gap-4 text-sm font-medium text-muted-foreground/80">
            <span>SAFBA.IR</span>
            <span className="w-1 h-1 rounded-full bg-border"></span>
            <span>SAFBA.COM</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
