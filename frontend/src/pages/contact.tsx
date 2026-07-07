import { FormEvent, useState } from "react";
import { AlertCircle, CheckCircle, Clock, MapPin, Phone, Send } from "lucide-react";

const initialForm = {
  contactName: "",
  phone: "",
  billId: "",
  demandKw: "",
  consumptionKwh: "",
};

export default function Contact() {
  const [form, setForm] = useState(initialForm);
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const update = (field: keyof typeof initialForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("submitting");
    setMessage("");

    try {
      const response = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          source: "contact",
          demandKw: Number(form.demandKw),
          consumptionKwh: Number(form.consumptionKwh),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ثبت درخواست با خطا روبه‌رو شد");

      setForm(initialForm);
      setStatus("success");
      setMessage("درخواست مشاوره شما ثبت شد. کارشناسان سافبا در اسرع وقت با شما تماس می‌گیرند.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "ثبت درخواست با خطا روبه‌رو شد");
    }
  };

  return (
    <div className="flex-1 py-16 md:py-20">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="text-center mb-14">
          <h1 className="text-3xl md:text-4xl font-bold mb-4">تماس با ما</h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            کارشناسان انرژی سافبا آماده پاسخگویی به سوالات شما و ارائه مشاوره تخصصی در زمینه خرید برق آزاد هستند.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[0.9fr_1.1fr] gap-10">
          <div className="space-y-8">
            <div className="flex gap-4">
              <div className="w-12 h-12 shrink-0 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Phone className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold mb-2">تلفن تماس</h3>
                <p className="text-muted-foreground mb-2">پاسخگویی در ساعات کاری</p>
                <a href="tel:+982188385634" className="text-2xl font-bold text-primary hover:opacity-80 transition-opacity block" data-testid="link-contact-phone">
                  ۰۲۱-۸۸۳۸۵۶۳۴
                </a>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-12 h-12 shrink-0 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold mb-2">ساعات کاری</h3>
                <ul className="space-y-2 text-muted-foreground">
                  <li className="flex justify-between w-48">
                    <span>شنبه تا چهارشنبه:</span>
                    <span className="font-medium text-foreground">۸:۰۰ - ۱۶:۰۰</span>
                  </li>
                  <li className="flex justify-between w-48">
                    <span>پنجشنبه:</span>
                    <span className="font-medium text-foreground">۸:۰۰ - ۱۳:۰۰</span>
                  </li>
                  <li className="flex justify-between w-48 text-destructive/80">
                    <span>جمعه و ایام تعطیل:</span>
                    <span>تعطیل</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-12 h-12 shrink-0 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <MapPin className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold mb-2">نشانی اینترنتی</h3>
                <div className="flex items-center gap-4 text-muted-foreground">
                  <span className="font-mono">SAFBA.IR</span>
                  <span className="w-1 h-1 rounded-full bg-border"></span>
                  <span className="font-mono">SAFBA.COM</span>
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={submit} className="bg-card border border-border rounded-xl p-6 md:p-7" data-testid="form-contact-consultation">
            <div className="mb-6">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary mb-4">
                <Send className="w-6 h-6" />
              </div>
              <h3 className="text-2xl font-bold mb-2">درخواست مشاوره رایگان</h3>
              <p className="text-sm text-muted-foreground">
                لطفا اطلاعات خود را وارد کنید تا کارشناسان سافبا شرایط مصرف شما را بررسی کنند.
              </p>
            </div>

            <div className="space-y-4">
              <label className="block">
                <span className="block text-sm font-medium mb-2">نام و نام خانوادگی</span>
                <input
                  value={form.contactName}
                  onChange={(event) => update("contactName", event.target.value)}
                  className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  data-testid="input-contact-name"
                />
              </label>

              <label className="block">
                <span className="block text-sm font-medium mb-2">شماره تماس <span className="text-primary">*</span></span>
                <input
                  required
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                  data-testid="input-contact-phone"
                />
              </label>

              <label className="block">
                <span className="block text-sm font-medium mb-2">شناسه قبض <span className="text-primary">*</span></span>
                <input
                  required
                  value={form.billId}
                  onChange={(event) => update("billId", event.target.value)}
                  className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                  data-testid="input-contact-bill"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="block text-sm font-medium mb-2">قدرت قراردادی <span className="text-primary">*</span></span>
                  <input
                    required
                    min="0"
                    type="number"
                    inputMode="decimal"
                    value={form.demandKw}
                    onChange={(event) => update("demandKw", event.target.value)}
                    className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                    data-testid="input-contact-demand"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium mb-2">مصرف انرژی ماهانه <span className="text-primary">*</span></span>
                  <input
                    required
                    min="0"
                    type="number"
                    inputMode="decimal"
                    value={form.consumptionKwh}
                    onChange={(event) => update("consumptionKwh", event.target.value)}
                    className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                    data-testid="input-contact-consumption"
                  />
                </label>
              </div>
            </div>

            {message && (
              <div className={`mt-5 flex items-start gap-2 rounded-md border px-3 py-3 text-sm ${
                status === "success"
                  ? "border-primary/30 bg-primary/10 text-foreground"
                  : "border-destructive/30 bg-destructive/10 text-foreground"
              }`}>
                {status === "success" ? <CheckCircle className="w-5 h-5 text-primary shrink-0" /> : <AlertCircle className="w-5 h-5 text-destructive shrink-0" />}
                <span>{message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={status === "submitting"}
              className="mt-6 w-full h-11 px-5 inline-flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              data-testid="button-contact-submit"
            >
              {status === "submitting" ? "در حال ثبت..." : "ثبت درخواست مشاوره"}
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
