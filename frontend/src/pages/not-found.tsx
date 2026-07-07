import { Link } from 'wouter';
import { AlertCircle } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background">
      <div className="w-full max-w-md mx-4 p-8 rounded-xl border border-border bg-card text-center">
        <div className="flex items-center justify-center gap-3 mb-6">
          <AlertCircle className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">
            ۴۰۴ — صفحه یافت نشد
          </h1>
        </div>
        <p className="text-sm text-muted-foreground mb-8">
          صفحه‌ای که دنبال آن می‌گردید وجود ندارد یا جابجا شده است.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center h-10 px-6 rounded-md bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
        >
          بازگشت به صفحه اصلی
        </Link>
      </div>
    </div>
  );
}
