import { Building2, Globe } from "lucide-react";

export default function About() {
  return (
    <div className="flex-1 py-20">
      <div className="container mx-auto px-4 max-w-4xl space-y-24">
        
        {/* SAFBA Section */}
        <section className="space-y-8">
          <div className="flex items-center gap-4 border-b border-border pb-6">
            <div className="w-12 h-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Globe className="w-6 h-6" />
            </div>
            <h1 className="text-3xl font-bold">درباره سافبا</h1>
          </div>
          
          <div className="prose prose-invert max-w-none text-muted-foreground leading-loose text-lg">
            <p>
              <strong className="text-foreground">سافبا (SAFBA)</strong> سامانه فروش برق ایران است — بستر رسمی دیجیتال شرکت گیتی‌فاز برای ارتباط یکپارچه و شفاف مشترکان با بازار آزاد برق ایران.
            </p>
            <p>
              هدف ما ساده‌سازی پیچیدگی‌های بازار انرژی است. از طریق سافبا، مشترکان صنعتی، تجاری و کشاورزی می‌توانند بدون درگیری با فرآیندهای اداری زمان‌بر، برق مورد نیاز کسب‌وکار خود را مستقیم از طریق قراردادهای دوجانبه یا بورس انرژی با رقابتی‌ترین قیمت‌ها تهیه کنند.
            </p>
          </div>

          {/* Simple Flow Diagram */}
          <div className="bg-card border border-border rounded-xl p-8 flex flex-col md:flex-row items-center justify-between gap-4 mt-8">
            <div className="flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-accent flex items-center justify-center font-bold text-foreground">مشترک</div>
            </div>
            <div className="h-8 md:h-1 md:w-16 bg-border flex-shrink-0 relative">
              <div className="absolute right-1/2 bottom-0 translate-x-1/2 translate-y-1/2 md:translate-y-0 md:translate-x-0 md:-right-2 md:top-1/2 md:-translate-y-1/2 w-3 h-3 border-r-2 border-b-2 md:border-b-0 md:border-t-2 border-primary rotate-45 md:-rotate-45"></div>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center font-bold text-primary-foreground">سافبا</div>
            </div>
            <div className="h-8 md:h-1 md:w-16 bg-border flex-shrink-0 relative">
              <div className="absolute right-1/2 bottom-0 translate-x-1/2 translate-y-1/2 md:translate-y-0 md:translate-x-0 md:-right-2 md:top-1/2 md:-translate-y-1/2 w-3 h-3 border-r-2 border-b-2 md:border-b-0 md:border-t-2 border-primary rotate-45 md:-rotate-45"></div>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center font-bold text-secondary-foreground text-sm text-center">گیتی‌فاز</div>
            </div>
            <div className="h-8 md:h-1 md:w-16 bg-border flex-shrink-0 relative">
              <div className="absolute right-1/2 bottom-0 translate-x-1/2 translate-y-1/2 md:translate-y-0 md:translate-x-0 md:-right-2 md:top-1/2 md:-translate-y-1/2 w-3 h-3 border-r-2 border-b-2 md:border-b-0 md:border-t-2 border-primary rotate-45 md:-rotate-45"></div>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="px-4 py-3 rounded-lg bg-background border border-border flex items-center justify-center font-bold text-foreground text-center">بازار آزاد<br/>برق ایران</div>
            </div>
          </div>
        </section>

        {/* GitiFaz Section */}
        <section className="space-y-8">
          <div className="flex items-center gap-4 border-b border-border pb-6">
            <div className="w-12 h-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <h2 className="text-3xl font-bold">درباره گیتی‌فاز</h2>
          </div>
          
          <div className="prose prose-invert max-w-none text-muted-foreground leading-loose text-lg">
            <p>
              شرکت <strong>گیتی‌فاز</strong> بنیان‌گذار و مالک سامانه سافبا بوده و مسئولیت حقوقی و فنی ارائه خدمات برق به مشترکان را به طور کامل بر عهده دارد.
            </p>
            <p>
              گیتی‌فاز با دارا بودن <strong>پروانه رسمی خرده‌فروشی برق از وزارت نیرو</strong> و به عنوان عضو کلیدی <strong>گروه توسعه انرژی گیتی نورد</strong>، ظرفیت‌های گسترده‌ای در زمینه‌های مشاوره بازار برق، عقد قراردادهای دوجانبه، خرید از بورس انرژی، طراحی سیستم‌های خورشیدی و ممیزی انرژی در اختیار مشترکان خود قرار می‌دهد.
            </p>
          </div>

          <div className="mt-12 p-8 rounded-xl bg-gradient-to-r from-primary/10 via-background to-background border-r-4 border-primary text-xl font-medium text-foreground">
            «سافبا ابزار ما برای شفافیت است، و گیتی‌فاز پشتوانه ما برای اطمینان.»
          </div>
        </section>

      </div>
    </div>
  );
}
