import { Zap, Activity, Building, BarChart3, LineChart, FileText, Sun, Leaf } from "lucide-react";

export default function Services() {
  const services = [
    {
      icon: Zap,
      title: "قرارداد دوجانبه",
      desc: "انعقاد قرارداد خرید برق مستقیم از طریق بازار دوجانبه برای تضمین پایداری و ثبات قیمت."
    },
    {
      icon: Activity,
      title: "بورس انرژی",
      desc: "خرید رقابتی و شفاف انرژی الکتریکی از بورس انرژی ایران با شرایط منعطف."
    },
    {
      icon: FileText,
      title: "تحلیل قبوض",
      desc: "بررسی تخصصی قبوض برق صنعتی و شناسایی پتانسیل‌های کاهش هزینه."
    },
    {
      icon: BarChart3,
      title: "محاسبه صرفه‌جویی",
      desc: "برآورد دقیق میزان کاهش هزینه‌ها در صورت تغییر تأمین‌کننده به بازار آزاد."
    },
    {
      icon: LineChart,
      title: "پیگیری آنلاین",
      desc: "رصد و پایش وضعیت قراردادها، مصارف و صورت‌حساب‌ها به صورت مستمر."
    },
    {
      icon: Building,
      title: "مشاوره تخصصی",
      desc: "ارتباط مستقیم با کارشناسان خبره انرژی برای بهینه‌سازی الگوی مصرف سازمان."
    },
    {
      icon: Sun,
      title: "سیستم‌های خورشیدی",
      desc: "طراحی، تأمین تجهیزات و نصب نیروگاه‌های تجدیدپذیر خورشیدی برای صنایع."
    },
    {
      icon: Leaf,
      title: "ممیزی انرژی",
      desc: "ارزیابی جامع تجهیزات و فرآیندها برای اجرای راهکارهای کاهش شدت مصرف انرژی."
    }
  ];

  return (
    <div className="flex-1 py-20 bg-background">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center mb-16">
          <h1 className="text-3xl md:text-4xl font-bold mb-4">خدمات سافبا</h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            سبد جامع خدمات ما برای پوشش تمام نیازهای مرتبط با انرژی الکتریکی سازمان‌ها و صنایع بزرگ طراحی شده است.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {services.map((service, index) => (
            <div 
              key={index}
              className="p-6 rounded-xl border border-border bg-card hover:bg-accent/30 transition-colors group"
            >
              <div className="w-12 h-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <service.icon className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold mb-3">{service.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {service.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
