import { Link } from "wouter";
import { ArrowLeft, Activity, Shield, Zap, TrendingDown } from "lucide-react";

export default function Home() {
  return (
    <div className="flex-1 flex flex-col w-full">
      {/* Hero Section */}
      <section className="relative min-h-[85dvh] flex items-center justify-center overflow-hidden border-b border-border/40">
        <div className="absolute inset-0 z-0 bg-background">
          <picture className="block w-full h-full">
            <source media="(max-width: 767px)" srcSet="/hero-power-grid-mobile.jpg" />
            <img
              src="/hero-power-grid-wide.jpg"
              alt="شبکه توزیع و انتقال برق در زمان غروب"
              className="w-full h-full object-cover object-center opacity-80"
            />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/45 to-background"></div>
          <div className="absolute inset-0 bg-gradient-to-l from-background/90 via-background/35 to-transparent"></div>
        </div>

        <div className="container relative z-10 px-4 py-20 flex flex-col items-start max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium mb-6">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
            مجوز رسمی از وزارت نیرو
          </div>
          
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-black text-foreground tracking-tight leading-[1.1] mb-6">
            سامانه فروش <br className="hidden md:block" />
            <span className="text-primary">برق ایران</span>
          </h1>
          
          <p className="text-xl md:text-2xl text-muted-foreground font-light mb-4 max-w-2xl">
            سافبا <span className="font-semibold text-foreground/80">(SAFBA)</span> — خرید برق آزاد برای مشترکان صنعتی و تجاری
          </p>
          
          <p className="text-base md:text-lg text-muted-foreground/80 mb-10 max-w-2xl leading-relaxed">
            با پشتوانه پروانه رسمی وزارت نیرو، برق خود را مستقیم از بازار آزاد تهیه کنید و هزینه‌های انرژی سازمان خود را بهینه‌سازی نمایید.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            <Link
              href="/calculator"
              className="w-full sm:w-auto h-12 px-8 inline-flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-all hover:scale-105 active:scale-95"
              data-testid="link-hero-calculator"
            >
              ماشین‌حساب صرفه‌جویی
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Link
              href="/about"
              className="w-full sm:w-auto h-12 px-8 inline-flex items-center justify-center gap-2 rounded-md border border-border bg-background/50 backdrop-blur-sm text-foreground font-medium hover:bg-accent/50 transition-colors"
              data-testid="link-hero-about"
            >
              درباره ما
            </Link>
          </div>
        </div>
      </section>

      {/* Stats / Features Bar */}
      <section className="border-b border-border/40 bg-card/30">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-10">
            {[
              { label: "مشترک صنعتی", icon: Activity },
              { label: "بازار دوجانبه", icon: Zap },
              { label: "بورس انرژی", icon: TrendingDown },
              { label: "پشتوانه رسمی", icon: Shield },
            ].map((stat, i) => (
              <div key={i} className="flex flex-col items-center justify-center text-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <stat.icon className="w-6 h-6" />
                </div>
                <span className="text-sm font-medium text-foreground/90">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Services */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold mb-4">خدمات کلیدی سافبا</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              راهکارهای جامع برای مدیریت و تأمین انرژی پایدار با بهینه‌ترین هزینه ممکن در بازار آزاد برق ایران.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: "خرید از بازار دوجانبه",
                desc: "انعقاد قرارداد مستقیم با نیروگاه‌ها برای تضمین قیمت و پایداری تأمین انرژی در بلندمدت.",
              },
              {
                title: "بورس انرژی",
                desc: "خرید رقابتی و شفاف انرژی الکتریکی از طریق بورس انرژی ایران با کارمزدهای رقابتی.",
              },
              {
                title: "مشاوره و تحلیل",
                desc: "بررسی تخصصی قبوض، ممیزی مصرف و ارائه راهکارهای کاهش هزینه‌های پنهان انرژی.",
              },
            ].map((service, i) => (
              <div key={i} className="group p-6 rounded-xl border border-border bg-card hover:border-primary/50 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-4 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <Zap className="w-5 h-5" />
                </div>
                <h3 className="text-xl font-bold mb-3">{service.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {service.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 border-t border-border/40 relative overflow-hidden">
        <div className="absolute inset-0 bg-primary/5"></div>
        <div className="container mx-auto px-4 relative z-10 text-center max-w-2xl">
          <h2 className="text-3xl font-bold mb-6">همین امروز با ما تماس بگیرید</h2>
          <p className="text-muted-foreground mb-10">
            کارشناسان گیتی‌فاز آماده‌اند تا بهترین راهکار تأمین برق را بر اساس الگوی مصرف سازمان شما پیشنهاد دهند.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="tel:+982188385634"
              className="w-full sm:w-auto h-12 px-8 inline-flex items-center justify-center rounded-md bg-card border border-border text-foreground font-medium hover:bg-accent transition-colors"
              data-testid="link-home-call"
            >
              ۰۲۱-۸۸۳۸۵۶۳۴
            </a>
            <Link
              href="/contact"
              className="w-full sm:w-auto h-12 px-8 inline-flex items-center justify-center rounded-md bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
              data-testid="link-home-consult"
            >
              درخواست مشاوره آنلاین
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
