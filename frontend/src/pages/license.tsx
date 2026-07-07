import { Shield, CheckCircle } from "lucide-react";

export default function License() {
  return (
    <div className="flex-1 py-20">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="text-center mb-16">
          <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center text-primary mb-6">
            <Shield className="w-8 h-8" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold mb-4">مجوز و اعتبار</h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            سافبا بستر رسمی و دیجیتال شرکت گیتی‌فاز است. تمامی فعالیت‌های این سامانه تحت نظارت مستقیم وزارت نیرو انجام می‌پذیرد.
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-8 md:p-12 mb-10 shadow-sm relative overflow-hidden">
          {/* Decorative watermark */}
          <Shield className="absolute -left-10 -bottom-10 w-64 h-64 text-primary/5 opacity-50 pointer-events-none rotate-12" />
          
          <div className="relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm text-muted-foreground mb-1">شرکت مادر</h3>
                  <p className="text-lg font-semibold flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-primary" />
                    شرکت گیتی‌فاز
                  </p>
                </div>
                <div>
                  <h3 className="text-sm text-muted-foreground mb-1">نوع مجوز</h3>
                  <p className="text-lg font-semibold">پروانه خرده‌فروشی برق</p>
                </div>
                <div>
                  <h3 className="text-sm text-muted-foreground mb-1">مرجع صدور</h3>
                  <p className="text-lg font-semibold">وزارت نیرو جمهوری اسلامی ایران</p>
                </div>
              </div>

              <div className="space-y-6">
                <div>
                  <h3 className="text-sm text-muted-foreground mb-1">گروه مادر</h3>
                  <p className="text-lg font-semibold">گروه توسعه انرژی گیتی نورد</p>
                </div>
                <div>
                  <h3 className="text-sm text-muted-foreground mb-1">شماره پروانه</h3>
                  <p className="text-lg font-mono font-medium tracking-wider text-primary">۴۲۱-۱۴۰۴-۱۸۶۱</p>
                </div>
                <div>
                  <h3 className="text-sm text-muted-foreground mb-1">تاریخ صدور</h3>
                  <p className="text-lg font-semibold">۱۴۰۴/۰۷/۰۲</p>
                </div>
              </div>
            </div>

            <div className="mt-10 pt-8 border-t border-border/50">
              <p className="text-muted-foreground leading-relaxed mb-6">
                این سامانه زیرمجموعه شرکت گیتی‌فاز بوده و تمامی فعالیت‌های آن در چارچوب پروانه خرده‌فروشی برق صادره از وزارت نیرو جمهوری اسلامی ایران انجام می‌پذیرد.
              </p>
              
              <div className="inline-flex items-center gap-3 px-4 py-3 rounded-md bg-accent/50 text-sm font-medium">
                <span className="text-muted-foreground">تأیید آنلاین اصالت پروانه:</span>
                <a href="https://mojavez.moe.gov.ir" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline" data-testid="link-mojavez">
                  mojavez.moe.gov.ir
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
