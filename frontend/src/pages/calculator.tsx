import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, ArrowLeft, Upload, Calculator as CalcIcon, AlertCircle, CheckCircle, ChevronDown } from "lucide-react";

const persianMonths = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const persianDateParts = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "numeric" }).formatToParts(new Date());
const normalizePersianDigits = (value: string) => value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
const currentPersianYear = Number(normalizePersianDigits(persianDateParts.find((part) => part.type === "year")?.value || "1405"));
const currentPersianMonth = Number(normalizePersianDigits(persianDateParts.find((part) => part.type === "month")?.value || "1"));
const billYears = Array.from({ length: 21 }, (_, index) => currentPersianYear - 10 + index);

export default function Calculator() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    // Step 1
    billId: "",
    phone: "",
    subscriberType: "صنعتی",
    voltageLevel: "فشار متوسط (۱ تا ۶۳ کیلوولت)",
    monthlyConsumption: "",
    currentEnergyCost: "",
    peakConsumption: "",
    midConsumption: "",
    lowConsumption: "",
    currentEnergyRate: "",
    contractPower: "",
    billMonth: persianMonths[currentPersianMonth - 1],
    billYear: String(currentPersianYear),
    hasGreenEnergy: "no",
    greenEnergyKwh: "",
    greenEnergyCost: "",
    
    // Step 2
    marketPeakRate: "",
    marketMidRate: "",
    marketLowRate: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const normalizedValue = name === "phone" ? value.replace(/[^0-9]/g, "").slice(0, 11) : value;
    setFormData((prev) => ({ ...prev, [name]: normalizedValue }));
  };

  const handleRadioChange = (name: string, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const formatNumber = (num: number) => {
    return Math.round(num).toLocaleString('fa-IR');
  };

  const calculateResults = () => {
    const totalKwh = Number(formData.monthlyConsumption) || 0;
    const peakKwh = Number(formData.peakConsumption) || 0;
    const midKwh = Number(formData.midConsumption) || 0;
    const lowKwh = Number(formData.lowConsumption) || 0;
    const currentEnergyCost = Number(formData.currentEnergyCost) || 0;

    const peakRate = Number(formData.marketPeakRate) || 0;
    const midRate = Number(formData.marketMidRate) || 0;
    const lowRate = Number(formData.marketLowRate) || 0;

    // Derive current effective rate: prefer explicit field, fall back to cost/kWh
    let currentRate = Number(formData.currentEnergyRate) || 0;
    if (currentRate === 0 && totalKwh > 0 && currentEnergyCost > 0) {
      currentRate = currentEnergyCost / totalKwh;
    }

    // Compute market rate via weighted average if breakdown is provided,
    // otherwise fall back to simple average of provided rates
    const slicedKwh = peakKwh + midKwh + lowKwh;
    let marketRate = 0;
    const rateCount = (peakRate > 0 ? 1 : 0) + (midRate > 0 ? 1 : 0) + (lowRate > 0 ? 1 : 0);
    if (rateCount > 0) {
      if (totalKwh > 0 && slicedKwh > 0) {
        // Weighted by actual time-of-use breakdown
        const usedKwh = Math.min(slicedKwh, totalKwh);
        marketRate = ((peakKwh * peakRate) + (midKwh * midRate) + (lowKwh * lowRate)) / usedKwh;
      } else {
        // Fallback: equal-weight average of rates provided
        const rateSum = peakRate + midRate + lowRate;
        marketRate = rateSum / rateCount;
      }
    }

    // Green energy adjustment: if the user pays extra for green energy,
    // factor in their additional per-kWh premium
    const greenKwh = formData.hasGreenEnergy === "yes" ? (Number(formData.greenEnergyKwh) || 0) : 0;
    const greenCost = formData.hasGreenEnergy === "yes" ? (Number(formData.greenEnergyCost) || 0) : 0;
    const greenRateExtra = greenKwh > 0 ? greenCost / greenKwh : 0;

    const monthlySavings = currentRate > 0 && marketRate > 0
      ? (currentRate - marketRate - greenRateExtra) * totalKwh
      : 0;
    const annualSavings = monthlySavings * 12;
    const percentChange = currentRate > 0 && marketRate > 0
      ? ((currentRate - marketRate - greenRateExtra) / currentRate) * 100
      : 0;

    return {
      currentRate,
      marketRate,
      monthlySavings,
      annualSavings,
      percentChange,
      totalKwh,
      greenRateExtra,
      hasRates: rateCount > 0,
    };
  };

  const results = calculateResults();

  const handleNext = () => setStep((s) => Math.min(s + 1, 3));
  const handlePrev = () => setStep((s) => Math.max(s - 1, 1));

  return (
    <div className="flex-1 py-12 md:py-20 bg-background">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="text-center mb-12">
          <h1 className="text-3xl md:text-4xl font-bold mb-4 flex items-center justify-center gap-3">
            <CalcIcon className="w-8 h-8 text-primary" />
            ماشین‌حساب صرفه‌جویی
          </h1>
          <p className="text-muted-foreground">
            با وارد کردن اطلاعات قبض خود، میزان صرفه‌جویی ناشی از خرید برق از بازار آزاد را محاسبه کنید.
          </p>
        </div>

        {/* Stepper */}
        <div className="flex items-center justify-center mb-12">
          <div className="flex items-center w-full max-w-lg">
            <div className={`flex flex-col items-center gap-2 ${step >= 1 ? 'text-primary' : 'text-muted-foreground'}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border-2 ${step >= 1 ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>۱</div>
              <span className="text-xs font-medium">اطلاعات قبض</span>
            </div>
            <div className={`flex-1 h-1 mx-2 rounded-full ${step >= 2 ? 'bg-primary' : 'bg-border'}`}></div>
            <div className={`flex flex-col items-center gap-2 ${step >= 2 ? 'text-primary' : 'text-muted-foreground'}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border-2 ${step >= 2 ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>۲</div>
              <span className="text-xs font-medium">نرخ بازار</span>
            </div>
            <div className={`flex-1 h-1 mx-2 rounded-full ${step >= 3 ? 'bg-primary' : 'bg-border'}`}></div>
            <div className={`flex flex-col items-center gap-2 ${step >= 3 ? 'text-primary' : 'text-muted-foreground'}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border-2 ${step >= 3 ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>۳</div>
              <span className="text-xs font-medium">گزارش نهایی</span>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-6 md:p-8 shadow-sm">
          {step === 1 && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div>
                <h2 className="text-xl font-bold mb-6 pb-2 border-b border-border/50 text-foreground">مشخصات مشترک</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">شناسه قبض (۱۳ رقم)</label>
                    <input 
                      type="text" 
                      name="billId"
                      value={formData.billId}
                      onChange={handleChange}
                      placeholder="مانند: 1234567890123"
                      maxLength={13}
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                      data-testid="input-calc-billid"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">شماره تماس</label>
                    <input 
                      type="text"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={11}
                      autoComplete="tel"
                      placeholder="۰۹..."
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                      data-testid="input-calc-phone"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">نوع مشترک</label>
                    <div className="relative">
                      <select
                        name="subscriberType"
                        value={formData.subscriberType}
                        onChange={handleChange}
                        className="w-full h-11 pr-3 pl-10 appearance-none rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer"
                        data-testid="select-calc-type"
                      >
                        <option>صنعتی</option>
                        <option>تجاری</option>
                        <option>کشاورزی</option>
                        <option>دولتی-اداری</option>
                        <option>بیمارستانی-درمانی</option>
                        <option>سایر</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">سطح ولتاژ</label>
                    <div className="relative">
                      <select
                        name="voltageLevel"
                        value={formData.voltageLevel}
                        onChange={handleChange}
                        className="w-full h-11 pr-3 pl-10 appearance-none rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer"
                        data-testid="select-calc-voltage"
                      >
                        <option>فشار ضعیف (زیر ۱ کیلوولت)</option>
                        <option>فشار متوسط (۱ تا ۶۳ کیلوولت)</option>
                        <option>فشار قوی (بالای ۶۳ کیلوولت)</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">ماه قبض</label>
                    <div className="relative">
                      <select
                        name="billMonth"
                        value={formData.billMonth}
                        onChange={handleChange}
                        className="w-full h-11 pr-3 pl-10 appearance-none rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer"
                        data-testid="select-calc-period-month"
                      >
                        {persianMonths.map((month) => (
                          <option key={month} value={month}>{month}</option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">سال قبض</label>
                    <div className="relative">
                      <select
                        name="billYear"
                        value={formData.billYear}
                        onChange={handleChange}
                        className="w-full h-11 pr-3 pl-10 appearance-none rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer"
                        data-testid="select-calc-period-year"
                      >
                        {billYears.map((year) => (
                          <option key={year} value={year}>{year.toLocaleString("fa-IR", { useGrouping: false })}</option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">تصویر قبض (اختیاری)</label>
                    <div className="relative">
                      <input 
                        type="file" 
                        accept="image/jpeg, image/png"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        data-testid="input-calc-file"
                      />
                      <div className="w-full h-11 px-3 rounded-md border border-input border-dashed bg-background/50 text-muted-foreground flex items-center justify-center gap-2 hover:bg-accent/50 transition-colors pointer-events-none">
                        <Upload className="w-4 h-4" />
                        <span>انتخاب فایل JPG</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h2 className="text-xl font-bold mb-6 pb-2 border-b border-border/50 text-foreground">اطلاعات مصرف</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">کل مصرف ماهانه (kWh) <span className="text-destructive" aria-hidden="true">*</span></label>
                    <input 
                      type="number" 
                      name="monthlyConsumption"
                      value={formData.monthlyConsumption}
                      onChange={handleChange}
                      required
                      aria-required="true"
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                      data-testid="input-calc-total-kwh"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">بهای انرژی در قبض (ریال) <span className="text-destructive" aria-hidden="true">*</span></label>
                    <input 
                      type="number" 
                      name="currentEnergyCost"
                      value={formData.currentEnergyCost}
                      onChange={handleChange}
                      required
                      aria-required="true"
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                      data-testid="input-calc-total-cost"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">مصرف اوج بار (kWh)</label>
                    <input 
                      type="number" 
                      name="peakConsumption"
                      value={formData.peakConsumption}
                      onChange={handleChange}
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">مصرف میانباری (kWh)</label>
                    <input 
                      type="number" 
                      name="midConsumption"
                      value={formData.midConsumption}
                      onChange={handleChange}
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">مصرف کم‌باری (kWh)</label>
                    <input 
                      type="number" 
                      name="lowConsumption"
                      value={formData.lowConsumption}
                      onChange={handleChange}
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">نرخ فعلی انرژی (ریال/kWh)</label>
                    <input 
                      type="number" 
                      name="currentEnergyRate"
                      value={formData.currentEnergyRate}
                      onChange={handleChange}
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                      data-testid="input-calc-current-rate"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-medium text-foreground">قدرت قراردادی (kW) - اختیاری</label>
                    <input 
                      type="number" 
                      name="contractPower"
                      value={formData.contractPower}
                      onChange={handleChange}
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                    />
                  </div>
                </div>
              </div>

              <div>
                <h2 className="text-xl font-bold mb-6 pb-2 border-b border-border/50 text-foreground">ماده ۱۶ (انرژی سبز)</h2>
                <div className="space-y-4">
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name="hasGreenEnergy" 
                        value="yes"
                        checked={formData.hasGreenEnergy === "yes"}
                        onChange={() => handleRadioChange("hasGreenEnergy", "yes")}
                        className="text-primary focus:ring-primary bg-background border-border"
                      />
                      <span className="text-sm font-medium">بله، شامل می‌شود</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name="hasGreenEnergy" 
                        value="no"
                        checked={formData.hasGreenEnergy === "no"}
                        onChange={() => handleRadioChange("hasGreenEnergy", "no")}
                        className="text-primary focus:ring-primary bg-background border-border"
                      />
                      <span className="text-sm font-medium">خیر</span>
                    </label>
                  </div>

                  {formData.hasGreenEnergy === "yes" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 rounded-lg bg-accent/20 border border-border/50">
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-foreground">برق سبز (kWh)</label>
                        <input 
                          type="number" 
                          name="greenEnergyKwh"
                          value={formData.greenEnergyKwh}
                          onChange={handleChange}
                          className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-foreground">مبلغ پرداختی (ریال)</label>
                        <input 
                          type="number" 
                          name="greenEnergyCost"
                          value={formData.greenEnergyCost}
                          onChange={handleChange}
                          className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
              <div>
                <h2 className="text-xl font-bold mb-4 text-foreground">نرخ بازار آزاد</h2>
                <div className="p-4 mb-6 rounded-lg bg-primary/10 border border-primary/20 text-sm text-foreground/80 flex gap-3">
                  <AlertCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <p>
                    لطفاً نرخ‌های پیشنهادی یا کشف شده در بورس انرژی را برای هر بازه وارد کنید. در صورت عدم اطلاع دقیق، می‌توانید از نرخ‌های میانگین فعلی بازار استفاده کنید.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">نرخ ساعات اوج (ریال/kWh)</label>
                    <input 
                      type="number" 
                      name="marketPeakRate"
                      value={formData.marketPeakRate}
                      onChange={handleChange}
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                      data-testid="input-calc-market-peak"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">نرخ ساعات میانباری (ریال/kWh)</label>
                    <input 
                      type="number" 
                      name="marketMidRate"
                      value={formData.marketMidRate}
                      onChange={handleChange}
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                      data-testid="input-calc-market-mid"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">نرخ ساعات کم‌باری (ریال/kWh)</label>
                    <input 
                      type="number" 
                      name="marketLowRate"
                      value={formData.marketLowRate}
                      onChange={handleChange}
                      className="w-full h-11 px-3 rounded-md border border-input bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-left dir-ltr"
                      data-testid="input-calc-market-low"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="text-center">
                <h2 className="text-2xl font-bold mb-2 text-foreground">گزارش نهایی صرفه‌جویی</h2>
                <p className="text-muted-foreground">برآورد هزینه‌ها بر اساس اطلاعات وارد شده</p>
              </div>

              <div className="bg-background rounded-xl border border-border p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Information Summary */}
                <div className="space-y-4">
                  <h3 className="font-bold text-lg border-b border-border/50 pb-2">اطلاعات مشترک</h3>
                  <ul className="space-y-3 text-sm">
                    <li className="flex justify-between">
                      <span className="text-muted-foreground">شناسه قبض:</span>
                      <span className="font-mono font-medium">{formData.billId || '---'}</span>
                    </li>
                    <li className="flex justify-between">
                      <span className="text-muted-foreground">نوع مشترک:</span>
                      <span className="font-medium">{formData.subscriberType}</span>
                    </li>
                    <li className="flex justify-between">
                      <span className="text-muted-foreground">دوره:</span>
                      <span className="font-medium">{formData.billMonth} {Number(formData.billYear).toLocaleString("fa-IR", { useGrouping: false })}</span>
                    </li>
                    <li className="flex justify-between">
                      <span className="text-muted-foreground">مصرف کل:</span>
                      <span className="font-medium font-mono dir-ltr">{formatNumber(results.totalKwh)} <span className="font-sans text-xs">kWh</span></span>
                    </li>
                  </ul>
                </div>

                {/* Rates Comparison */}
                <div className="space-y-4">
                  <h3 className="font-bold text-lg border-b border-border/50 pb-2">مقایسه نرخ‌ها</h3>
                  <ul className="space-y-3 text-sm">
                    <li className="flex justify-between">
                      <span className="text-muted-foreground">نرخ فعلی (تأمین دولتی):</span>
                      <span className="font-medium font-mono dir-ltr">{formatNumber(results.currentRate)} <span className="font-sans text-xs">ریال</span></span>
                    </li>
                    <li className="flex justify-between">
                      <span className="text-muted-foreground">نرخ محاسبه‌شده بازار:</span>
                      <span className="font-medium font-mono text-primary dir-ltr">{formatNumber(results.marketRate)} <span className="font-sans text-xs">ریال</span></span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Savings Results */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className={`p-6 rounded-xl border ${results.monthlySavings > 0 ? 'bg-primary/5 border-primary/20' : 'bg-card border-border'} text-center flex flex-col items-center justify-center min-h-[140px]`}>
                  <p className="text-sm font-medium text-muted-foreground mb-2">صرفه‌جویی ماهانه برآوردی</p>
                  <p className={`text-3xl font-bold font-mono dir-ltr ${results.monthlySavings > 0 ? 'text-primary' : 'text-foreground'}`}>
                    {formatNumber(results.monthlySavings)} <span className="text-sm font-sans font-normal">ریال</span>
                  </p>
                </div>
                
                <div className={`p-6 rounded-xl border ${results.annualSavings > 0 ? 'bg-primary/10 border-primary/30' : 'bg-card border-border'} text-center flex flex-col items-center justify-center min-h-[140px]`}>
                  <p className="text-sm font-medium text-muted-foreground mb-2">صرفه‌جویی سالانه برآوردی</p>
                  <p className={`text-3xl font-bold font-mono dir-ltr ${results.annualSavings > 0 ? 'text-primary' : 'text-foreground'}`}>
                    {formatNumber(results.annualSavings)} <span className="text-sm font-sans font-normal">ریال</span>
                  </p>
                  {results.percentChange > 0 && (
                    <div className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded">
                      <ArrowRight className="w-3 h-3 rotate-90" />
                      {formatNumber(results.percentChange)}٪ کاهش هزینه
                    </div>
                  )}
                </div>
              </div>

              {results.monthlySavings > 0 ? (
                <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 p-4 rounded-lg flex items-center gap-3">
                  <CheckCircle className="w-6 h-6 shrink-0" />
                  <p className="font-medium">شما با خرید برق از طریق سافبا می‌توانید به میزان قابل توجهی در هزینه‌های خود صرفه‌جویی کنید!</p>
                </div>
              ) : (
                <div className="bg-accent/50 border border-border/50 text-foreground/80 p-4 rounded-lg">
                  <p className="text-sm text-center">
                    با توجه به مقادیر وارد شده، نیاز به بررسی تخصصی‌تر است. برای تحلیل دقیق قبوض و ارائه راهکارهای ترکیبی با ما تماس بگیرید.
                  </p>
                </div>
              )}

              <div className="pt-6 border-t border-border/50 flex justify-center">
                <Link
                  href="/contact"
                  className="h-12 px-8 inline-flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors w-full md:w-auto"
                  data-testid="button-request-consultation"
                >
                  درخواست مشاوره تخصصی
                </Link>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between mt-10 pt-6 border-t border-border/50">
            {step > 1 ? (
              <button
                onClick={handlePrev}
                className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded-md border border-border text-foreground hover:bg-accent transition-colors"
                data-testid="button-calc-prev"
              >
                <ArrowRight className="w-4 h-4" />
                مرحله قبل
              </button>
            ) : (
              <div></div>
            )}

            {step < 3 && (
              <button
                onClick={handleNext}
                className="h-10 px-6 inline-flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
                data-testid="button-calc-next"
              >
                مرحله بعد
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
